import { useEffect, useState, type JSX } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { subscribeEngine, startEngine, callEngine, type EngineState } from "../engine/bridge";
import { ConstraintRegionDiagram } from "../components/ConstraintRegionDiagram";
import { RegularizationPathChart } from "../components/RegularizationPathChart";
import { parseCsv, CsvParseError } from "../lib/csv";
import { datasetFromCsv, loadDiabetesDataset, type Dataset } from "../lib/dataset";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { HeaderBand, TickValue } from "../components/FicheHeader";
import { tr } from "../lib/i18n";
import { dmath } from "../lib/dmath";

// Penalized objectives (Ridge / LASSO), pre-rendered to KaTeX's HTML once at
// module load rather than on every component render — the LaTeX source
// never changes, so there is no reason to call katex.renderToString() on
// each re-render. See docs/METHODOLOGIE.md §1 for the derivation this
// mirrors (kept short here on purpose; that doc is the long-form reference).
const RIDGE_OBJECTIVE_HTML = katex.renderToString(
  String.raw`\hat\beta_{ridge} = \arg\min_{\beta} \ \lVert y - X\beta \rVert_2^2 + \alpha \lVert \beta \rVert_2^2`,
  { throwOnError: false, displayMode: true },
);
// Includes the 1/(2n) averaging factor on the squared-error term, matching
// both scikit-learn's convention and docs/METHODOLOGIE.md §3 ("Détail du
// seuil t") — the engine (engine/regularization/lasso.py) reproduces this
// exact convention, so the formula shown here must include it too; omitting
// it would show a visitor an alpha scale that is ~884x off from the one the
// slider actually controls on the diabetes dataset.
const LASSO_OBJECTIVE_HTML = katex.renderToString(
  String.raw`\hat\beta_{lasso} = \arg\min_{\beta} \ \frac{1}{2n}\lVert y - X\beta \rVert_2^2 + \alpha \lVert \beta \rVert_1`,
  { throwOnError: false, displayMode: true },
);

// The Ridge/LASSO method toggle: a plain segmented control, two native
// radios underneath, never decoration.
function MethodToggle({
  method,
  onChange,
}: {
  method: Method;
  onChange: (m: Method) => void;
}): JSX.Element {
  return (
    <fieldset className="method-toggle">
      <legend>{tr("Méthode", "Method")}</legend>
      <div className="segmented">
        <label data-active={method === "ridge"}>
          <input type="radio" name="method" value="ridge" checked={method === "ridge"} onChange={() => onChange("ridge")} />
          Ridge (L2)
        </label>
        <label data-active={method === "lasso"}>
          <input type="radio" name="method" value="lasso" checked={method === "lasso"} onChange={() => onChange("lasso")} />
          LASSO (L1)
        </label>
      </div>
    </fieldset>
  );
}

// The "cours" gabarit element (design doc §6, element 1): the theory behind
// the two penalized objectives, kept short. The full derivation — including
// the closed-form Ridge solve, the LASSO coordinate-descent update and the
// soft-thresholding operator — lives in docs/METHODOLOGIE.md and is cited
// rather than duplicated here.
function CoursSection(): JSX.Element {
  return (
    <section className="fiche-cours" aria-label={tr("Cours", "Course")}>
      <h2>{tr("Cours", "Course")}</h2>
      <p>
        {tr(
          <>Ridge et LASSO ajoutent tous les deux une pénalité à l&apos;objectif des moindres carrés pour limiter la
        taille des coefficients, mais avec des normes différentes :</>,
          <>Ridge and LASSO both add a penalty to the least-squares objective to limit the size of the coefficients,
        but with different norms:</>,
        )}
      </p>
      <div dangerouslySetInnerHTML={{ __html: RIDGE_OBJECTIVE_HTML }} />
      <div dangerouslySetInnerHTML={{ __html: LASSO_OBJECTIVE_HTML }} />
      <p>
        {tr(
          <>La pénalité L2 (Ridge) est différentiable partout, ce qui donne une solution fermée en une étape (résolution
        d&apos;un système linéaire). La pénalité L1 (LASSO) n&apos;est pas différentiable en zéro : il n&apos;existe
        pas de solution fermée pour l&apos;ensemble du vecteur, donc LASSO est résolu par descente de coordonnées
        (une coordonnée à la fois, avec seuillage doux).</>,
          <>The L2 penalty (Ridge) is differentiable everywhere, which gives a closed-form solution in one step (solving
        a linear system). The L1 penalty (LASSO) is not differentiable at zero: there is no closed-form solution for
        the whole vector, so LASSO is solved by coordinate descent (one coordinate at a time, with soft thresholding).</>,
        )}
      </p>
      <p>
        {tr(
          <>Attention : dans cette implémentation, les alpha de Ridge et de LASSO ne sont <em>pas</em> sur la même
        échelle — le terme d&apos;erreur de Ridge n&apos;est pas moyenné, alors que celui de LASSO l&apos;est (facteur
        1/(2n)) pour reproduire la convention de scikit-learn ; déplacer le curseur alpha d&apos;une méthode à
        l&apos;autre ne compare donc pas la même pénalisation.</>,
          <>Careful: in this implementation, the alphas of Ridge and LASSO are <em>not</em> on the same scale — Ridge’s
        error term is not averaged, whereas LASSO’s is (factor 1/(2n)) to reproduce the scikit-learn convention; moving
        the alpha slider from one method to the other therefore does not compare the same penalty.</>,
        )}
      </p>
      <p>{tr("Voir docs/METHODOLOGIE.md pour la dérivation complète et la source du cours.", "See docs/METHODOLOGIE.md for the full derivation and the source of the course.")}</p>
    </section>
  );
}

type Method = "ridge" | "lasso";
type DataSource = "synthetic" | "diabetes" | "csv";

type PathResult = {
  alphas: number[];
  coefs: number[][];
  mse: number[];
};

// Result shape of a direct "ridge"/"lasso" callEngine call (engine/
// regularization/browser.py's `_fit_to_dict`), as opposed to "path"'s
// {alphas, coefs, mse}.
type FitResult = {
  coef: number[];
  intercept: number;
};

// Debounce window for the live per-alpha control (Task 10c): long enough
// that dragging/typing doesn't flood the single-threaded worker queue with
// superseded calls, short enough to still feel "live".
const LIVE_ALPHA_DEBOUNCE_MS = 200;
// Default value for the continuous live-alpha control — distinct from
// ALPHAS/DEFAULT_ALPHA_INDEX (the 21-point grid), since this control is
// explicitly *not* snapped to that grid.
const DEFAULT_LIVE_ALPHA = 1.0;

// Fixed range of regularization strengths shown on the path chart, shared
// by every dataset/method combination (log-spaced from 0.01 to 100).
const ALPHAS: number[] = Array.from({ length: 21 }, (_, i) => Number((dmath.pow(10, -2 + i * 0.2)).toFixed(4)));
// Index into ALPHAS whose value is exactly 1.0 — a reasonable default alpha.
const DEFAULT_ALPHA_INDEX = ALPHAS.findIndex((a) => a === 1);

function formatAlpha(value: number): string {
  return value < 1 ? value.toFixed(4) : value.toFixed(2);
}

// Deliberate simplification (see Task 10 brief / Task 7's plan): Python's
// `make_correlated_regression` was never exposed through the browser
// bridge, and exposing it would mean widening an already-reviewed task's
// interface. So the "synthetic" data source here is a small, fixed dataset
// hardcoded directly in TypeScript — two visibly correlated features
// (x1, x2) and two weaker ones — which is enough to show ridge/lasso
// shrinkage behave differently on correlated inputs for a live demo,
// without adding a new engine call.
const SYNTHETIC_DATASET: Dataset = {
  featureNames: ["x1", "x2", "x3", "x4"],
  X: [
    [0.9, 0.8, 0.1, -0.3],
    [-0.6, -0.5, 0.4, 0.2],
    [1.2, 1.1, -0.2, 0.5],
    [-1.4, -1.3, 0.3, -0.6],
    [0.3, 0.2, -0.5, 0.9],
    [-0.8, -0.7, 0.6, -0.2],
    [1.6, 1.5, -0.4, 0.1],
    [-0.2, -0.1, 0.2, -0.8],
    [0.7, 0.6, -0.1, 0.4],
    [-1.1, -1.0, 0.5, -0.3],
    [0.4, 0.5, -0.3, 0.6],
    [-0.9, -0.8, 0.2, -0.1],
  ],
  y: [2.4, -1.5, 3.1, -3.8, 1.0, -2.0, 4.2, -0.6, 1.9, -2.9, 1.3, -2.3],
};

export default function LassoRidge(): JSX.Element {
  useDocumentTitle(tr("Atlas — Régularisation : Ridge & LASSO", "Atlas — Regularization: Ridge & LASSO"));

  const [engineState, setEngineState] = useState<EngineState>({
    status: "loading",
    progress: { step: "", done: 0, total: 1 },
  });
  const [method, setMethod] = useState<Method>("ridge");
  // An index into ALPHAS, not the alpha value itself: `buildPathChartOption`
  // (Task 9) places its "selected alpha" markLine on a category axis, and
  // ECharts' ordinal scale treats a non-string xAxis value as a (rounded)
  // category *index*, not a value to look up — see OrdinalScale.parse in
  // echarts/lib/scale/Ordinal.js. So the index is what actually has to be
  // passed as `activeAlpha` for the marker to land on the right category.
  const [alphaIndex, setAlphaIndex] = useState(DEFAULT_ALPHA_INDEX);
  const [dataSource, setDataSource] = useState<DataSource>("synthetic");
  const [dataset, setDataset] = useState<Dataset>(SYNTHETIC_DATASET);
  const [pathResult, setPathResult] = useState<PathResult | null>(null);
  const [pathError, setPathError] = useState<string | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [datasetError, setDatasetError] = useState<string | null>(null);
  // Continuous alpha control (Task 10c): a plain number, not an index into
  // ALPHAS, so it can hold any value — not just the 21-point grid.
  const [liveAlpha, setLiveAlpha] = useState(DEFAULT_LIVE_ALPHA);
  const [liveResult, setLiveResult] = useState<FitResult | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);

  // Subscribe to the engine's loading/ready/error state for the page's
  // lifetime, and kick off the worker's startup (nothing else does: the
  // bridge only starts the Pyodide worker lazily, the first time something
  // calls startEngine/callEngine).
  useEffect(() => {
    const unsubscribe = subscribeEngine(setEngineState);
    startEngine().catch(() => {
      // Surfaced via the "error" EngineState pushed to subscribers; nothing
      // further to do here.
    });
    return unsubscribe;
  }, []);

  // Once the engine is ready, (re)compute the regularization path whenever
  // the active dataset or method changes.
  useEffect(() => {
    if (engineState.status !== "ready") return;
    let cancelled = false;
    // Clear any previous result/error immediately: `pathResult.coefs` is
    // only meaningful alongside the `featureNames` of the dataset it was
    // computed from, so a stale result must never be shown once `dataset`
    // (or `method`) has already moved on to a new value.
    setPathResult(null);
    setPathError(null);
    callEngine<PathResult>("path", {
      X: dataset.X,
      y: dataset.y,
      alphas: ALPHAS,
      method,
    })
      .then((result) => {
        if (!cancelled) setPathResult(result);
      })
      .catch((err: unknown) => {
        if (!cancelled) setPathError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [engineState.status, dataset, method]);

  // The live result's `coef` is only meaningful alongside the
  // `featureNames` of the dataset it was computed from (same reasoning as
  // the "path" effect above) — clear it immediately when the dataset or
  // method changes, but *not* when only `liveAlpha` changes, so dragging
  // the live-alpha control doesn't blank the display between debounced
  // calls.
  useEffect(() => {
    setLiveResult(null);
    setLiveError(null);
  }, [dataset, method]);

  // Live per-alpha recompute (Task 10c, design-doc "exemple dynamique"):
  // a genuine callEngine("ridge"|"lasso", ...) round trip fired directly
  // from the continuous alpha control, debounced so dragging it doesn't
  // flood the worker's single-threaded queue with superseded calls. This
  // deliberately never reads from `pathResult` — the whole point is that
  // moving this control triggers a fresh calculation, not a lookup into
  // the already-computed 21-point grid.
  useEffect(() => {
    if (engineState.status !== "ready") return;
    let cancelled = false;
    const timer = setTimeout(() => {
      callEngine<FitResult>(method, {
        X: dataset.X,
        y: dataset.y,
        alpha: liveAlpha,
      })
        .then((result) => {
          if (!cancelled) {
            setLiveResult(result);
            setLiveError(null);
          }
        })
        .catch((err: unknown) => {
          if (!cancelled) setLiveError(err instanceof Error ? err.message : String(err));
        });
    }, LIVE_ALPHA_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [engineState.status, dataset, method, liveAlpha]);

  function selectSynthetic() {
    setDataSource("synthetic");
    setDatasetError(null);
    setCsvError(null);
    setDataset(SYNTHETIC_DATASET);
  }

  function selectDiabetes() {
    setDataSource("diabetes");
    setDatasetError(null);
    setCsvError(null);
    loadDiabetesDataset()
      .then((ds) => setDataset(ds))
      .catch((err: unknown) => {
        setDatasetError(err instanceof Error ? err.message : String(err));
      });
  }

  async function handleCsvImport(event: React.ChangeEvent<HTMLInputElement>) {
    const inputEl = event.target;
    const file = inputEl.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseCsv(text);
      // No column picker in this pilot: the last column is treated as the target.
      const targetColumn = parsed.headers[parsed.headers.length - 1];
      const ds = datasetFromCsv(parsed, targetColumn);
      setDataset(ds);
      setDataSource("csv");
      setCsvError(null);
    } catch (err) {
      if (err instanceof CsvParseError) {
        setCsvError(err.message);
      } else {
        throw err;
      }
    } finally {
      // Reset so re-selecting the very same (now-corrected) file still fires
      // a "change" event — the browser otherwise treats it as a no-op.
      inputEl.value = "";
    }
  }

  // The cours section is static theory content, independent of the engine's
  // load state, so it's rendered unconditionally below — only the
  // interactive demo (fieldsets, diagram, chart) depends on `engineState`.
  if (engineState.status === "error") {
    return (
      <div className="fiche-page">
        <HeaderBand title={tr("Régularisation : Ridge & LASSO", "Regularization: Ridge & LASSO")} session="Session 3" status="complete" />
        <CoursSection />
        <div role="alert">{tr("Le moteur de calcul a échoué :", "The calculation engine failed:")} {engineState.message}</div>
      </div>
    );
  }

  if (engineState.status !== "ready") {
    return (
      <div className="fiche-page">
        <HeaderBand title={tr("Régularisation : Ridge & LASSO", "Regularization: Ridge & LASSO")} session="Session 3" status="complete" />
        <CoursSection />
        <p>{tr("Chargement du moteur de calcul…", "Loading the calculation engine…")} {engineState.progress.step}</p>
      </div>
    );
  }

  return (
    <div className="fiche-page">
      <HeaderBand
        title={tr("Régularisation : Ridge & LASSO", "Regularization: Ridge & LASSO")}
        session="Session 3"
        status="complete"
        thesis={tr("Comprendre en manipulant un vrai calcul, pas en lisant une explication.", "Understand by handling a real calculation, not by reading an explanation.")}
      />

      <CoursSection />

      {/* Guard each lookup independently, not just on `pathResult` itself:
          `coefs`/`mse` are indexed in lockstep with ALPHAS in production,
          but a test double or an in-flight response for a different alpha
          grid can legitimately be shorter — never assume the index lines up. */}
      {pathResult && pathResult.coefs[alphaIndex] && pathResult.mse[alphaIndex] !== undefined && (
        <div className="stat-tiles">
          <div className="stat-tile">
            <div className="lbl">{tr("Alpha sélectionné", "Selected alpha")}</div>
            <div className="val">
              <TickValue>{formatAlpha(ALPHAS[alphaIndex])}</TickValue>
            </div>
            <div className="cap">{tr("sur la grille de 21 valeurs", "on the 21-value grid")}</div>
          </div>
          <div className="stat-tile">
            <div className="lbl">{tr("Coefficients non nuls", "Nonzero coefficients")}</div>
            <div className="val">
              <TickValue>
                {pathResult.coefs[alphaIndex].filter((c) => Math.abs(c) > 1e-6).length} / {dataset.featureNames.length}
              </TickValue>
            </div>
            <div className="cap">{method === "lasso" ? tr("seuillage doux", "soft thresholding") : tr("Ridge ne force jamais un coefficient à zéro", "Ridge never forces a coefficient to zero")}</div>
          </div>
          <div className="stat-tile">
            <div className="lbl">{tr("Erreur quadratique moyenne", "Mean squared error")}</div>
            <div className="val">
              <TickValue>{pathResult.mse[alphaIndex].toFixed(4)}</TickValue>
            </div>
            <div className="cap">{tr(<>à l&apos;alpha sélectionné</>, <>at the selected alpha</>)}</div>
          </div>
        </div>
      )}

      <div className="chart-header">
        <MethodToggle method={method} onChange={setMethod} />

        <div className="scale-bar">
          <div className="scale-label">
            <span>{tr("Échelle — alpha (grille)", "Scale — alpha (grid)")}</span>
            <span className="value">
              <TickValue>{formatAlpha(ALPHAS[alphaIndex])}</TickValue>
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={ALPHAS.length - 1}
            step={1}
            value={alphaIndex}
            onChange={(e) => setAlphaIndex(Number(e.target.value))}
            aria-label={tr("alpha (grille de 21 valeurs)", "alpha (21-value grid)")}
            aria-valuetext={formatAlpha(ALPHAS[alphaIndex])}
          />
        </div>
      </div>

      <div className="data-panel">
        <fieldset>
          <legend>{tr("Jeu de données", "Dataset")}</legend>
          <label>
            <input
              type="radio"
              name="dataSource"
              value="synthetic"
              checked={dataSource === "synthetic"}
              onChange={selectSynthetic}
            />
            {tr("Synthétique", "Synthetic")}
          </label>
          <label>
            <input
              type="radio"
              name="dataSource"
              value="diabetes"
              checked={dataSource === "diabetes"}
              onChange={selectDiabetes}
            />
            {tr("Diabetes (réel)", "Diabetes (real)")}
          </label>
          <label>
            <input type="radio" name="dataSource" value="csv" checked={dataSource === "csv"} readOnly />
            {tr("CSV importé", "Imported CSV")}
          </label>
        </fieldset>

        <div>
          <label htmlFor="csv-file-input">{tr("Importer un fichier CSV", "Import a CSV file")}</label>
          <br />
          <input id="csv-file-input" type="file" accept=".csv,text/csv" onChange={handleCsvImport} />
        </div>
      </div>

      {csvError && <div role="alert">{csvError}</div>}
      {datasetError && <div role="alert">{datasetError}</div>}
      {pathError && <div role="alert">{tr("Le calcul a échoué :", "The calculation failed:")} {pathError}</div>}

      <div className="visuals-grid">
        <div className="chart-plate">
          <div className="plate-title">{tr("Fig. 1 — Région de contrainte", "Fig. 1 — Constraint region")}</div>
          <div className="plate-body">
            <ConstraintRegionDiagram method={method} />
          </div>
        </div>
        <div className="chart-plate" style={{ flex: "1 1 520px" }}>
          <div className="plate-title">{tr("Fig. 2 — Chemin de régularisation", "Fig. 2 — Regularization path")}</div>
          <div className="plate-body">
            {pathResult ? (
              <RegularizationPathChart
                alphas={pathResult.alphas}
                coefs={pathResult.coefs}
                mse={pathResult.mse}
                featureNames={dataset.featureNames}
                activeAlpha={alphaIndex}
              />
            ) : (
              // In-flight state (dataset/method just changed, result not back
              // yet): never leave this area blank with no feedback (Finding I3).
              !pathError && <p>{tr("Calcul en cours…", "Calculating…")}</p>
            )}
          </div>
        </div>
      </div>

      <section aria-label={tr("Résultat du calcul en direct", "Live calculation result")} className="live-result-panel">
        <h2>{tr("Calcul en direct", "Live calculation")}</h2>
        <p>
          {tr(
            <>Contrairement au graphe ci-dessus (calculé une fois sur une grille de 21 valeurs d&apos;alpha), ce
          contrôle relance un vrai calcul ({method}) à chaque changement, pour n&apos;importe quelle valeur
          d&apos;alpha.</>,
            <>Unlike the chart above (computed once on a grid of 21 alpha values), this control reruns a real
          calculation ({method}) at each change, for any alpha value.</>,
          )}
        </p>

        <div className="scale-bar" style={{ marginTop: "14px" }}>
          <div className="scale-label">
            <span>
              <label htmlFor="live-alpha-input">{tr("Alpha continu", "Continuous alpha")}</label>
            </span>
            <span className="value">
              <TickValue>{liveAlpha}</TickValue>
            </span>
          </div>
          <input
            id="live-alpha-input"
            type="range"
            min={0.01}
            max={100}
            step={0.01}
            value={liveAlpha}
            onChange={(e) => setLiveAlpha(Number(e.target.value))}
          />
        </div>

        {liveError && <div role="alert">{tr("Le calcul en direct a échoué :", "The live calculation failed:")} {liveError}</div>}

        {liveResult ? (
          <div>
            <ul>
              {dataset.featureNames.map((name, i) => (
                <li key={name} className="data-row">
                  <span>{name}</span>
                  <TickValue>{liveResult.coef[i]?.toFixed(4) ?? "—"}</TickValue>
                </li>
              ))}
            </ul>
            <p className="intercept">
              {tr("Intercept :", "Intercept:")} <TickValue>{liveResult.intercept.toFixed(4)}</TickValue>
            </p>
          </div>
        ) : (
          !liveError && <p>{tr("Calcul en cours…", "Calculating…")}</p>
        )}
      </section>

      <p className="footnote">
        {tr("Source :", "Source:")} <em>docs/METHODOLOGIE.md</em>, Session 3.
      </p>
    </div>
  );
}

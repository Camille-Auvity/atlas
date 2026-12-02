import { useEffect, useState, type JSX } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { subscribeEngine, startEngine, callEngine, type EngineState } from "../engine/bridge";
import { ConstraintRegionDiagram } from "../components/ConstraintRegionDiagram";
import { RegularizationPathChart } from "../components/RegularizationPathChart";
import { parseCsv, CsvParseError } from "../lib/csv";
import { datasetFromCsv, loadDiabetesDataset, type Dataset } from "../lib/dataset";
import { useDocumentTitle } from "../lib/useDocumentTitle";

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

// The cartouche: the page's title block, in place of a generic hero — the
// direction contract's signature move for "a chart to navigate, not an
// article to scroll."
function Cartouche(): JSX.Element {
  return (
    <header className="cartouche">
      <h1>Atlas — Régularisation : Ridge &amp; LASSO</h1>
      <p className="thesis">Comprendre en manipulant un vrai calcul, pas en lisant une explication.</p>
      {/* A plate number stamped in the corner, like a chart's catalogue
          reference — not a kicker introducing the heading (craft-floor
          bans the latter outright; this is a different, legitimate
          cartographic convention). */}
      <div className="fiche-number">Dictionnaire vivant · Fiche N° 01</div>
    </header>
  );
}

// The legend box: the fiche's wayfinding device (mode-read requires the
// frame to carry navigation, never the reading column) — restates the
// 5-element gabarit as a chart's key, with the element the visitor is
// currently exercising (or revisiting) highlighted.
function LegendBox({ highlight }: { highlight?: string }): JSX.Element {
  const items = ["Cours", "Implémentation", "Schéma", "Exemple dynamique", "Données réelles"];
  return (
    <aside className="legend-box">
      <h2>Légende</h2>
      <ul>
        {items.map((item) => (
          <li key={item} data-active={item === highlight}>
            {item}
          </li>
        ))}
      </ul>
    </aside>
  );
}

// Compass rose: the Ridge/LASSO method toggle, a real control (two native
// radios underneath, never decoration) whose needle points to the active
// method — the direction contract's other named signature interaction.
function CompassToggle({
  method,
  onChange,
}: {
  method: Method;
  onChange: (m: Method) => void;
}): JSX.Element {
  return (
    <fieldset className="compass-toggle">
      <legend>Méthode</legend>
      <svg className="compass-rose" data-method={method} viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="46" fill="none" stroke="var(--ink)" strokeWidth="1" />
        <polygon points="50,6 58,50 50,94 42,50" fill="var(--vermillion)" />
        <polygon points="6,50 50,42 94,50 50,58" fill="var(--blue-deep)" />
        <circle cx="50" cy="50" r="4" fill="var(--ink)" />
      </svg>
      <div className="compass-options">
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
    <section className="lasso-ridge-cours" aria-label="Cours">
      <h2>Cours</h2>
      <p>
        Ridge et LASSO ajoutent tous les deux une pénalité à l&apos;objectif des moindres carrés pour limiter la
        taille des coefficients, mais avec des normes différentes :
      </p>
      <div dangerouslySetInnerHTML={{ __html: RIDGE_OBJECTIVE_HTML }} />
      <div dangerouslySetInnerHTML={{ __html: LASSO_OBJECTIVE_HTML }} />
      <p>
        La pénalité L2 (Ridge) est différentiable partout, ce qui donne une solution fermée en une étape (résolution
        d&apos;un système linéaire). La pénalité L1 (LASSO) n&apos;est pas différentiable en zéro : il n&apos;existe
        pas de solution fermée pour l&apos;ensemble du vecteur, donc LASSO est résolu par descente de coordonnées
        (une coordonnée à la fois, avec seuillage doux).
      </p>
      <p>
        Attention : dans cette implémentation, les alpha de Ridge et de LASSO ne sont <em>pas</em> sur la même
        échelle — le terme d&apos;erreur de Ridge n&apos;est pas moyenné, alors que celui de LASSO l&apos;est (facteur
        1/(2n)) pour reproduire la convention de scikit-learn ; déplacer le curseur alpha d&apos;une méthode à
        l&apos;autre ne compare donc pas la même pénalisation.
      </p>
      <p>Voir docs/METHODOLOGIE.md pour la dérivation complète et la source du cours.</p>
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
const ALPHAS: number[] = Array.from({ length: 21 }, (_, i) => Number((10 ** (-2 + i * 0.2)).toFixed(4)));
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
  useDocumentTitle("Atlas — Régularisation : Ridge & LASSO");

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
      <div className="lasso-ridge-page">
        <div className="chart-header">
          <Cartouche />
          <LegendBox />
        </div>
        <CoursSection />
        <div role="alert">Le moteur de calcul a échoué : {engineState.message}</div>
      </div>
    );
  }

  if (engineState.status !== "ready") {
    return (
      <div className="lasso-ridge-page">
        <div className="chart-header">
          <Cartouche />
          <LegendBox />
        </div>
        <CoursSection />
        <p>Chargement du moteur de calcul… {engineState.progress.step}</p>
      </div>
    );
  }

  return (
    <div className="lasso-ridge-page">
      <div className="chart-header">
        <Cartouche />
        <LegendBox highlight="Exemple dynamique" />
      </div>

      <CoursSection />

      <div className="chart-header">
        <CompassToggle method={method} onChange={setMethod} />

        <div className="scale-bar">
          <div className="scale-label">
            <span>Échelle — alpha (grille)</span>
            <span className="value">{formatAlpha(ALPHAS[alphaIndex])}</span>
          </div>
          <input
            type="range"
            min={0}
            max={ALPHAS.length - 1}
            step={1}
            value={alphaIndex}
            onChange={(e) => setAlphaIndex(Number(e.target.value))}
            aria-label="alpha (grille de 21 valeurs)"
          />
        </div>
      </div>

      <div className="data-panel">
        <fieldset>
          <legend>Jeu de données</legend>
          <label>
            <input
              type="radio"
              name="dataSource"
              value="synthetic"
              checked={dataSource === "synthetic"}
              onChange={selectSynthetic}
            />
            Synthétique
          </label>
          <label>
            <input
              type="radio"
              name="dataSource"
              value="diabetes"
              checked={dataSource === "diabetes"}
              onChange={selectDiabetes}
            />
            Diabetes (réel)
          </label>
          <label>
            <input type="radio" name="dataSource" value="csv" checked={dataSource === "csv"} readOnly />
            CSV importé
          </label>
        </fieldset>

        <div>
          <label htmlFor="csv-file-input">Importer un fichier CSV</label>
          <br />
          <input id="csv-file-input" type="file" accept=".csv,text/csv" onChange={handleCsvImport} />
        </div>
      </div>

      {csvError && <div role="alert">{csvError}</div>}
      {datasetError && <div role="alert">{datasetError}</div>}
      {pathError && <div role="alert">Le calcul a échoué : {pathError}</div>}

      <div className="visuals-grid">
        <div className="chart-plate">
          <div className="plate-title">Fig. 1 — Région de contrainte</div>
          <div className="plate-body">
            <ConstraintRegionDiagram method={method} />
          </div>
        </div>
        <div className="chart-plate" style={{ flex: "1 1 520px" }}>
          <div className="plate-title">Fig. 2 — Chemin de régularisation</div>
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
              !pathError && <p>Calcul en cours…</p>
            )}
          </div>
        </div>
      </div>

      <section aria-label="Résultat du calcul en direct" className="live-result-panel">
        <h2>Calcul en direct</h2>
        <p>
          Contrairement au graphe ci-dessus (calculé une fois sur une grille de 21 valeurs d&apos;alpha), ce
          contrôle relance un vrai calcul ({method}) à chaque changement, pour n&apos;importe quelle valeur
          d&apos;alpha.
        </p>

        <div className="scale-bar" style={{ marginTop: "14px" }}>
          <div className="scale-label">
            <span>
              <label htmlFor="live-alpha-input">Alpha continu</label>
            </span>
            <span className="value">{liveAlpha}</span>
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

        {liveError && <div role="alert">Le calcul en direct a échoué : {liveError}</div>}

        {liveResult ? (
          <div>
            <ul>
              {dataset.featureNames.map((name, i) => (
                <li key={name} className="data-row">
                  <span>{name}</span>
                  <span>{liveResult.coef[i]?.toFixed(4) ?? "—"}</span>
                </li>
              ))}
            </ul>
            <p className="intercept">Intercept : {liveResult.intercept.toFixed(4)}</p>
          </div>
        ) : (
          !liveError && <p>Calcul en cours…</p>
        )}
      </section>
    </div>
  );
}

import { useMemo, useState, type JSX } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import {
  evalPolynomial,
  fitPolynomial,
  generatePipelineDataset,
  meanSquaredError,
} from "../lib/demos/pipeline";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { LOCALE, tr } from "../lib/i18n";
import { HeaderBand, TickValue } from "../components/FicheHeader";

// The bias-variance decomposition of the expected test error at a point x0
// (S01_IML.pdf, "The bias-variance decomposition"), pre-rendered to KaTeX's
// HTML once at module load — the LaTeX source never changes across renders.
const BIAS_VARIANCE_HTML = katex.renderToString(
  String.raw`\mathbb{E}\big[(y_0-\hat f(x_0))^2\big] \;=\; \underbrace{\sigma^2}_{\text{${tr("irréductible", "irreducible")}}} \;+\; \underbrace{\big(f(x_0)-\mathbb{E}[\hat f(x_0)]\big)^2}_{\text{${tr("Biais", "Bias")}}^2} \;+\; \underbrace{\mathbb{E}\big[(\hat f(x_0)-\mathbb{E}[\hat f(x_0)])^2\big]}_{\text{Variance}}`,
  { throwOnError: false, displayMode: true },
);

// Fixed seed for the demo dataset: only `noiseStd` (a real control) should
// change what is generated, not an arbitrary re-roll on every render.
const SEED = 7;
const DEGREE_OPTIONS = Array.from({ length: 9 }, (_, i) => i + 1);
const DEFAULT_DEGREE = 1;
const DEFAULT_NOISE_STD = 0.3;

/** A live value with a fixed number of decimals, written with the decimal mark of the language. */
const fixed = (value: number, digits: number): string =>
  value.toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false });

const PIPELINE_STEPS = [
  tr(["Cadrage du", "problème"], ["Problem", "framing"]),
  tr(["Collecte des", "données"], ["Data", "collection"]),
  tr(["Nettoyage &", "features"], ["Cleaning &", "features"]),
  ["Split"],
  tr(["Entraînement &", "réglage"], ["Training &", "tuning"]),
  tr(["Test", "(une fois)"], ["Test", "(once)"]),
  tr(["Déploiement &", "suivi"], ["Deployment &", "monitoring"]),
];

/**
 * Static illustration of the ML pipeline (S01_IML.pdf, "The pipeline"): the
 * seven stages from problem framing to deployment, in order, with the
 * train/validation/test split as the pivot — everything to its left must
 * use training information only, and the test set is used once, at the end.
 */
function PipelineDiagram(): JSX.Element {
  const boxWidth = 96;
  const boxHeight = 56;
  const gap = 14;
  const top = 36;

  return (
    <svg
      viewBox={`0 0 ${PIPELINE_STEPS.length * (boxWidth + gap) - gap + 8} ${top + boxHeight + 16}`}
      style={{ width: "100%", maxWidth: "760px", height: "auto" }}
      role="img"
      aria-label={tr(
        "Pipeline de modélisation, dans l'ordre : cadrage du problème, collecte des données, " +
          "nettoyage et préparation des features, séparation entraînement / validation / test, " +
          "entraînement et réglage, test réalisé une seule fois, puis déploiement et suivi. " +
          "Tout ce qui précède le split ne doit utiliser que l'information d'entraînement.",
        "Modeling pipeline, in order: problem framing, data collection, " +
          "cleaning and preparing the features, training / validation / test split, " +
          "training and tuning, test run only once, then deployment and monitoring. " +
          "Everything before the split must use training information only.",
      )}
    >
      <defs>
        <marker id="pipeline-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="currentColor" />
        </marker>
      </defs>
      {PIPELINE_STEPS.map((lines, i) => {
        const x = 4 + i * (boxWidth + gap);
        const isSplit = lines[0] === "Split";
        return (
          <g key={lines.join(" ")}>
            <rect
              x={x}
              y={top}
              width={boxWidth}
              height={boxHeight}
              fill="none"
              stroke="currentColor"
              strokeWidth={isSplit ? 2 : 1}
            />
            {lines.map((line, lineIndex) => (
              <text
                key={line}
                x={x + boxWidth / 2}
                y={top + boxHeight / 2 + (lineIndex - (lines.length - 1) / 2) * 12 + 4}
                textAnchor="middle"
                fontSize="10"
                fill="currentColor"
              >
                {line}
              </text>
            ))}
            {i < PIPELINE_STEPS.length - 1 && (
              <line
                x1={x + boxWidth}
                y1={top + boxHeight / 2}
                x2={x + boxWidth + gap}
                y2={top + boxHeight / 2}
                stroke="currentColor"
                strokeWidth={1}
                markerEnd="url(#pipeline-arrow)"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** The "cours" section: pipeline, over/underfitting and the bias-variance trade-off (S01_IML.pdf). */
function CoursSection(): JSX.Element {
  return (
    <section className="fiche-cours" aria-label={tr("Cours", "Course")}>
      <h2>{tr("Cours", "Course")}</h2>
      <p>
        {tr(
          <>
        Construire un modèle, c&apos;est suivre un pipeline : cadrer le problème (quelle cible, à quel horizon,
        avec quelle information disponible au moment de la prédiction), collecter les données, les nettoyer et en
        tirer des features, puis <strong>séparer</strong> train / validation / test avant tout entraînement. Le
        split est le pivot : tout ce qui est à sa gauche ne doit utiliser que l&apos;information d&apos;entraînement
        (un scaler ou une moyenne ajustés sur l&apos;ensemble des données avant le split sont une fuite). Le jeu de
        test, lui, n&apos;est utilisé <strong>qu&apos;une seule fois</strong> : s&apos;en servir pour choisir entre
        plusieurs modèles le transforme en jeu de validation et ses résultats deviennent optimistes.
          </>,
          <>
        Building a model means following a pipeline: frame the problem (which target, over what horizon, with what
        information available at prediction time), collect the data, clean it and derive features from it, then{" "}
        <strong>split</strong> it into train / validation / test before any training. The split is the pivot:
        everything to its left must use training information only (a scaler or a mean fitted on the whole dataset
        before the split is a leak). The test set, for its part, is used <strong>only once</strong>: using it to
        choose between several models turns it into a validation set, and its results become optimistic.
          </>,
        )}
      </p>
      <p>
        {tr(
          <>
        L&apos;erreur d&apos;entraînement baisse toujours quand on augmente la flexibilité du modèle (plus de degrés
        de liberté, plus de paramètres) — elle ne dit rien de la performance sur des données nouvelles. Un modèle
        trop rigide <strong>sous-apprend</strong> : il ne capture pas la relation réelle, même sur l&apos;échantillon
        d&apos;entraînement. Un modèle trop flexible <strong>sur-apprend</strong> : il atteint une erreur
        d&apos;entraînement minuscule en épousant le bruit de l&apos;échantillon, et prédit mal sur des points
        nouveaux. Dans la démonstration ci-dessous, un polynôme de degré 9 (10 coefficients) ajusté sur exactement 10
        points illustre ce second cas de façon flagrante : la courbe est forcée de passer exactement par chaque point
        bruité (interpolation exacte, aucun degré de liberté résiduel), et oscille violemment entre les points pour y
        parvenir — le phénomène de Runge.
          </>,
          <>
        Training error always goes down as you increase the model&rsquo;s flexibility (more degrees of freedom, more
        parameters), and it says nothing about performance on new data. A model that is too rigid{" "}
        <strong>underfits</strong>: it misses the real relationship, even on the training sample. A model that is too
        flexible <strong>overfits</strong>: it reaches a tiny training error by hugging the sample&rsquo;s noise, and
        predicts poorly on new points. In the demo below, a degree-9 polynomial (10 coefficients) fitted on exactly
        10 points shows this second case flagrantly: the curve is forced through every noisy point (exact
        interpolation, no degree of freedom left over), and swings wildly between the points to get there, which is
        Runge&rsquo;s phenomenon.
          </>,
        )}
      </p>
      <div dangerouslySetInnerHTML={{ __html: BIAS_VARIANCE_HTML }} />
      <p>
        {tr(
          <>
        L&apos;erreur de test attendue en un point se décompose en trois termes : un bruit{" "}
        <strong>irréductible</strong> (σ², qu&apos;aucun modèle ne peut éliminer), un <strong>biais</strong>² (l&apos;écart
        moyen entre le modèle et la vraie relation, grand quand le modèle est trop rigide) et une{" "}
        <strong>variance</strong> (à quel point le modèle ajusté changerait avec un autre échantillon
        d&apos;entraînement, qui augmente avec la flexibilité et diminue avec la taille de l&apos;échantillon). Choisir
        la complexité d&apos;un modèle, c&apos;est arbitrer entre ces deux derniers termes — en pratique en comparant
        plusieurs degrés (ou plusieurs valeurs d&apos;un hyperparamètre) sur un jeu de validation ou par validation
        croisée, jamais sur le jeu de test.
          </>,
          <>
        The expected test error at a point breaks down into three terms: an <strong>irreducible</strong> noise (σ²,
        which no model can remove), a <strong>bias</strong>² (the average gap between the model and the true
        relationship, large when the model is too rigid) and a <strong>variance</strong> (how much the fitted model
        would change with another training sample, which grows with flexibility and shrinks with sample size).
        Choosing a model&rsquo;s complexity means trading off these last two terms, in practice by comparing several
        degrees (or several values of a hyperparameter) on a validation set or by cross-validation, never on the
        test set.
          </>,
        )}
      </p>
      <p>
        {tr(
          <>
        Un test valide suppose que les données de test soient tirées de la même loi que l&apos;entraînement,
        indépendantes entre elles, et jamais vues pendant l&apos;entraînement. En finance, ces trois hypothèses sont
        couramment violées (régimes de marché qui changent, rendements autocorrélés, fuite d&apos;information par un
        split aléatoire sur une série temporelle) : le split doit respecter l&apos;ordre chronologique, et
        l&apos;évaluation se fait typiquement en walk-forward plutôt qu&apos;avec un split aléatoire i.i.d.
          </>,
          <>
        A valid test assumes that the test data come from the same distribution as the training data, are independent
        of one another, and were never seen during training. In finance, these three assumptions are routinely
        violated (market regimes that change, autocorrelated returns, information leaking through a random split of
        a time series): the split must respect chronological order, and evaluation is typically done walk-forward
        rather than with a random i.i.d. split.
          </>,
        )}
      </p>
    </section>
  );
}

type FitChartProps = {
  xTrain: number[];
  yTrain: number[];
  xTest: number[];
  yTest: number[];
  coefs: number[];
};

/**
 * Plots the training/test points and the fitted polynomial curve, all
 * recomputed from `coefs` (never a precomputed illustration). The y-domain
 * is sized from the data, and the curve is clamped to it — a high-degree
 * fit that diverges outside the training range still draws (pinned at the
 * chart's edge) instead of breaking the scale.
 */
function FitChart({ xTrain, yTrain, xTest, yTest, coefs }: FitChartProps): JSX.Element {
  const width = 480;
  const height = 300;
  const margin = { top: 16, right: 16, bottom: 16, left: 16 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  const allX = [...xTrain, ...xTest];
  const xMin = Math.min(...allX);
  const xMax = Math.max(...allX);

  const allY = [...yTrain, ...yTest];
  const dataYMin = Math.min(...allY);
  const dataYMax = Math.max(...allY);
  const yPad = Math.max(1, (dataYMax - dataYMin) * 0.6);
  const yMin = dataYMin - yPad;
  const yMax = dataYMax + yPad;

  const toPx = (x: number) => margin.left + ((x - xMin) / (xMax - xMin)) * innerWidth;
  const toPy = (y: number) => {
    const clamped = Math.max(yMin, Math.min(yMax, y));
    return margin.top + innerHeight - ((clamped - yMin) / (yMax - yMin)) * innerHeight;
  };

  const curvePoints = Array.from({ length: 200 }, (_, i) => {
    const x = xMin + (i / 199) * (xMax - xMin);
    return { x, y: evalPolynomial(coefs, x) };
  });
  const curvePath = curvePoints.map((pt, i) => `${i === 0 ? "M" : "L"}${toPx(pt.x)},${toPy(pt.y)}`).join(" ");

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", maxWidth: `${width}px`, height: "auto" }} aria-hidden="true">
      {/* Zero lines, when in range, as a light reference grid. */}
      {yMin < 0 && yMax > 0 && (
        <line x1={margin.left} y1={toPy(0)} x2={width - margin.right} y2={toPy(0)} stroke="currentColor" strokeOpacity={0.25} />
      )}
      {xMin < 0 && xMax > 0 && (
        <line x1={toPx(0)} y1={margin.top} x2={toPx(0)} y2={height - margin.bottom} stroke="currentColor" strokeOpacity={0.25} />
      )}

      <path d={curvePath} fill="none" stroke="var(--coral)" strokeWidth={2} />

      {xTest.map((x, i) => (
        <circle key={`test-${x}`} cx={toPx(x)} cy={toPy(yTest[i])} r={4} fill="none" stroke="var(--mint)" strokeWidth={2} />
      ))}
      {xTrain.map((x, i) => (
        <circle key={`train-${x}`} cx={toPx(x)} cy={toPy(yTrain[i])} r={4} fill="var(--sky)" />
      ))}
    </svg>
  );
}

export default function Pipeline(): JSX.Element {
  useDocumentTitle(tr("Atlas — Pipeline ML", "Atlas — ML pipeline"));

  const [degree, setDegree] = useState(DEFAULT_DEGREE);
  const [noiseStd, setNoiseStd] = useState(DEFAULT_NOISE_STD);

  // Regenerating the dataset only when noiseStd changes (not on every
  // render) keeps the degree control a pure refit of the *same* sample —
  // otherwise moving the degree slider would also silently re-roll the data.
  const dataset = useMemo(() => generatePipelineDataset(SEED, noiseStd), [noiseStd]);

  const coefs = useMemo(
    () => fitPolynomial(dataset.xTrain, dataset.yTrain, degree),
    [dataset, degree],
  );

  const trainMse = useMemo(
    () => meanSquaredError(dataset.yTrain, dataset.xTrain.map((x) => evalPolynomial(coefs, x))),
    [dataset, coefs],
  );
  const testMse = useMemo(
    () => meanSquaredError(dataset.yTest, dataset.xTest.map((x) => evalPolynomial(coefs, x))),
    [dataset, coefs],
  );

  return (
    <div className="fiche-page">
      <HeaderBand title={tr("Pipeline de modélisation", "The modeling pipeline")} session={tr("Session 1", "Session 1")} status="cours-leger" />

      <CoursSection />

      <div className="chart-plate">
        <div className="plate-title">{tr("Fig. 1 — Le pipeline de modélisation", "Fig. 1 — The modeling pipeline")}</div>
        <div className="plate-body">
          <PipelineDiagram />
        </div>
      </div>

      <section aria-label={tr("Exemple dynamique", "Live example")} className="fiche-demo">
        <h2>{tr("Exemple dynamique — sur-apprentissage polynomial", "Live example: polynomial overfitting")}</h2>
        <p>
          {tr(
            <>
              10 points d&apos;entraînement générés par <code>y = 2x + 1 + bruit</code> sur [-1, 1] : un échantillon
              volontairement petit. Changez le degré du polynôme ajusté par moindres carrés et observez l&apos;écart
              entre l&apos;erreur d&apos;entraînement et l&apos;erreur de test — tout est recalculé en direct, rien
              n&apos;est préenregistré.
            </>,
            <>
              10 training points generated by <code>y = 2x + 1 + noise</code> on [−1, 1]: a deliberately small
              sample. Change the degree of the polynomial fitted by least squares and watch the gap between the
              training error and the test error. Everything is recomputed live; nothing is prerecorded.
            </>,
          )}
        </p>

        <div className="data-panel">
          <div>
            <label htmlFor="pipeline-degree">{tr("Degré du polynôme", "Polynomial degree")}</label>
            <br />
            <select
              id="pipeline-degree"
              value={degree}
              onChange={(e) => setDegree(Number(e.target.value))}
            >
              {DEGREE_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="scale-bar" style={{ flex: "1 1 240px" }}>
            <div className="scale-label">
              <label htmlFor="pipeline-noise">{tr("Bruit (écart-type)", "Noise (standard deviation)")}</label>
              <span className="value">
                <TickValue>{fixed(noiseStd, 2)}</TickValue>
              </span>
            </div>
            <input
              id="pipeline-noise"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={noiseStd}
              onChange={(e) => setNoiseStd(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="chart-plate">
          <div className="plate-title">{tr(`Fig. 2 — Ajustement polynomial (degré ${degree})`, `Fig. 2 — Polynomial fit (degree ${degree})`)}</div>
          <div className="plate-body">
            <FitChart
              xTrain={dataset.xTrain}
              yTrain={dataset.yTrain}
              xTest={dataset.xTest}
              yTest={dataset.yTest}
              coefs={coefs}
            />
          </div>
        </div>

        <div className="stat-tiles">
          <div className="stat-tile">
            <div className="lbl">{tr("Erreur quadratique moyenne — entraînement", "Mean squared error: training")}</div>
            <div className="val" data-testid="train-mse">
              <TickValue>{fixed(trainMse, 4)}</TickValue>
            </div>
          </div>
          <div className="stat-tile">
            <div className="lbl">{tr("Erreur quadratique moyenne — test", "Mean squared error: test")}</div>
            <div className="val" data-testid="test-mse">
              <TickValue>{fixed(testMse, 4)}</TickValue>
            </div>
          </div>
        </div>
      </section>

      <p className="footnote">
        {tr(
          <>
            Pour aller plus loin : <em>Introduction to Machine Learning</em>, Session 1.
          </>,
          <>
            To go further: <em>Introduction to Machine Learning</em>, Session 1.
          </>,
        )}
      </p>
    </div>
  );
}

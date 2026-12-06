import { useMemo, useState, type JSX } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import {
  fitLogistic,
  fitOls,
  generateLinearDataset,
  predictLinear,
  predictProba,
  sigmoid,
  type RegressionDataset,
} from "../lib/demos/regression";
import { fixed, percentOf } from "../lib/format";
import { tr } from "../lib/i18n";
import { createRng, gaussian } from "../lib/rng";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { HeaderBand, TickValue } from "../components/FicheHeader";

// OLS normal equation (S02_IML.pdf, "OLS: empirical risk minimisation with
// squared loss") and the logistic link function (S02_IML.pdf, "The logistic
// regression model"), pre-rendered to KaTeX's HTML once at module load — the
// LaTeX source never changes across renders.
const OLS_NORMAL_EQUATION_HTML = katex.renderToString(
  String.raw`\hat\beta = (X^{\top}X)^{-1}X^{\top}y \qquad \text{(${tr("solution de", "solution of")} } X^{\top}X\hat\beta = X^{\top}y\text{)}`,
  { throwOnError: false, displayMode: true },
);
const SIGMOID_HTML = katex.renderToString(
  String.raw`P(y=1 \mid x) = \sigma(x^{\top}\beta) = \frac{1}{1 + e^{-x^{\top}\beta}}`,
  { throwOnError: false, displayMode: true },
);

// Fixed seeds for the demo datasets: only the controls below (a real
// control each) should change what is displayed, not an arbitrary re-roll
// on every render.
const LINEAR_SEED = 7;
const LINEAR_N = 50;
const LINEAR_TRUE_COEFS = [1, 2];
const DEFAULT_NOISE_STD = 0.5;

const LOGISTIC_TRAIN_SEED = 10;
const LOGISTIC_TEST_SEED = 11;
const LOGISTIC_N = 200;
const LOGISTIC_TRUE_COEFS = [0, 1];
// Unlike `generateLogisticDataset` (centers at ±5, std 0.5 — well separated
// by construction, the case this page's own course text calls out as the
// one where logistic regression "fails"), this page's demo wants genuine
// class overlap: closer centers, a wider spread, and a *noisy* Bernoulli
// label (not a deterministic threshold) so the best possible fit still has
// an accuracy ceiling below 100%.
const LOGISTIC_CLASS_CENTER = 1.3;
const LOGISTIC_CLASS_STD = 1;
// Deliberately small: with a convex loss and 2000+ iterations every
// learning rate above converges to the same optimum, which would once again
// make the slider inert. At 60 iterations, a small learning rate hasn't
// finished converging yet — moving the slider changes both the displayed
// coefficients and the test accuracy.
const LOGISTIC_ITERATIONS = 60;
const DEFAULT_LEARNING_RATE = 0.1;

/**
 * Generate the page's own logistic-demo dataset: two overlapping Gaussian
 * clusters (centered at ±`center`, std `std`) and a label sampled from
 * `Bernoulli(sigmoid(trueCoefs · x))` rather than a deterministic threshold,
 * so even the best possible fit has an irreducible error rate — the model
 * genuinely cannot reach 100% accuracy, matching the course text just above
 * this demo. Deterministic for a given `seed`.
 */
function generateOverlappingLogisticDataset(
  seed: number,
  n: number,
  trueCoefs: number[],
  center: number,
  std: number,
): RegressionDataset {
  const rng = createRng(seed);
  const nFeatures = trueCoefs.length - 1;

  const X: number[][] = Array.from({ length: n }, (_, i) => {
    const classCenter = i < n / 2 ? -center : center;
    const row = [1];
    for (let j = 0; j < nFeatures; j++) {
      row.push(classCenter + gaussian(rng) * std);
    }
    return row;
  });

  const y = X.map((row) => (rng() < sigmoid(predictLinear(trueCoefs, row)) ? 1 : 0));

  return { X, y };
}

/** The "cours" section: OLS, its assumptions, factor vs. predictive regressions, and logistic regression (S02_IML.pdf). */
function CoursSection(): JSX.Element {
  return (
    <section className="fiche-cours" aria-label={tr("Cours", "Course")}>
      <h2>{tr("Cours", "Course")}</h2>
      <p>
        {tr(
          <>
        Le modèle linéaire s&apos;écrit <code>y = Xβ + ε</code>, où <code>X</code> inclut une colonne de 1 (l&apos;
        intercept). Les moindres carrés ordinaires (OLS) choisissent le <code>β̂</code> qui minimise la somme des
        carrés des résidus ; la condition de premier ordre donne les équations normales :
          </>,
          <>
            The linear model is written <code>y = Xβ + ε</code>, where <code>X</code> includes a column of 1s (the intercept). Ordinary least squares (OLS) chooses the <code>β̂</code> that minimizes the sum of squared residuals; the first-order condition gives the normal equations:
          </>,
        )}
      </p>
      <div dangerouslySetInnerHTML={{ __html: OLS_NORMAL_EQUATION_HTML }} />
      <p>
        {tr(
          <>
        Cette solution n&apos;a de sens — au sens statistique, pas seulement numérique — que sous plusieurs
        hypothèses : linéarité du modèle, échantillonnage i.i.d., absence de colinéarité parfaite (pour que{" "}
        <code>XᵗX</code> soit inversible), exogénéité stricte (<code>E[ε|X]=0</code>, qui donne l&apos;absence de
        biais de{" "}
        <code>β̂</code>) et homoscédasticité (variance constante des erreurs, qui donne les écarts-types usuels).
        En finance, l&apos;homoscédasticité et l&apos;indépendance échouent souvent : résidus autocorrélés,
        rendements qui se chevauchent, séries non stationnaires (régression fallacieuse entre deux marches
        aléatoires indépendantes). Le remède usuel est d&apos;utiliser des écarts-types robustes (White,
        Newey-West) plutôt que de changer l&apos;estimateur <code>β̂</code> lui-même, qui reste identique.
          </>,
          <>
            This solution makes sense (in the statistical sense, not only the numerical one) only under several assumptions: a linear model, i.i.d. sampling, no perfect collinearity (so that <code>XᵗX</code> is invertible), strict exogeneity (<code>E[ε|X]=0</code>, which makes <code>β̂</code> unbiased) and homoscedasticity (constant variance of the errors, which gives the usual standard errors). In finance, homoscedasticity and independence often fail: autocorrelated residuals, overlapping returns, nonstationary series (spurious regression between two independent random walks). The usual remedy is to use robust standard errors (White, Newey-West) rather than to change the estimator <code>β̂</code> itself, which stays the same.
          </>,
        )}
      </p>
      <p>
        {tr(
          <>
        Deux régressions se ressemblent mais répondent à des questions différentes. Un <strong>modèle à
        facteurs</strong> (ex. CAPM : <code>rᵢ = α + β·r_marché + ε</code>) explique le risque <em>contemporain</em>{" "}
        d&apos;un actif : les facteurs du mois <code>t</code> ne sont pas connus à <code>t-1</code>, ce n&apos;est
        donc pas une prévision. Une <strong>régression prédictive</strong> (ex. prévoir le rendement du marché à{" "}
        <code>t+1</code> à partir du rendement du dividende connu à <code>t</code>) vise au contraire la prévision,
        et s&apos;évalue hors échantillon contre une référence simple (la moyenne historique) — une significativité
        en échantillon ne garantit pas un pouvoir prédictif hors échantillon.
          </>,
          <>
            Two regressions look alike but answer different questions. A <strong>factor model</strong> (e.g. CAPM: <code>rᵢ = α + β·r_market + ε</code>) explains the <em>contemporaneous</em> risk of an asset: the factors of month <code>t</code> are not known at <code>t-1</code>, so this is not a forecast. A <strong>predictive regression</strong> (e.g. forecasting the market return at <code>t+1</code> from the dividend yield known at <code>t</code>) aims instead at forecasting, and is evaluated out of sample against a simple benchmark (the historical mean): significance in sample does not guarantee predictive power out of sample.
          </>,
        )}
      </p>
      <p>
        {tr(
          <>
        Pour une cible binaire (récession, défaut de crédit), une régression linéaire de <code>y</code> sur{" "}
        <code>x</code> peut prédire des probabilités hors de <code>[0, 1]</code>. La régression{" "}
        <strong>logistique</strong> contraint la prédiction à <code>[0, 1]</code> via la fonction sigmoïde :
          </>,
          <>
            For a binary target (recession, credit default), a linear regression of <code>y</code> on <code>x</code> can predict probabilities outside <code>[0, 1]</code>. <strong>Logistic</strong> regression constrains the prediction to <code>[0, 1]</code> through the sigmoid function:
          </>,
        )}
      </p>
      <div dangerouslySetInnerHTML={{ __html: SIGMOID_HTML }} />
      <p>
        {tr(
          <>
        Les coefficients sont estimés en maximisant la log-vraisemblance (de façon équivalente, en minimisant
        l&apos;entropie croisée binaire) par descente de gradient, car il n&apos;existe pas de solution fermée. Le
        modèle suppose des observations indépendantes et une relation linéaire dans le <em>logit</em>, et il échoue
        si les classes sont parfaitement séparables (la vraisemblance croît sans borne, les coefficients explosent).
        En finance, on l&apos;utilise par exemple pour prévoir une récession à partir du spread de taux (10 ans − 3
        mois), ou un défaut de crédit à partir du comportement de paiement d&apos;un client : le seuil de décision
        (souvent pas 0,5) est alors un choix d&apos;arbitrage entre faux positifs et faux négatifs, pas une
        convention mathématique.
          </>,
          <>
            The coefficients are estimated by maximizing the log-likelihood (equivalently, by minimizing the binary cross-entropy) with gradient descent, because there is no closed-form solution. The model assumes independent observations and a linear relationship in the <em>logit</em>, and it fails if the classes are perfectly separable (the likelihood grows without bound, the coefficients blow up). In finance, it is used for example to forecast a recession from the interest rate spread (10 years − 3 months), or a credit default from a customer’s payment behavior: the decision threshold (often not 0.5) is then a trade-off between false positives and false negatives, not a mathematical convention.
          </>,
        )}
      </p>
    </section>
  );
}

/** Static illustration of the sigmoid curve and its two asymptotes (S02_IML.pdf, "The logistic regression model"). */
function SigmoidDiagram(): JSX.Element {
  const width = 420;
  const height = 220;
  const margin = { top: 16, right: 16, bottom: 28, left: 36 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  const zMin = -6;
  const zMax = 6;
  const toPx = (z: number) => margin.left + ((z - zMin) / (zMax - zMin)) * innerWidth;
  const toPy = (p: number) => margin.top + innerHeight - p * innerHeight;

  const points = Array.from({ length: 121 }, (_, i) => {
    const z = zMin + (i / 120) * (zMax - zMin);
    return { z, p: sigmoid(z) };
  });
  const path = points.map((pt, i) => `${i === 0 ? "M" : "L"}${toPx(pt.z)},${toPy(pt.p)}`).join(" ");

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: "100%", maxWidth: `${width}px`, height: "auto" }}
      role="img"
      aria-label={tr(
        "Courbe de la fonction sigmoïde : elle part de 0 pour les grandes valeurs négatives, vaut 0,5 en zéro, " +
        "et tend vers 1 pour les grandes valeurs positives, ce qui contraint toute probabilité prédite à l'intervalle entre 0 et 1.",
        "Curve of the sigmoid function: it starts at 0 for large negative values, equals 0.5 at zero, " +
        "and tends toward 1 for large positive values, which constrains every predicted probability to the interval between 0 and 1.",
      )}
    >
      {/* Asymptotes at p=0 and p=1. */}
      <line x1={margin.left} y1={toPy(0)} x2={width - margin.right} y2={toPy(0)} stroke="currentColor" strokeOpacity={0.25} />
      <line x1={margin.left} y1={toPy(1)} x2={width - margin.right} y2={toPy(1)} stroke="currentColor" strokeOpacity={0.25} />
      {/* Reference line at p=0.5, z=0. */}
      <line x1={toPx(0)} y1={margin.top} x2={toPx(0)} y2={height - margin.bottom} stroke="currentColor" strokeOpacity={0.25} />

      <path d={path} fill="none" stroke="var(--coral)" strokeWidth={2} />

      <text x={margin.left} y={toPy(0) - 6} fontSize="10" fill="currentColor">
        p = 0
      </text>
      <text x={margin.left} y={toPy(1) - 6} fontSize="10" fill="currentColor">
        p = 1
      </text>
      <text x={toPx(0) + 4} y={height - margin.bottom + 14} fontSize="10" fill="currentColor">
        {tr("z = xᵗβ = 0 (p = 0,5)", "z = xᵗβ = 0 (p = 0.5)")}
      </text>
    </svg>
  );
}

type LinearChartProps = {
  x: number[];
  y: number[];
  coefs: number[];
};

/** Plots the training scatter and the OLS-fitted line, both recomputed from `coefs` (never a precomputed illustration). */
function LinearChart({ x, y, coefs }: LinearChartProps): JSX.Element {
  const width = 460;
  const height = 280;
  const margin = { top: 16, right: 16, bottom: 16, left: 16 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  const xMin = Math.min(...x);
  const xMax = Math.max(...x);
  const yMin = Math.min(...y);
  const yMax = Math.max(...y);
  const yPad = Math.max(1, (yMax - yMin) * 0.15);

  const toPx = (xi: number) => margin.left + ((xi - xMin) / (xMax - xMin)) * innerWidth;
  const toPy = (yi: number) =>
    margin.top + innerHeight - ((yi - (yMin - yPad)) / (yMax - yMin + 2 * yPad)) * innerHeight;

  const linePoints = [xMin, xMax].map((xi) => ({ x: xi, y: predictLinear(coefs, [1, xi]) }));
  const linePath = `M${toPx(linePoints[0].x)},${toPy(linePoints[0].y)} L${toPx(linePoints[1].x)},${toPy(linePoints[1].y)}`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", maxWidth: `${width}px`, height: "auto" }} aria-hidden="true">
      <path d={linePath} fill="none" stroke="var(--coral)" strokeWidth={2} />
      {x.map((xi, i) => (
        <circle key={`${xi}-${y[i]}`} cx={toPx(xi)} cy={toPy(y[i])} r={3.5} fill="var(--sky)" />
      ))}
    </svg>
  );
}

type LogisticChartProps = {
  x: number[];
  classes: number[];
  coefs: number[];
};

/** Plots the training points (by class) and the fitted sigmoid curve + decision boundary, recomputed from `coefs`. */
function LogisticChart({ x, classes, coefs }: LogisticChartProps): JSX.Element {
  const width = 460;
  const height = 280;
  const margin = { top: 16, right: 16, bottom: 16, left: 16 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  const xMin = Math.min(...x);
  const xMax = Math.max(...x);

  const toPx = (xi: number) => margin.left + ((xi - xMin) / (xMax - xMin)) * innerWidth;
  // p = 0 at the bottom, p = 1 at the top; classes 0/1 are drawn at those same levels.
  const toPy = (p: number) => margin.top + innerHeight - p * innerHeight;

  const curvePoints = Array.from({ length: 150 }, (_, i) => {
    const xi = xMin + (i / 149) * (xMax - xMin);
    return { x: xi, p: predictProba(coefs, [1, xi]) };
  });
  const curvePath = curvePoints.map((pt, i) => `${i === 0 ? "M" : "L"}${toPx(pt.x)},${toPy(pt.p)}`).join(" ");

  // Decision boundary: xᵗβ = 0 ⇔ x = -coefs[0] / coefs[1] (undefined/off-chart if coefs[1] is ~0).
  const boundaryX = coefs[1] !== 0 ? -coefs[0] / coefs[1] : null;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", maxWidth: `${width}px`, height: "auto" }} aria-hidden="true">
      <line x1={margin.left} y1={toPy(0.5)} x2={width - margin.right} y2={toPy(0.5)} stroke="currentColor" strokeOpacity={0.2} />
      {boundaryX !== null && boundaryX >= xMin && boundaryX <= xMax && (
        <line
          x1={toPx(boundaryX)}
          y1={margin.top}
          x2={toPx(boundaryX)}
          y2={height - margin.bottom}
          stroke="var(--mint)"
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />
      )}
      <path d={curvePath} fill="none" stroke="var(--coral)" strokeWidth={2} />
      {x.map((xi, i) => (
        <circle
          key={`${xi}-${classes[i]}-${i}`}
          cx={toPx(xi)}
          cy={toPy(classes[i])}
          r={3}
          fill={classes[i] === 1 ? "var(--amber)" : "var(--sky)"}
          fillOpacity={0.6}
        />
      ))}
    </svg>
  );
}

export default function Regression(): JSX.Element {
  useDocumentTitle(tr("Atlas — Régression linéaire & logistique", "Atlas — Linear & logistic regression"));

  const [noiseStd, setNoiseStd] = useState(DEFAULT_NOISE_STD);
  const [learningRate, setLearningRate] = useState(DEFAULT_LEARNING_RATE);

  const linearDataset = useMemo(
    () => generateLinearDataset(LINEAR_SEED, LINEAR_N, LINEAR_TRUE_COEFS, noiseStd),
    [noiseStd],
  );
  const olsCoefs = useMemo(() => fitOls(linearDataset.X, linearDataset.y), [linearDataset]);
  const linearX = useMemo(() => linearDataset.X.map((row) => row[1]), [linearDataset]);

  // The logistic train/test datasets only depend on fixed seeds/sizes/true
  // coefficients, never on the learning-rate control — moving that control
  // must refit the *same* sample, not re-roll it.
  const logisticTrain = useMemo(
    () =>
      generateOverlappingLogisticDataset(
        LOGISTIC_TRAIN_SEED,
        LOGISTIC_N,
        LOGISTIC_TRUE_COEFS,
        LOGISTIC_CLASS_CENTER,
        LOGISTIC_CLASS_STD,
      ),
    [],
  );
  const logisticTest = useMemo(
    () =>
      generateOverlappingLogisticDataset(
        LOGISTIC_TEST_SEED,
        LOGISTIC_N,
        LOGISTIC_TRUE_COEFS,
        LOGISTIC_CLASS_CENTER,
        LOGISTIC_CLASS_STD,
      ),
    [],
  );
  const logisticCoefs = useMemo(
    () => fitLogistic(logisticTrain.X, logisticTrain.y, learningRate, LOGISTIC_ITERATIONS),
    [logisticTrain, learningRate],
  );
  const logisticX = useMemo(() => logisticTrain.X.map((row) => row[1]), [logisticTrain]);
  const accuracy = useMemo(() => {
    const correct = logisticTest.X.filter(
      (xi, i) => (predictProba(logisticCoefs, xi) > 0.5 ? 1 : 0) === logisticTest.y[i],
    ).length;
    return correct / logisticTest.y.length;
  }, [logisticTest, logisticCoefs]);

  return (
    <div className="fiche-page">
      <HeaderBand title={tr("Régression linéaire & logistique", "Linear & logistic regression")} session="Session 2" status="cours-leger" />

      <CoursSection />

      <div className="chart-plate">
        <div className="plate-title">{tr("Fig. 1 — La fonction sigmoïde", "Fig. 1 — The sigmoid function")}</div>
        <div className="plate-body">
          <SigmoidDiagram />
        </div>
      </div>

      <section aria-label={tr("Exemple dynamique — régression linéaire (OLS)", "Live example: linear regression (OLS)")} className="fiche-demo">
        <h2>{tr("Exemple dynamique — régression linéaire (OLS)", "Live example: linear regression (OLS)")}</h2>
        <p>
          {tr(
            <>
              {LINEAR_N} points générés par <code>y = 1 + 2x + bruit</code>. Déplacez le curseur de bruit : le jeu de
              données et l&apos;ajustement OLS (équations normales) sont recalculés à chaque changement, rien
              n&apos;est préenregistré.
            </>,
            <>
              {LINEAR_N} points generated by <code>y = 1 + 2x + noise</code>. Move the noise slider: the dataset
              and the OLS fit (normal equations) are recomputed at every change, nothing is prerecorded.
            </>,
          )}
        </p>

        <div className="data-panel">
          <div className="scale-bar" style={{ flex: "1 1 240px" }}>
            <div className="scale-label">
              <label htmlFor="ols-noise">{tr("Bruit (écart-type)", "Noise (standard deviation)")}</label>
              <span className="value">
                <TickValue>{fixed(noiseStd, 2)}</TickValue>
              </span>
            </div>
            <input
              id="ols-noise"
              type="range"
              min={0}
              max={2}
              step={0.1}
              value={noiseStd}
              onChange={(e) => setNoiseStd(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="chart-plate">
          <div className="plate-title">{tr("Fig. 2 — Nuage de points et droite ajustée", "Fig. 2 — Scatter plot and fitted line")}</div>
          <div className="plate-body">
            <LinearChart x={linearX} y={linearDataset.y} coefs={olsCoefs} />
          </div>
        </div>

        <div className="stat-tiles">
          <div className="stat-tile">
            <div className="lbl">{tr("Intercept estimé (β̂₀)", "Estimated intercept (β̂₀)")}</div>
            <div className="val" data-testid="ols-intercept">
              <TickValue>{fixed(olsCoefs[0], 4)}</TickValue>
            </div>
          </div>
          <div className="stat-tile">
            <div className="lbl">{tr("Pente estimée (β̂₁)", "Estimated slope (β̂₁)")}</div>
            <div className="val" data-testid="ols-slope">
              <TickValue>{fixed(olsCoefs[1], 4)}</TickValue>
            </div>
          </div>
        </div>
      </section>

      <section aria-label={tr("Exemple dynamique — régression logistique", "Live example: logistic regression")} className="fiche-demo">
        <h2>{tr("Exemple dynamique — régression logistique", "Live example: logistic regression")}</h2>
        <p>
          {tr(
            <>
              {LOGISTIC_N} points d&apos;entraînement et {LOGISTIC_N} points de test, deux classes qui se
              chevauchent nettement (la précision maximale atteignable est donc bien inférieure à 100&nbsp;%, même
              pour le meilleur ajustement possible). Déplacez le curseur du taux d&apos;apprentissage : la descente de
              gradient n&apos;est relancée que pour {LOGISTIC_ITERATIONS} itérations à chaque changement, si bien
              qu&apos;un taux trop faible n&apos;a pas le temps de converger — les coefficients affichés et la précision,
              réévaluée sur le jeu de test jamais vu pendant l&apos;entraînement, en dépendent donc visiblement.
            </>,
            <>
              {LOGISTIC_N} training points and {LOGISTIC_N} test points, two classes that clearly overlap (the maximum
              achievable accuracy is therefore well below 100%, even for the best possible fit). Move the learning rate
              slider: gradient descent is rerun for only {LOGISTIC_ITERATIONS} iterations at each change, so a rate that
              is too low does not have time to converge. The displayed coefficients and the accuracy, reevaluated on
              the test set never seen during training, therefore visibly depend on it.
            </>,
          )}
        </p>

        <div className="data-panel">
          <div className="scale-bar" style={{ flex: "1 1 240px" }}>
            <div className="scale-label">
              <label htmlFor="logistic-learning-rate">{tr("Taux d'apprentissage", "Learning rate")}</label>
              <span className="value">
                <TickValue>{fixed(learningRate, 2)}</TickValue>
              </span>
            </div>
            <input
              id="logistic-learning-rate"
              type="range"
              min={0.01}
              max={1}
              step={0.01}
              value={learningRate}
              onChange={(e) => setLearningRate(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="chart-plate">
          <div className="plate-title">{tr("Fig. 3 — Frontière de décision et courbe sigmoïde ajustée", "Fig. 3 — Decision boundary and fitted sigmoid curve")}</div>
          <div className="plate-body">
            <LogisticChart x={logisticX} classes={logisticTrain.y} coefs={logisticCoefs} />
          </div>
        </div>

        <div className="stat-tiles">
          <div className="stat-tile">
            <div className="lbl">{tr("Précision sur le jeu de test", "Accuracy on the test set")}</div>
            <div className="val" data-testid="logistic-accuracy">
              <TickValue>{percentOf(accuracy, 1)}</TickValue>
            </div>
          </div>
          <div className="stat-tile">
            <div className="lbl">{tr("Intercept estimé (β̂₀)", "Estimated intercept (β̂₀)")}</div>
            <div className="val" data-testid="logistic-intercept">
              <TickValue>{fixed(logisticCoefs[0], 3)}</TickValue>
            </div>
          </div>
          <div className="stat-tile">
            <div className="lbl">{tr("Pente estimée (β̂₁)", "Estimated slope (β̂₁)")}</div>
            <div className="val" data-testid="logistic-slope">
              <TickValue>{fixed(logisticCoefs[1], 3)}</TickValue>
            </div>
          </div>
        </div>
      </section>

      <p className="footnote">
        {tr(<>Pour aller plus loin : <em>Introduction to Machine Learning</em>, Session 2.</>, <>To go further: <em>Introduction to Machine Learning</em>, Session 2.</>)}
      </p>
    </div>
  );
}

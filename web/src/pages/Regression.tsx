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
import { createRng, gaussian } from "../lib/rng";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { HeaderBand, TickValue } from "../components/FicheHeader";

// OLS normal equation (S02_IML.pdf, "OLS: empirical risk minimisation with
// squared loss") and the logistic link function (S02_IML.pdf, "The logistic
// regression model"), pre-rendered to KaTeX's HTML once at module load — the
// LaTeX source never changes across renders.
const OLS_NORMAL_EQUATION_HTML = katex.renderToString(
  String.raw`\hat\beta = (X^{\top}X)^{-1}X^{\top}y \qquad \text{(solution de } X^{\top}X\hat\beta = X^{\top}y\text{)}`,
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
    <section className="fiche-cours" aria-label="Cours">
      <h2>Cours</h2>
      <p>
        Le modèle linéaire s&apos;écrit <code>y = Xβ + ε</code>, où <code>X</code> inclut une colonne de 1 (l&apos;
        intercept). Les moindres carrés ordinaires (OLS) choisissent le <code>β̂</code> qui minimise la somme des
        carrés des résidus ; la condition de premier ordre donne les équations normales :
      </p>
      <div dangerouslySetInnerHTML={{ __html: OLS_NORMAL_EQUATION_HTML }} />
      <p>
        Cette solution n&apos;a de sens — au sens statistique, pas seulement numérique — que sous plusieurs
        hypothèses : linéarité du modèle, échantillonnage i.i.d., absence de colinéarité parfaite (pour que{" "}
        <code>XᵗX</code> soit inversible), exogénéité stricte (<code>E[ε|X]=0</code>, qui donne l&apos;absence de
        biais de{" "}
        <code>β̂</code>) et homoscédasticité (variance constante des erreurs, qui donne les écarts-types usuels).
        En finance, l&apos;homoscédasticité et l&apos;indépendance échouent souvent : résidus autocorrélés,
        rendements qui se chevauchent, séries non stationnaires (régression fallacieuse entre deux marches
        aléatoires indépendantes). Le remède usuel est d&apos;utiliser des écarts-types robustes (White,
        Newey-West) plutôt que de changer l&apos;estimateur <code>β̂</code> lui-même, qui reste identique.
      </p>
      <p>
        Deux régressions se ressemblent mais répondent à des questions différentes. Un <strong>modèle à
        facteurs</strong> (ex. CAPM : <code>rᵢ = α + β·r_marché + ε</code>) explique le risque <em>contemporain</em>{" "}
        d&apos;un actif : les facteurs du mois <code>t</code> ne sont pas connus à <code>t-1</code>, ce n&apos;est
        donc pas une prévision. Une <strong>régression prédictive</strong> (ex. prévoir le rendement du marché à{" "}
        <code>t+1</code> à partir du rendement du dividende connu à <code>t</code>) vise au contraire la prévision,
        et s&apos;évalue hors échantillon contre une référence simple (la moyenne historique) — une significativité
        en échantillon ne garantit pas un pouvoir prédictif hors échantillon.
      </p>
      <p>
        Pour une cible binaire (récession, défaut de crédit), une régression linéaire de <code>y</code> sur{" "}
        <code>x</code> peut prédire des probabilités hors de <code>[0, 1]</code>. La régression{" "}
        <strong>logistique</strong> contraint la prédiction à <code>[0, 1]</code> via la fonction sigmoïde :
      </p>
      <div dangerouslySetInnerHTML={{ __html: SIGMOID_HTML }} />
      <p>
        Les coefficients sont estimés en maximisant la log-vraisemblance (de façon équivalente, en minimisant
        l&apos;entropie croisée binaire) par descente de gradient, car il n&apos;existe pas de solution fermée. Le
        modèle suppose des observations indépendantes et une relation linéaire dans le <em>logit</em>, et il échoue
        si les classes sont parfaitement séparables (la vraisemblance croît sans borne, les coefficients explosent).
        En finance, on l&apos;utilise par exemple pour prévoir une récession à partir du spread de taux (10 ans − 3
        mois), ou un défaut de crédit à partir du comportement de paiement d&apos;un client : le seuil de décision
        (souvent pas 0,5) est alors un choix d&apos;arbitrage entre faux positifs et faux négatifs, pas une
        convention mathématique.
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
      aria-label={
        "Courbe de la fonction sigmoïde : elle part de 0 pour les grandes valeurs négatives, vaut 0,5 en zéro, " +
        "et tend vers 1 pour les grandes valeurs positives, ce qui contraint toute probabilité prédite à l'intervalle entre 0 et 1."
      }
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
        z = xᵗβ = 0 (p = 0,5)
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
  useDocumentTitle("Atlas — Régression linéaire & logistique");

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
      <HeaderBand title="Régression linéaire & logistique" session="Session 2" status="cours-leger" />

      <CoursSection />

      <div className="chart-plate">
        <div className="plate-title">Fig. 1 — La fonction sigmoïde</div>
        <div className="plate-body">
          <SigmoidDiagram />
        </div>
      </div>

      <section aria-label="Exemple dynamique — régression linéaire (OLS)" className="fiche-demo">
        <h2>Exemple dynamique — régression linéaire (OLS)</h2>
        <p>
          {LINEAR_N} points générés par <code>y = 1 + 2x + bruit</code>. Déplacez le curseur de bruit : le jeu de
          données et l&apos;ajustement OLS (équations normales) sont recalculés à chaque changement, rien
          n&apos;est préenregistré.
        </p>

        <div className="data-panel">
          <div className="scale-bar" style={{ flex: "1 1 240px" }}>
            <div className="scale-label">
              <label htmlFor="ols-noise">Bruit (écart-type)</label>
              <span className="value">
                <TickValue>{noiseStd.toFixed(2)}</TickValue>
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
          <div className="plate-title">Fig. 2 — Nuage de points et droite ajustée</div>
          <div className="plate-body">
            <LinearChart x={linearX} y={linearDataset.y} coefs={olsCoefs} />
          </div>
        </div>

        <div className="stat-tiles">
          <div className="stat-tile">
            <div className="lbl">Intercept estimé (β̂₀)</div>
            <div className="val" data-testid="ols-intercept">
              <TickValue>{olsCoefs[0].toFixed(4)}</TickValue>
            </div>
          </div>
          <div className="stat-tile">
            <div className="lbl">Pente estimée (β̂₁)</div>
            <div className="val" data-testid="ols-slope">
              <TickValue>{olsCoefs[1].toFixed(4)}</TickValue>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Exemple dynamique — régression logistique" className="fiche-demo">
        <h2>Exemple dynamique — régression logistique</h2>
        <p>
          {LOGISTIC_N} points d&apos;entraînement et {LOGISTIC_N} points de test, deux classes qui se
          chevauchent nettement (la précision maximale atteignable est donc bien inférieure à 100&nbsp;%, même
          pour le meilleur ajustement possible). Déplacez le curseur du taux d&apos;apprentissage : la descente de
          gradient n&apos;est relancée que pour {LOGISTIC_ITERATIONS} itérations à chaque changement, si bien
          qu&apos;un taux trop faible n&apos;a pas le temps de converger — les coefficients affichés et la précision,
          réévaluée sur le jeu de test jamais vu pendant l&apos;entraînement, en dépendent donc visiblement.
        </p>

        <div className="data-panel">
          <div className="scale-bar" style={{ flex: "1 1 240px" }}>
            <div className="scale-label">
              <label htmlFor="logistic-learning-rate">Taux d&apos;apprentissage</label>
              <span className="value">
                <TickValue>{learningRate.toFixed(2)}</TickValue>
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
          <div className="plate-title">Fig. 3 — Frontière de décision et courbe sigmoïde ajustée</div>
          <div className="plate-body">
            <LogisticChart x={logisticX} classes={logisticTrain.y} coefs={logisticCoefs} />
          </div>
        </div>

        <div className="stat-tiles">
          <div className="stat-tile">
            <div className="lbl">Précision sur le jeu de test</div>
            <div className="val" data-testid="logistic-accuracy">
              <TickValue>{(accuracy * 100).toFixed(1)}%</TickValue>
            </div>
          </div>
          <div className="stat-tile">
            <div className="lbl">Intercept estimé (β̂₀)</div>
            <div className="val" data-testid="logistic-intercept">
              <TickValue>{logisticCoefs[0].toFixed(3)}</TickValue>
            </div>
          </div>
          <div className="stat-tile">
            <div className="lbl">Pente estimée (β̂₁)</div>
            <div className="val" data-testid="logistic-slope">
              <TickValue>{logisticCoefs[1].toFixed(3)}</TickValue>
            </div>
          </div>
        </div>
      </section>

      <p className="footnote">
        Pour aller plus loin : <em>Introduction to Machine Learning</em>, Session 2.
      </p>
    </div>
  );
}

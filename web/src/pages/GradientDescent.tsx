import { useMemo, useState, type JSX } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { gradientDescentPath, lossValue, type LossSurface } from "../lib/demos/gradientDescent";
import { LANG, tr } from "../lib/i18n";
import { fixed } from "../lib/format";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { HeaderBand, TickValue } from "../components/FicheHeader";
import { dmath } from "../lib/dmath";

// Update rule (S05_IML.pdf, "Why we need an algorithm": β_{k+1} = β_k − η∇L(β_k))
// and the gradient vector (same slide), pre-rendered to KaTeX's HTML once at
// module load — the LaTeX source never changes across renders.
const UPDATE_RULE_HTML = katex.renderToString(String.raw`\beta_{k+1} = \beta_k - \eta\,\nabla L(\beta_k)`, {
  throwOnError: false,
  displayMode: true,
});
const GRADIENT_HTML = katex.renderToString(
  String.raw`\nabla L(\beta) = \left(\frac{\partial L}{\partial \beta_1}, \ldots, \frac{\partial L}{\partial \beta_p}\right)`,
  { throwOnError: false, displayMode: true },
);
const NEURON_HTML = katex.renderToString(String.raw`z = b + w_1x_1 + \cdots + w_px_p, \qquad a = g(z)`, {
  throwOnError: false,
  displayMode: true,
});

// The demo's loss surface and starting point: a fixed, deterministic
// quadratic bowl (no randomness anywhere in this fiche). k = 4 makes the
// bowl steeper along b than along a (eigenvalues 2 and 2k = 8), so the two
// coordinates have different stability thresholds for the learning rate —
// exactly the "eigenvalues set the speed" point of S05_IML.pdf.
const SURFACE: LossSurface = { a0: 2, b0: -3, k: 4 };
const START: [number, number] = [-5, 5];
const STEPS = 40;
const MIN_LEARNING_RATE = 0.01;
const MAX_LEARNING_RATE = 0.6;
const DEFAULT_LEARNING_RATE = 0.1;

/** `"a − 2"` for `center = 2`, `"b + 3"` for `center = -3`: the sign that keeps `variable − center` readable. */
function formatQuadraticTerm(variable: string, center: number): string {
  return center >= 0 ? `${variable} − ${center}` : `${variable} + ${Math.abs(center)}`;
}

// Built from `SURFACE` itself (never hardcoded numbers) so the displayed
// formula can't drift from the actual a0/b0/k the chart below computes with.
const LOSS_FORMULA = `L(a, b) = (${formatQuadraticTerm("a", SURFACE.a0)})² + ${SURFACE.k}(${formatQuadraticTerm("b", SURFACE.b0)})²`;

/** The "cours" section: the gradient, the update rule, the role of the learning rate, and training a network as repeated gradient descent (S05_IML.pdf). */
function CoursSection(): JSX.Element {
  return (
    <section className="fiche-cours" aria-label={tr("Cours", "Course")}>
      <h2>{tr("Cours", "Course")}</h2>
      <p>
        {tr(
          <>
        Les moindres carrés ont une formule fermée (<code>β̂ = (XᵗX)⁻¹Xᵗy</code>), mais ni la régression logistique,
        ni le LASSO, ni un réseau de neurones n&apos;en ont : leur minimum doit être trouvé pas à pas. Le{" "}
        <strong>gradient</strong> de la perte <code>L(β)</code> en <code>β</code> est le vecteur de ses dérivées
        partielles :
          </>,
          <>
        Least squares has a closed form (<code>β̂ = (XᵗX)⁻¹Xᵗy</code>), but neither logistic regression, nor the LASSO,
        nor a neural network has one: their minimum has to be found step by step. The{" "}
        <strong>gradient</strong> of the loss <code>L(β)</code> at <code>β</code> is the vector of its partial
        derivatives:
          </>,
        )}
      </p>
      <div dangerouslySetInnerHTML={{ __html: GRADIENT_HTML }} />
      <p>
        {tr(
          <>
        Il pointe dans la direction où <code>L</code> augmente le plus vite ; <code>−∇L</code> pointe donc vers la
        descente la plus raide. La <strong>descente de gradient</strong> part d&apos;un <code>β₀</code> arbitraire et
        répète :
          </>,
          <>
        It points in the direction where <code>L</code> increases fastest; <code>−∇L</code> therefore points down the
        steepest descent. <strong>Gradient descent</strong> starts from an arbitrary <code>β₀</code> and
        repeats:
          </>,
        )}
      </p>
      <div dangerouslySetInnerHTML={{ __html: UPDATE_RULE_HTML }} />
      <p>
        {tr(
          <>
        <code>η &gt; 0</code> (le <strong>taux d&apos;apprentissage</strong>) est la taille du pas — l&apos;image est
        celle d&apos;une marche dans le brouillard : on ne voit que la pente sous ses pieds, on avance d&apos;un pas
        dans cette direction, et on recommence. Un pas trop petit converge, mais lentement ; un pas plus grand peut
        dépasser le minimum à chaque itération tout en s&apos;en rapprochant (oscillation convergente) ; au-delà
        d&apos;un certain seuil, chaque pas atterrit plus loin que le précédent et la perte explose. Pour une perte
        qui est un bol à plusieurs dimensions, ce seuil dépend de la direction : la direction la plus raide
        (la plus grande valeur propre de la courbure) impose le pas maximal admissible, tandis que la direction la
        plus plate fixe la vitesse réelle de convergence — un bol très allongé (directions de courbures très
        différentes) converge donc lentement, même avec le plus grand pas stable.
          </>,
          <>
        <code>η &gt; 0</code> (the <strong>learning rate</strong>) is the size of the step — the picture is that
        of a walk in the fog: you only see the slope under your feet, you take a step in that direction, and you
        start again. A step that is too small converges, but slowly; a larger step can overshoot the minimum at
        every iteration while still getting closer to it (convergent oscillation); beyond a certain threshold,
        each step lands farther away than the previous one and the loss blows up. For a loss that is a
        multi-dimensional bowl, this threshold depends on the direction: the steepest direction (the largest
        eigenvalue of the curvature) sets the maximum admissible step, while the flattest direction sets the
        real speed of convergence — a very elongated bowl (directions with very different curvatures)
        therefore converges slowly, even with the largest stable step.
          </>,
        )}
      </p>
      <p>
        {tr(
          <>
        Un <strong>réseau de neurones</strong> empile des couches de neurones : chacun calcule une somme pondérée de
        ses entrées puis lui applique une fonction d&apos;activation <code>g</code> (ReLU, sigmoïde) :
          </>,
          <>
        A <strong>neural network</strong> stacks layers of neurons: each computes a weighted sum of its inputs and
        then applies an activation function <code>g</code> (ReLU, sigmoid) to it:
          </>,
        )}
      </p>
      <div dangerouslySetInnerHTML={{ __html: NEURON_HTML }} />
      <p>
        {tr(
          <>
        Sans <code>g</code>, empiler des couches resterait un unique modèle linéaire ; avec une activation non
        linéaire comme ReLU, chaque neurone ajoute un coude à la fonction apprise, et suffisamment de neurones
        approchent n&apos;importe quelle fonction lisse. <strong>Entraîner</strong> ce réseau, c&apos;est minimiser sa
        perte sur <em>tous</em> les poids et biais à la fois, par descente de gradient — en pratique sur des
        mini-lots tirés au hasard (descente de gradient stochastique). La <strong>rétropropagation</strong> calcule
        le gradient par rapport à chaque poids en une seule passe arrière, via la règle de dérivation en chaîne :
        l&apos;erreur de sortie est propagée couche par couche vers les entrées. La perte d&apos;un réseau n&apos;est
        plus un bol unique mais une surface à nombreuses vallées : les poids de départ étant tirés au hasard, deux
        entraînements identiques par ailleurs produisent deux réseaux différents.
          </>,
          <>
        Without <code>g</code>, stacking layers would remain a single linear model; with a nonlinear activation
        such as ReLU, each neuron adds a bend to the learned function, and enough neurons approximate any smooth
        function. <strong>Training</strong> this network means minimizing its loss over <em>all</em> the weights
        and biases at once, by gradient descent — in practice on randomly drawn mini-batches (stochastic gradient
        descent). <strong>Backpropagation</strong> computes the gradient with respect to each weight in a single
        backward pass, through the chain rule: the output error is propagated layer by layer toward the inputs.
        The loss of a network is no longer a single bowl but a surface with many valleys: since the starting
        weights are drawn at random, two trainings that are otherwise identical produce two different networks.
          </>,
        )}
      </p>
    </section>
  );
}

const NEURON_WEIGHTS = { w11: 0.5, w12: -1, w21: 1, w22: 0.5, b1: 1, b2: -1, v1: 1, v2: 2, c: 0.5 } as const;

/** Static illustration of a one-hidden-layer network's forward pass (S05_IML.pdf, "A forward pass by hand"). */
function NetworkDiagram(): JSX.Element {
  const width = 460;
  const height = 230;
  const inputX = 70;
  const hiddenX = 240;
  const outputX = 400;
  const r = 28;

  const x1y = 70;
  const x2y = 160;
  const h1y = 70;
  const h2y = 160;
  const outY = 115;

  const node = (cx: number, cy: number, label: string, sub?: string) => (
    <g key={`${cx}-${cy}-${label}`}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="currentColor" />
      <text x={cx} y={cy + (sub ? -2 : 5)} textAnchor="middle" fontSize="14" fill="currentColor">
        {label}
      </text>
      {sub && (
        <text x={cx} y={cy + 14} textAnchor="middle" fontSize="10" fill="currentColor">
          {sub}
        </text>
      )}
    </g>
  );

  const edge = (x1: number, y1: number, x2: number, y2: number, label: string) => {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    return (
      <g key={`${x1}-${y1}-${x2}-${y2}-${label}`}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" strokeWidth={1} />
        <text x={mx} y={my - 4} textAnchor="middle" fontSize="10" fill="currentColor">
          {label}
        </text>
      </g>
    );
  };

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: "100%", maxWidth: `${width}px`, height: "auto" }}
      role="img"
      aria-label={tr(
        "Réseau à deux entrées, une couche cachée de deux neurones ReLU et une sortie. Chaque neurone calcule " +
          "une somme pondérée de ses entrées plus un biais, puis applique ReLU (zéro si négatif, la valeur sinon). " +
          "Le neurone 1 a les poids 0,5 et -1 et le biais 1 ; le neurone 2 a les poids 1 et 0,5 et le biais -1. " +
          "La sortie est 0,5 plus une fois la sortie du neurone 1 plus deux fois la sortie du neurone 2.",
        "Network with two inputs, a hidden layer of two ReLU neurons and one output. Each neuron computes " +
          "a weighted sum of its inputs plus a bias, then applies ReLU (zero if negative, the value otherwise). " +
          "Neuron 1 has weights 0.5 and -1 and bias 1; neuron 2 has weights 1 and 0.5 and bias -1. " +
          "The output is 0.5 plus one times the output of neuron 1 plus two times the output of neuron 2.",
      )}
    >
      {edge(inputX + r, x1y, hiddenX - r, h1y, `${NEURON_WEIGHTS.w11}`)}
      {edge(inputX + r, x1y, hiddenX - r, h2y, `${NEURON_WEIGHTS.w21}`)}
      {edge(inputX + r, x2y, hiddenX - r, h1y, `${NEURON_WEIGHTS.w12}`)}
      {edge(inputX + r, x2y, hiddenX - r, h2y, `${NEURON_WEIGHTS.w22}`)}
      {edge(hiddenX + r, h1y, outputX - r, outY, `v=${NEURON_WEIGHTS.v1}`)}
      {edge(hiddenX + r, h2y, outputX - r, outY, `v=${NEURON_WEIGHTS.v2}`)}

      {node(inputX, x1y, "x₁")}
      {node(inputX, x2y, "x₂")}
      {node(hiddenX, h1y, "h₁", `b=${NEURON_WEIGHTS.b1}`)}
      {node(hiddenX, h2y, "h₂", `b=${NEURON_WEIGHTS.b2}`)}
      {node(outputX, outY, "ŷ", `c=${NEURON_WEIGHTS.c}`)}
    </svg>
  );
}

type Bounds = { aMin: number; aMax: number; bMin: number; bMax: number };

/** Axis-aligned bounds covering every point of `path` plus the surface's minimum, padded by 15%. */
function pathBounds(path: Array<[number, number]>, surface: LossSurface): Bounds {
  const aValues = [...path.map((p) => p[0]), surface.a0];
  const bValues = [...path.map((p) => p[1]), surface.b0];
  const aMin = Math.min(...aValues);
  const aMax = Math.max(...aValues);
  const bMin = Math.min(...bValues);
  const bMax = Math.max(...bValues);
  const aPad = Math.max(1, (aMax - aMin) * 0.15);
  const bPad = Math.max(1, (bMax - bMin) * 0.15);
  return { aMin: aMin - aPad, aMax: aMax + aPad, bMin: bMin - bPad, bMax: bMax + bPad };
}

type GradientDescentChartProps = { surface: LossSurface; path: Array<[number, number]> };

/**
 * Plots, both recomputed live from `surface`/`path` (never a precomputed
 * illustration): the loss surface's contour ellipses (exact level sets of
 * the quadratic bowl, `(a-a0)^2 + k(b-b0)^2 = level`) and the descent path
 * overlaid on them.
 */
function GradientDescentChart({ surface, path }: GradientDescentChartProps): JSX.Element {
  const width = 440;
  const height = 440;
  const margin = { top: 10, right: 10, bottom: 10, left: 10 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  const bounds = pathBounds(path, surface);
  const toPx = (a: number) => margin.left + ((a - bounds.aMin) / (bounds.aMax - bounds.aMin)) * innerWidth;
  const toPy = (b: number) =>
    margin.top + innerHeight - ((b - bounds.bMin) / (bounds.bMax - bounds.bMin)) * innerHeight;

  const start = path[0];
  const startLoss = lossValue(surface, ...start);
  const levelFractions = [1, 0.64, 0.36, 0.16, 0.04];

  const ellipsePoints = (level: number) => {
    const rx = Math.sqrt(level);
    const ry = Math.sqrt(level / surface.k);
    return Array.from({ length: 73 }, (_, i) => {
      const theta = (i / 72) * 2 * Math.PI;
      return { a: surface.a0 + rx * dmath.cos(theta), b: surface.b0 + ry * dmath.sin(theta) };
    });
  };

  const pathD = path
    .map((p, i) => `${i === 0 ? "M" : "L"}${toPx(p[0])},${toPy(p[1])}`)
    .join(" ");
  const last = path[path.length - 1];

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", maxWidth: `${width}px`, height: "auto" }} aria-hidden="true">
      {startLoss > 0 &&
        levelFractions.map((fraction) => {
          const points = ellipsePoints(fraction * startLoss);
          const d = points.map((p, i) => `${i === 0 ? "M" : "L"}${toPx(p.a)},${toPy(p.b)}`).join(" ") + " Z";
          return <path key={fraction} d={d} fill="none" stroke="var(--line)" strokeWidth={1} />;
        })}

      <circle cx={toPx(surface.a0)} cy={toPy(surface.b0)} r={4} fill="var(--mint)" />

      <path d={pathD} fill="none" stroke="var(--coral)" strokeWidth={1.5} />
      {path.map((p, i) => (
        <circle key={i} cx={toPx(p[0])} cy={toPy(p[1])} r={2.5} fill="var(--coral)" fillOpacity={0.8} />
      ))}
      <circle cx={toPx(start[0])} cy={toPy(start[1])} r={4} fill="var(--sky)" />
      <circle cx={toPx(last[0])} cy={toPy(last[1])} r={4} fill="none" stroke="var(--sky)" strokeWidth={2} />
    </svg>
  );
}

/** Formats a loss value for display: scientific notation outside [1e-3, 1e4), fixed decimals otherwise. */
function formatLoss(value: number): string {
  if (!Number.isFinite(value)) return "∞";
  const abs = Math.abs(value);
  if (abs !== 0 && (abs < 1e-3 || abs >= 1e4)) return LANG === "en" ? value.toExponential(2) : value.toExponential(2).replace(".", ",");
  return fixed(value, 4);
}

export default function GradientDescent(): JSX.Element {
  useDocumentTitle(tr("Atlas — Descente de gradient & réseaux de neurones", "Atlas — Gradient descent & neural networks"));

  const [learningRate, setLearningRate] = useState(DEFAULT_LEARNING_RATE);

  const path = useMemo(
    () => gradientDescentPath(SURFACE, START, learningRate, STEPS),
    [learningRate],
  );
  const initialLoss = useMemo(() => lossValue(SURFACE, ...path[0]), [path]);
  const finalLoss = useMemo(() => lossValue(SURFACE, ...path[path.length - 1]), [path]);

  return (
    <div className="fiche-page">
      <HeaderBand title={tr("Descente de gradient & réseaux de neurones", "Gradient descent & neural networks")} session="Session 5" status="cours-leger" />

      <CoursSection />

      <div className="chart-plate">
        <div className="plate-title">{tr(<>Fig. 1 — Passe avant d&apos;un petit réseau</>, <>Fig. 1 — Forward pass of a small network</>)}</div>
        <div className="plate-body">
          <NetworkDiagram />
        </div>
      </div>

      <section aria-label={tr("Exemple dynamique", "Live example")} className="fiche-demo">
        <h2>{tr("Exemple dynamique — descente de gradient sur un bol quadratique", "Live example — gradient descent on a quadratic bowl")}</h2>
        <p>
          {tr(
            <>
              La perte <code>{LOSS_FORMULA}</code> est un bol quadratique, plus raide selon{" "}
          <code>b</code> que selon <code>a</code>. Partant de <code>(a, b) = ({START[0]}, {START[1]})</code>,{" "}
          {STEPS} pas de descente de gradient sont recalculés en direct à chaque changement du taux
          d&apos;apprentissage — rien n&apos;est préenregistré.
            </>,
            <>
              The loss <code>{LOSS_FORMULA}</code> is a quadratic bowl, steeper along{" "}
              <code>b</code> than along <code>a</code>. Starting from <code>(a, b) = ({START[0]}, {START[1]})</code>,{" "}
              {STEPS} gradient descent steps are recomputed live each time the learning rate changes
              — nothing is prerecorded.
            </>,
          )}
        </p>

        <div className="data-panel">
          <div className="scale-bar" style={{ flex: "1 1 240px" }}>
            <div className="scale-label">
              <label htmlFor="gd-learning-rate">{tr(<>Taux d&apos;apprentissage (η)</>, <>Learning rate (η)</>)}</label>
              <span className="value">
                <TickValue>{fixed(learningRate, 2)}</TickValue>
              </span>
            </div>
            <input
              id="gd-learning-rate"
              type="range"
              min={MIN_LEARNING_RATE}
              max={MAX_LEARNING_RATE}
              step={0.01}
              value={learningRate}
              onChange={(e) => setLearningRate(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="chart-plate">
          <div className="plate-title">{tr("Fig. 2 — Contours de la perte et chemin de descente", "Fig. 2 — Loss contours and descent path")} (η = {fixed(learningRate, 2)})</div>
          <div className="plate-body">
            <GradientDescentChart surface={SURFACE} path={path} />
          </div>
        </div>

        <div className="stat-tiles">
          <div className="stat-tile">
            <div className="lbl">{tr("Perte au départ", "Loss at the start")}</div>
            <div className="val" data-testid="gd-initial-loss">
              <TickValue>{formatLoss(initialLoss)}</TickValue>
            </div>
          </div>
          <div className="stat-tile">
            <div className="lbl">{tr(`Perte après ${STEPS} pas`, `Loss after ${STEPS} steps`)}</div>
            <div className="val" data-testid="gd-final-loss">
              <TickValue>{formatLoss(finalLoss)}</TickValue>
            </div>
          </div>
        </div>
      </section>

      <p className="footnote">
        {tr("Pour aller plus loin : ", "To go further: ")}<em>Introduction to Machine Learning</em>, Session 5.
      </p>
    </div>
  );
}

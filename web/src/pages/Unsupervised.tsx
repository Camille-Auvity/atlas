import { useMemo, useState, type JSX } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import {
  generateClusterDataset,
  generateCorrelatedCloud,
  kMeans,
  principalComponent,
} from "../lib/demos/unsupervised";
import { fixed, percentOf } from "../lib/format";
import { tr } from "../lib/i18n";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { HeaderBand, TickValue } from "../components/FicheHeader";

// Variance-maximization objective PC1 solves (S06_IML.pdf, "PC1 maximizes
// the variance of the projection"), the resulting eigen-relation and
// explained-variance share ("The components, written down" / "How many
// components?"), the k-means objective (within-group sum of squares,
// "What k-means minimizes"), and the regime-switching emission model
// ("Two regimes: calm and turbulent"), pre-rendered to KaTeX's HTML once at
// module load — the LaTeX source never changes across renders.
const PCA_OBJECTIVE_HTML = katex.renderToString(
  String.raw`\max_{\varphi} \ \varphi^{\top} \Sigma \varphi \quad \text{${tr("sous", "subject to")} } \lVert \varphi \rVert = 1`,
  { throwOnError: false, displayMode: true },
);
const PCA_EIGEN_HTML = katex.renderToString(
  String.raw`\Sigma \varphi_k = \lambda_k \varphi_k, \qquad \text{${tr("part de variance expliquée", "share of variance explained")}} = \dfrac{\lambda_k}{\sum_j \lambda_j}`,
  { throwOnError: false, displayMode: true },
);
const KMEANS_WCSS_HTML = katex.renderToString(
  String.raw`\mathrm{WCSS} = \sum_{c=1}^{k} \sum_{i \in C_c} \lVert x_i - \mu_c \rVert^2, \qquad \mu_c = \frac{1}{|C_c|}\sum_{i \in C_c} x_i`,
  { throwOnError: false, displayMode: true },
);
const REGIME_MODEL_HTML = katex.renderToString(
  String.raw`r_t \mid S_t = s \ \sim \ \mathcal{N}(\mu_s, \sigma_s^2), \qquad p_{ij} = P(S_t = j \mid S_{t-1} = i)`,
  { throwOnError: false, displayMode: true },
);

/** The "cours" section: unsupervised learning without a target, PCA on the yield curve, k-means on industries, regime detection (S06_IML.pdf, parts A-D). */
function CoursSection(): JSX.Element {
  return (
    <section className="fiche-cours" aria-label={tr("Cours", "Course")}>
      <h2>{tr("Cours", "Course")}</h2>
      <p>
        {tr(
          <>
        Jusqu&apos;ici (sessions 2 à 5), chaque modèle avait une cible <code>y</code> et une erreur à mesurer hors
        échantillon. Ici, il n&apos;y a plus que des prédicteurs <code>X</code> : pas de bonne réponse à laquelle se
        comparer. Un résultat se juge à sa <strong>stabilité</strong>, son <strong>interprétabilité</strong> et son{" "}
        <strong>utilité</strong> (couverture, diversification, gestion du risque) — un jugement, pas un score. En
        pratique, l&apos;apprentissage non supervisé sert souvent de <em>première étape</em> : les composantes, les
        groupes ou les régimes trouvés ici deviennent les entrées d&apos;un modèle supervisé ou d&apos;une règle
        d&apos;investissement.
          </>,
          <>
            So far (sessions 2 to 5), every model had a target <code>y</code> and an error to measure out of sample. Here there are only predictors <code>X</code>: no right answer to compare against. A result is judged by its <strong>stability</strong>, its <strong>interpretability</strong> and its <strong>usefulness</strong> (hedging, diversification, risk management): a judgment, not a score. In practice, unsupervised learning often serves as a <em>first step</em>: the components, clusters or regimes found here become the inputs of a supervised model or an investment rule.
          </>,
        )}
      </p>
      <p>
        {tr(
          <>
        <strong>Analyse en composantes principales (PCA).</strong> La courbe des taux américains compte 30 maturités
        qui bougent presque toutes ensemble (corrélation de 0,77 entre les variations des taux à 2 et 10 ans). Plutôt
        que de retenir 30 nombres, on cherche la direction <code>φ</code> (un vecteur de poids, <code>‖φ‖ = 1</code>)
        qui maximise la variance de la projection des données :
          </>,
          <>
            <strong>Principal component analysis (PCA).</strong> The US yield curve has 30 maturities that almost all move together (a correlation of 0.77 between the changes in 2-year and 10-year rates). Rather than keep 30 numbers, you look for the direction <code>φ</code> (a weight vector, <code>‖φ‖ = 1</code>) that maximizes the variance of the projection of the data:
          </>,
        )}
      </p>
      <div dangerouslySetInnerHTML={{ __html: PCA_OBJECTIVE_HTML }} />
      <p>
        {tr(
          <>
        La solution est un vecteur propre de la matrice de covariance <code>Σ</code> : le vecteur propre associé à
        la plus grande valeur propre donne la première composante principale (PC1), celui associé à la deuxième
        donne PC2 (orthogonale à PC1), etc. La part de variance expliquée par la composante <code>k</code> est :
          </>,
          <>
            The solution is an eigenvector of the covariance matrix <code>Σ</code>: the eigenvector associated with the largest eigenvalue gives the first principal component (PC1), the one associated with the second gives PC2 (orthogonal to PC1), and so on. The share of variance explained by component <code>k</code> is:
          </>,
        )}
      </p>
      <div dangerouslySetInnerHTML={{ __html: PCA_EIGEN_HTML }} />
      <p>
        {tr(
          <>
        Sur la courbe des taux, 3 composantes — <strong>niveau</strong> (la courbe entière monte ou descend),{" "}
        <strong>pente</strong> (elle s&apos;accentue ou s&apos;aplatit) et <strong>courbure</strong> (le ventre de la
        courbe bouge contre les extrémités) — résument à elles seules 98,9&nbsp;% de la variance des 30 variations
        mensuelles. La PCA suppose des relations linéaires, des poids stables dans le temps, et des variables dans
        la même unité (sinon la variable aux plus grands nombres capte toute la variance) ; c&apos;est pourquoi on
        travaille sur les <em>variations</em> des taux (en points de base), pas sur leurs niveaux, qui dérivent sur
        des décennies et feraient capter cette tendance par PC1.
          </>,
          <>
            On the yield curve, 3 components (<strong>level</strong>, the whole curve moving up or down; <strong>slope</strong>, the curve steepening or flattening; and <strong>curvature</strong>, the belly of the curve moving against the ends) alone sum up 98.9%&nbsp;of the variance of the 30 monthly changes. PCA assumes linear relationships, weights that are stable over time, and variables in the same unit (otherwise the variable with the largest numbers captures all the variance); this is why you work on the <em>changes</em> in rates (in basis points), not on their levels, which drift over decades and would make PC1 capture that trend.
          </>,
        )}
      </p>
      <p>
        {tr(
          <>
        <strong>k-means.</strong> Pour regrouper les 49 industries qui bougent ensemble plutôt que de résumer des
        variables, on cherche une partition <code>C₁, …, C_k</code> qui minimise la somme des carrés des distances
        de chaque point au centre de son groupe (within-group sum of squares) :
          </>,
          <>
            <strong>k-means.</strong> To group the 49 industries that move together rather than summarize variables, you look for a partition <code>C₁, …, C_k</code> that minimizes the sum of squared distances from each point to the center of its cluster (within-cluster sum of squares):
          </>,
        )}
      </p>
      <div dangerouslySetInnerHTML={{ __html: KMEANS_WCSS_HTML }} />
      <p>
        {tr(
          <>
        L&apos;algorithme de Lloyd alterne deux étapes jusqu&apos;à stabilité : assigner chaque point au centroïde
        le plus proche, puis déplacer chaque centroïde à la moyenne de ses points assignés — chaque étape ne peut
        que faire baisser le WCSS, donc l&apos;algorithme converge, mais seulement vers un{" "}
        <strong>minimum local</strong>, qui dépend du point de départ : on relance plusieurs fois (plusieurs
        initialisations) et on garde le meilleur WCSS obtenu. k-means suppose des groupes ronds et de taille
        comparable, force chaque point dans un seul groupe (pas de doute), et le nombre de groupes <code>k</code>{" "}
        est choisi par l&apos;utilisateur — souvent sans coude net dans la courbe du WCSS, auquel cas{" "}
        <code>k</code> se choisit pour l&apos;interprétation et l&apos;usage, pas par un critère automatique.
          </>,
          <>
            Lloyd’s algorithm alternates two steps until it stabilizes: assign each point to the nearest centroid, then move each centroid to the mean of its assigned points. Each step can only lower the WCSS, so the algorithm converges, but only to a <strong>local minimum</strong>, which depends on the starting point: you rerun it several times (several initializations) and keep the best WCSS obtained. k-means assumes round clusters of comparable size, forces each point into a single cluster (no room for doubt), and the number of clusters <code>k</code> is chosen by the user, often with no clear elbow in the WCSS curve, in which case <code>k</code> is chosen for interpretation and use, not by an automatic criterion.
          </>,
        )}
      </p>
      <p>
        {tr(
          <>
        <strong>Détection de régimes.</strong> Le marché actions alterne des mois{" "}
        <strong>calmes</strong> et des mois <strong>turbulents</strong>, chacun avec sa propre distribution de
        rendement (une moyenne et un écart-type différents) :
          </>,
          <>
            <strong>Regime detection.</strong> The stock market alternates between <strong>calm</strong> months and <strong>turbulent</strong> months, each with its own return distribution (a different mean and standard deviation):
          </>,
        )}
      </p>
      <div dangerouslySetInnerHTML={{ __html: REGIME_MODEL_HTML }} />
      <p>
        {tr(
          <>
        Le régime <code>S_t</code> n&apos;est jamais observé, seul le rendement l&apos;est : le modèle reconstruit
        une <em>probabilité</em> de régime à partir des rendements. Il a de la mémoire — un régime a tendance à
        durer (<code>p_ii</code> élevé) — et distingue deux lectures : la probabilité{" "}
        <strong>filtrée</strong> (basée seulement sur les rendements jusqu&apos;au mois <code>t</code>, ce qu&apos;un
        investisseur savait réellement à l&apos;époque) et la probabilité <strong>lissée</strong> (basée sur tout
        l&apos;échantillon, passé et futur). Utiliser la probabilité lissée dans un backtest est un{" "}
        <strong>biais d&apos;anticipation</strong> (look-ahead bias) : elle &quot;sait&quot; déjà qu&apos;une crise
        arrive avant qu&apos;elle ne survienne, ce qui gonfle artificiellement la performance d&apos;une règle
        d&apos;investissement qui en découlerait.
          </>,
          <>
            The regime <code>S_t</code> is never observed, only the return is: the model reconstructs a <em>probability</em> of regime from the returns. It has memory (a regime tends to last, <code>p_ii</code> high) and distinguishes two readings: the <strong>filtered</strong> probability (based only on the returns up to month <code>t</code>, what an investor really knew at the time) and the <strong>smoothed</strong> probability (based on the whole sample, past and future). Using the smoothed probability in a backtest is a <strong>look-ahead bias</strong>: it “knows” a crisis is coming before it happens, which artificially inflates the performance of an investment rule derived from it.
          </>,
        )}
      </p>
    </section>
  );
}

// A small, fixed illustrative PCA example (not the live demo's cloud):
// correlation 0.85, computed once from the real `generateCorrelatedCloud` /
// `principalComponent` functions — a genuine computation, like the slide's
// "the idea: find the direction where the data vary most", not a hand-drawn
// illustration.
const DIAGRAM_SEED = 1;
const DIAGRAM_N = 80;
const DIAGRAM_CORRELATION = 0.85;

/** Static illustration of PCA: a correlated cloud with its principal (solid) and secondary (dashed) axes (S06_IML.pdf, "The idea: find the direction where the data vary most"). */
function PcaDiagram(): JSX.Element {
  const points = useMemo(() => generateCorrelatedCloud(DIAGRAM_SEED, DIAGRAM_N, DIAGRAM_CORRELATION), []);
  const pc = useMemo(() => principalComponent(points), [points]);

  const width = 420;
  const height = 300;
  const margin = { top: 20, right: 20, bottom: 20, left: 20 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs);
  const yMin = Math.min(...ys);
  const yMax = Math.max(...ys);
  const span = Math.max(xMax - xMin, yMax - yMin, 1);
  const cx = (xMin + xMax) / 2;
  const cy = (yMin + yMax) / 2;

  const toPx = (x: number) => margin.left + ((x - (cx - span / 2)) / span) * innerWidth;
  // Flip y: data-up is screen-up.
  const toPy = (y: number) => margin.top + innerHeight - ((y - (cy - span / 2)) / span) * innerHeight;

  const direction = pc.direction;
  const perp: [number, number] = [-direction[1], direction[0]];
  const projectOnto = (axis: [number, number]) =>
    points.map(([x, y]) => (x - pc.mean[0]) * axis[0] + (y - pc.mean[1]) * axis[1]);
  const majorProj = projectOnto(direction);
  const minorProj = projectOnto(perp);
  const majorMin = Math.min(...majorProj);
  const majorMax = Math.max(...majorProj);
  const minorMin = Math.min(...minorProj);
  const minorMax = Math.max(...minorProj);

  const axisEndpoint = (axis: [number, number], t: number): [number, number] => [
    pc.mean[0] + axis[0] * t,
    pc.mean[1] + axis[1] * t,
  ];
  const majorStart = axisEndpoint(direction, majorMin);
  const majorEnd = axisEndpoint(direction, majorMax);
  const minorStart = axisEndpoint(perp, minorMin);
  const minorEnd = axisEndpoint(perp, minorMax);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: "100%", maxWidth: `${width}px`, height: "auto" }}
      role="img"
      aria-label={tr(
        "Nuage de points dont les deux coordonnées sont corrélées : la forme est allongée selon une direction " +
        "(la première composante principale, trait plein), beaucoup plus resserrée perpendiculairement à celle-ci " +
        "(la seconde composante, trait pointillé). La première composante capte l'essentiel de la variance du nuage.",
        "Scatter plot whose two coordinates are correlated: the shape is stretched along one direction " +
        "(the first principal component, solid line) and much tighter perpendicular to it " +
        "(the second component, dotted line). The first component captures most of the variance of the cloud.",
      )}
    >
      {points.map(([x, y], i) => (
        <circle key={`${x}-${y}-${i}`} cx={toPx(x)} cy={toPy(y)} r={3} fill="var(--sky)" fillOpacity={0.55} />
      ))}
      <line
        x1={toPx(minorStart[0])}
        y1={toPy(minorStart[1])}
        x2={toPx(minorEnd[0])}
        y2={toPy(minorEnd[1])}
        stroke="var(--mint)"
        strokeWidth={1.5}
        strokeDasharray="5 4"
      />
      <line
        x1={toPx(majorStart[0])}
        y1={toPy(majorStart[1])}
        x2={toPx(majorEnd[0])}
        y2={toPy(majorEnd[1])}
        stroke="var(--coral)"
        strokeWidth={2.5}
      />
      <text x={toPx(majorEnd[0]) + 6} y={toPy(majorEnd[1])} fontSize="11" fill="var(--coral)">
        PC1
      </text>
      <text x={toPx(minorEnd[0]) + 6} y={toPy(minorEnd[1])} fontSize="11" fill="var(--mint)">
        PC2
      </text>
    </svg>
  );
}

// Fixed seed/size for the PCA demo cloud: only the correlation control (a
// real control) should change what is computed, not an arbitrary re-roll.
const PCA_SEED = 7;
const PCA_N = 200;
const CORRELATION_OPTIONS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const DEFAULT_CORRELATION = 0.7;

type ScatterProps = {
  points: Array<[number, number]>;
  colors?: string[];
  shapes?: number[];
  markers?: Array<[number, number]>;
  axis?: { mean: [number, number]; direction: [number, number] } | null;
};

/**
 * One SVG mark per shape index — so cluster identity survives even where
 * two cluster colors read close to each other at a glance, not hue alone.
 */
function ShapeMark({ shape, x, y, r, fill }: { shape: number; x: number; y: number; r: number; fill: string }): JSX.Element {
  switch (shape % 5) {
    case 1:
      return <rect x={x - r} y={y - r} width={r * 2} height={r * 2} fill={fill} fillOpacity={0.8} />;
    case 2:
      return <polygon points={`${x},${y - r * 1.2} ${x - r * 1.1},${y + r} ${x + r * 1.1},${y + r}`} fill={fill} fillOpacity={0.8} />;
    case 3:
      return <polygon points={`${x},${y - r * 1.3} ${x + r * 1.3},${y} ${x},${y + r * 1.3} ${x - r * 1.3},${y}`} fill={fill} fillOpacity={0.8} />;
    case 4:
      return (
        <g stroke={fill} strokeWidth={2} strokeOpacity={0.85}>
          <line x1={x - r} y1={y} x2={x + r} y2={y} />
          <line x1={x} y1={y - r} x2={x} y2={y + r} />
        </g>
      );
    default:
      return <circle cx={x} cy={y} r={r} fill={fill} fillOpacity={0.75} />;
  }
}

/** Auto-scaled 2D scatter, with an optional principal-axis line and/or marker points — recomputed from live data, never a precomputed illustration. */
function Scatter({ points, colors, shapes, markers, axis }: ScatterProps): JSX.Element {
  const width = 440;
  const height = 360;
  const margin = { top: 16, right: 16, bottom: 16, left: 16 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  const allX = points.map((p) => p[0]).concat(markers?.map((p) => p[0]) ?? []);
  const allY = points.map((p) => p[1]).concat(markers?.map((p) => p[1]) ?? []);
  const xMin = Math.min(...allX);
  const xMax = Math.max(...allX);
  const yMin = Math.min(...allY);
  const yMax = Math.max(...allY);
  const span = Math.max(xMax - xMin, yMax - yMin, 1) * 1.1;
  const cx = (xMin + xMax) / 2;
  const cy = (yMin + yMax) / 2;

  const toPx = (x: number) => margin.left + ((x - (cx - span / 2)) / span) * innerWidth;
  const toPy = (y: number) => margin.top + innerHeight - ((y - (cy - span / 2)) / span) * innerHeight;

  let axisLine: { x1: number; y1: number; x2: number; y2: number } | null = null;
  if (axis) {
    const projections = points.map(
      ([x, y]) => (x - axis.mean[0]) * axis.direction[0] + (y - axis.mean[1]) * axis.direction[1],
    );
    const tMin = Math.min(...projections);
    const tMax = Math.max(...projections);
    axisLine = {
      x1: axis.mean[0] + axis.direction[0] * tMin,
      y1: axis.mean[1] + axis.direction[1] * tMin,
      x2: axis.mean[0] + axis.direction[0] * tMax,
      y2: axis.mean[1] + axis.direction[1] * tMax,
    };
  }

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", maxWidth: `${width}px`, height: "auto" }} aria-hidden="true">
      {points.map(([x, y], i) => (
        <ShapeMark
          key={`${x}-${y}-${i}`}
          shape={shapes ? shapes[i] : 0}
          x={toPx(x)}
          y={toPy(y)}
          r={3.5}
          fill={colors ? colors[i] : "var(--sky)"}
        />
      ))}
      {axisLine && (
        <line
          x1={toPx(axisLine.x1)}
          y1={toPy(axisLine.y1)}
          x2={toPx(axisLine.x2)}
          y2={toPy(axisLine.y2)}
          stroke="var(--coral)"
          strokeWidth={2.5}
        />
      )}
      {markers?.map(([x, y], i) => (
        <g key={`marker-${x}-${y}-${i}`}>
          <line x1={toPx(x) - 6} y1={toPy(y) - 6} x2={toPx(x) + 6} y2={toPy(y) + 6} stroke="var(--sky)" strokeWidth={2.5} />
          <line x1={toPx(x) - 6} y1={toPy(y) + 6} x2={toPx(x) + 6} y2={toPy(y) - 6} stroke="var(--sky)" strokeWidth={2.5} />
        </g>
      ))}
    </svg>
  );
}

// Fixed seed/true structure for the k-means demo dataset: only the k control
// (a real control) should change what is computed, not an arbitrary re-roll
// — the same points are re-clustered into k groups, never re-generated.
const KMEANS_SEED = 11;
const TRUE_CLUSTERS_COUNT = 4;
const POINTS_PER_CLUSTER = 25;
const KMEANS_MAX_ITERATIONS = 50;
const K_OPTIONS = [2, 3, 4, 5];
const DEFAULT_K = 4;

// Distinguishable colors for up to 5 clusters on the dark ground. Cluster
// identity is also carried by shape (see ShapeMark), never by hue alone.
const CLUSTER_COLORS = ["var(--sky)", "var(--amber)", "var(--mint)", "var(--pink)", "var(--lime)"];

function computeWcss(points: Array<[number, number]>, centroids: Array<[number, number]>, assignments: number[]): number {
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const c = centroids[assignments[i]];
    const dx = points[i][0] - c[0];
    const dy = points[i][1] - c[1];
    total += dx * dx + dy * dy;
  }
  return total;
}

export default function Unsupervised(): JSX.Element {
  useDocumentTitle(tr("Atlas — PCA, k-means & détection de régimes", "Atlas — PCA, k-means & regime detection"));

  const [correlation, setCorrelation] = useState(DEFAULT_CORRELATION);
  const [k, setK] = useState(DEFAULT_K);

  const pcaPoints = useMemo(() => generateCorrelatedCloud(PCA_SEED, PCA_N, correlation), [correlation]);
  const pc = useMemo(() => principalComponent(pcaPoints), [pcaPoints]);

  // The dataset only depends on the fixed seed/true cluster count, never on
  // the k control — moving that control must re-cluster the *same* sample,
  // not re-roll it.
  const kmeansPoints = useMemo(
    () => generateClusterDataset(KMEANS_SEED, TRUE_CLUSTERS_COUNT, POINTS_PER_CLUSTER),
    [],
  );
  const { centroids, assignments } = useMemo(
    () => kMeans(kmeansPoints, k, KMEANS_MAX_ITERATIONS),
    [kmeansPoints, k],
  );
  const wcss = useMemo(() => computeWcss(kmeansPoints, centroids, assignments), [kmeansPoints, centroids, assignments]);
  const pointColors = useMemo(() => assignments.map((a) => CLUSTER_COLORS[a % CLUSTER_COLORS.length]), [assignments]);

  return (
    <div className="fiche-page">
      <HeaderBand title={tr("PCA, k-means & détection de régimes", "PCA, k-means & regime detection")} session="Session 6" status="cours-leger" />

      <CoursSection />

      <div className="chart-plate">
        <div className="plate-title">{tr("Fig. 1 — Un nuage de points et sa première composante principale", "Fig. 1 — A scatter plot and its first principal component")}</div>
        <div className="plate-body">
          <PcaDiagram />
        </div>
      </div>

      <section aria-label={tr("Exemple dynamique — PCA", "Live example: PCA")} className="fiche-demo">
        <h2>{tr("Exemple dynamique — analyse en composantes principales", "Live example: principal component analysis")}</h2>
        <p>
          {tr(
            <>
              {PCA_N} points dont les deux coordonnées partagent un facteur commun pondéré par la corrélation choisie.
              Déplacez le curseur de corrélation : le nuage et sa première composante principale (vecteur propre
              dominant de la matrice de covariance 2×2) sont recalculés à chaque changement, rien n&apos;est
              préenregistré.
            </>,
            <>
              {PCA_N} points whose two coordinates share a common factor weighted by the chosen correlation. Move the
              correlation slider: the cloud and its first principal component (the dominant eigenvector of the 2×2
              covariance matrix) are recomputed at every change, nothing is prerecorded.
            </>,
          )}
        </p>

        <div className="data-panel">
          <div className="scale-bar" style={{ flex: "1 1 240px" }}>
            <div className="scale-label">
              <label htmlFor="pca-correlation">{tr("Corrélation", "Correlation")}</label>
              <span className="value">
                <TickValue>{fixed(correlation, 2)}</TickValue>
              </span>
            </div>
            <input
              id="pca-correlation"
              type="range"
              min={0}
              max={CORRELATION_OPTIONS.length - 1}
              step={1}
              value={CORRELATION_OPTIONS.indexOf(correlation)}
              onChange={(e) => setCorrelation(CORRELATION_OPTIONS[Number(e.target.value)])}
            />
          </div>
        </div>

        <div className="chart-plate">
          <div className="plate-title">{tr("Fig. 2 — Nuage de points et première composante principale", "Fig. 2 — Scatter plot and first principal component")}</div>
          <div className="plate-body">
            <Scatter points={pcaPoints} axis={{ mean: pc.mean, direction: pc.direction }} />
          </div>
        </div>

        <div className="stat-tiles">
          <div className="stat-tile">
            <div className="lbl">{tr("Variance expliquée par PC1", "Variance explained by PC1")}</div>
            <div className="val" data-testid="pca-explained-variance">
              <TickValue>{percentOf(pc.explainedVarianceRatio, 1)}</TickValue>
            </div>
          </div>
        </div>
      </section>

      <section aria-label={tr("Exemple dynamique — k-means", "Live example: k-means")} className="fiche-demo">
        <h2>{tr("Exemple dynamique — k-means", "Live example: k-means")}</h2>
        <p>
          {tr(
            <>
              {TRUE_CLUSTERS_COUNT * POINTS_PER_CLUSTER} points organisés en {TRUE_CLUSTERS_COUNT} groupes bien séparés.
              Changez le nombre de groupes <code>k</code> demandé à l&apos;algorithme : k-means (algorithme de Lloyd,
              initialisation déterministe) est relancé à chaque changement sur le même échantillon, et la couleur de
              chaque point ainsi que la position des centroïdes (croix) sont recalculées.
            </>,
            <>
              {TRUE_CLUSTERS_COUNT * POINTS_PER_CLUSTER} points arranged in {TRUE_CLUSTERS_COUNT} well-separated
              clusters. Change the number of clusters <code>k</code> asked of the algorithm: k-means (Lloyd’s algorithm,
              deterministic initialization) is rerun at every change on the same sample, and the color of each point
              and the position of the centroids (crosses) are recomputed.
            </>,
          )}
        </p>

        <div className="data-panel">
          <div>
            <label htmlFor="kmeans-k">{tr("Nombre de groupes k", "Number of clusters k")}</label>
            <br />
            <select id="kmeans-k" value={k} onChange={(e) => setK(Number(e.target.value))}>
              {K_OPTIONS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="chart-plate">
          <div className="plate-title">{tr(`Fig. 3 — Points colorés par groupe assigné et centroïdes (k=${k})`, `Fig. 3 — Points colored by assigned cluster, and centroids (k=${k})`)}</div>
          <div className="plate-body">
            <Scatter points={kmeansPoints} colors={pointColors} shapes={assignments} markers={centroids} />
          </div>
        </div>

        <div className="stat-tiles">
          <div className="stat-tile">
            <div className="lbl">{tr("Somme des carrés intra-groupe (WCSS)", "Within-cluster sum of squares (WCSS)")}</div>
            <div className="val" data-testid="kmeans-wcss">
              <TickValue>{fixed(wcss, 1)}</TickValue>
            </div>
          </div>
          <div className="stat-tile">
            <div className="lbl">{tr("Nombre de groupes", "Number of clusters")}</div>
            <div className="val" data-testid="kmeans-k">
              <TickValue>{k}</TickValue>
            </div>
          </div>
        </div>
      </section>

      <p className="footnote">
        {tr(<>Pour aller plus loin : <em>Introduction to Machine Learning</em>, Session 6.</>, <>To go further: <em>Introduction to Machine Learning</em>, Session 6.</>)}
      </p>
    </div>
  );
}

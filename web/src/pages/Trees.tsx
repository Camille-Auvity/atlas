import { useMemo, useState, type JSX } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { buildTree, predict, type Point, type TreeNode } from "../lib/demos/trees";
import { percentOf } from "../lib/format";
import { tr } from "../lib/i18n";
import { createRng } from "../lib/rng";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { HeaderBand, TickValue } from "../components/FicheHeader";

// Gini impurity (S04_IML.pdf, "Classification trees: impurity") and the
// size-weighted split score (S04_IML.pdf, "Regression trees: choose the
// split that most reduces the error" / its classification counterpart),
// pre-rendered to KaTeX's HTML once at module load — the LaTeX source never
// changes across renders.
const GINI_HTML = katex.renderToString(
  String.raw`G(R) = 1 - \sum_{k \in \{0,1\}} \hat p_k^2`,
  { throwOnError: false, displayMode: true },
);
const SPLIT_SCORE_HTML = katex.renderToString(
  String.raw`\frac{n_1}{n}\,G(R_1) \;+\; \frac{n_2}{n}\,G(R_2)`,
  { throwOnError: false, displayMode: true },
);

// Fixed seed/size for the demo dataset: only the max-depth control (a real
// control) should change what is computed, not an arbitrary re-roll.
const SEED = 7;
const N_POINTS = 240;
// Held out, never used to grow the tree — lets the demo show the train/test
// accuracy gap that depth-driven overfitting produces (the same pattern as
// Pipeline.tsx's train/test MSE readout).
const TRAIN_SIZE = 160;
// `generateTreeDataset` labels points deterministically by `x < 5`, which
// is perfectly separable by one split — every depth from 1 to 5 would then
// grow the identical two-leaf tree. This page's own demo flips this share
// of labels at random instead, so no split sequence reaches 100% accuracy
// and a deep-enough tree can genuinely overfit that noise.
const LABEL_FLIP_PROB = 0.2;
const MAX_DEPTH_OPTIONS = [0, 1, 2, 3, 4, 5];
const DEFAULT_MAX_DEPTH = 2;

/**
 * Generate the page's own classification dataset: `n` points uniform in
 * `[0, 10] x [0, 10]`, labelled by `x < 5` like `generateTreeDataset`, but
 * with each label independently flipped with probability `flipProb` — real
 * label noise, not a deterministic, perfectly separable rule. Deterministic
 * for a given `seed`.
 */
function generateNoisyTreeDataset(seed: number, n: number, flipProb: number): Point[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => {
    const x = rng() * 10;
    const y = rng() * 10;
    const trueLabel: 0 | 1 = x < 5 ? 0 : 1;
    const label: 0 | 1 = rng() < flipProb ? (trueLabel === 0 ? 1 : 0) : trueLabel;
    return { x, y, label };
  });
}

function accuracyOf(points: Point[], tree: TreeNode): number {
  const correct = points.filter((p) => predict(tree, p) === p.label).length;
  return correct / points.length;
}

/** The "cours" section: why trees, CART/Gini, overfitting & pruning, random forests (S04_IML.pdf). */
function CoursSection(): JSX.Element {
  return (
    <section className="fiche-cours" aria-label={tr("Cours", "Course")}>
      <h2>{tr("Cours", "Course")}</h2>
      <p>
        {tr(
          <>
        Un modèle linéaire ou logistique impose deux hypothèses fortes : une pente identique partout, et des effets{" "}
        <strong>additifs</strong> (l&apos;effet d&apos;un prédicteur ne dépend pas des autres, sauf à ajouter des
        termes d&apos;interaction à la main). Un <strong>arbre de décision</strong> abandonne ces deux hypothèses :
        il pose une suite de questions oui/non, chacune sur un seul prédicteur à la fois, et découpe ainsi
        l&apos;espace des prédicteurs en rectangles (parallèles aux axes) auxquels il associe une prédiction
        constante. Seuils et interactions apparaissent donc sans travail supplémentaire, et comme une coupure ne
        dépend que de l&apos;<em>ordre</em> des valeurs, aucune standardisation n&apos;est nécessaire : x, log x ou
        x/1000 donnent le même arbre.
          </>,
          <>
            A linear or logistic model imposes two strong assumptions: the same slope everywhere, and <strong>additive</strong> effects (one predictor’s effect does not depend on the others, unless you add interaction terms by hand). A <strong>decision tree</strong> drops both assumptions: it asks a series of yes/no questions, each on a single predictor at a time, and so cuts the predictor space into rectangles (parallel to the axes), each with a constant prediction. Thresholds and interactions therefore appear with no extra work, and since a cut depends only on the <em>order</em> of the values, no standardization is needed: x, log x or x/1000 give the same tree.
          </>,
        )}
      </p>
      <p>
        {tr(
          <>
        La construction (algorithme <strong>CART</strong>) est <strong>récursive</strong> et{" "}
        <strong>gloutonne</strong> : à chaque nœud, on cherche le couple (prédicteur, seuil) qui réduit le plus
        l&apos;impureté pondérée des deux enfants, sans jamais revenir sur un choix déjà fait — ce qui trouve un bon
        arbre, pas nécessairement le meilleur (les explorer tous est hors de portée). Pour une cible binaire,
        l&apos;impureté d&apos;un nœud est mesurée par l&apos;indice de <strong>Gini</strong>, qui vaut 0 si le nœud
        est pur (une seule classe) et son maximum si les classes y sont à 50/50 :
          </>,
          <>
            The construction (the <strong>CART</strong> algorithm) is <strong>recursive</strong> and <strong>greedy</strong>: at each node, you look for the pair (predictor, threshold) that most reduces the weighted impurity of the two children, never going back on a choice already made. This finds a good tree, not necessarily the best one (trying them all is out of reach). For a binary target, the impurity of a node is measured by the <strong>Gini</strong> index, which is 0 if the node is pure (a single class) and at its maximum if the classes are split 50/50:
          </>,
        )}
      </p>
      <div dangerouslySetInnerHTML={{ __html: GINI_HTML }} />
      <p>{tr("Un split est noté par l'impureté de ses deux enfants, pondérée par leur taille :", "A split is scored by the impurity of its two children, weighted by their size:")}</p>
      <div dangerouslySetInnerHTML={{ __html: SPLIT_SCORE_HTML }} />
      <p>
        {tr(
          <>
        Un arbre que l&apos;on laisse grandir jusqu&apos;à ce que chaque feuille soit pure atteint une erreur
        d&apos;entraînement nulle — il a appris l&apos;échantillon par cœur — mais son erreur de test se dégrade :
        c&apos;est le <strong>sur-apprentissage</strong>. On le contrôle en limitant la profondeur maximale ou le
        nombre minimal d&apos;observations par feuille, ou en élaguant après coup (pruning à coût-complexité), le
        niveau étant choisi par validation croisée, jamais sur le jeu de test. Un arbre a aussi des faiblesses
        structurelles : une frontière diagonale est approximée par un escalier de rectangles (là où une régression
        logistique n&apos;aurait besoin que de deux coefficients), il ne peut pas <strong>extrapoler</strong>{" "}
        au-delà du domaine d&apos;entraînement (la prédiction reste plate, celle de la dernière feuille), et il est{" "}
        <strong>instable</strong> — un petit changement dans les données peut changer le premier split et, en
        cascade, tout l&apos;arbre en dessous.
          </>,
          <>
            A tree left to grow until every leaf is pure reaches zero training error (it has learned the sample by heart), but its test error gets worse: this is <strong>overfitting</strong>. You control it by limiting the maximum depth or the minimum number of observations per leaf, or by pruning afterward (cost-complexity pruning), with the level chosen by cross-validation, never on the test set. A tree also has structural weaknesses: a diagonal boundary is approximated by a staircase of rectangles (where a logistic regression would need only two coefficients), it cannot <strong>extrapolate</strong> beyond the training domain (the prediction stays flat, that of the last leaf), and it is <strong>unstable</strong>: a small change in the data can change the first split and, in cascade, the whole tree below it.
          </>,
        )}
      </p>
      <p>
        {tr(
          <>
        Les <strong>forêts aléatoires</strong> exploitent cette instabilité plutôt que de la subir. Le{" "}
        <strong>bagging</strong> construit B arbres profonds sur B échantillons bootstrap (tirés avec remise dans
        l&apos;échantillon d&apos;entraînement) et moyenne leurs prédictions : chaque arbre garde un biais faible, et
        la moyenne réduit la variance. Mais des arbres baggés restent corrélés, car ils ouvrent presque tous sur le
        même prédicteur fort. La forêt aléatoire ajoute un second ingrédient de hasard : à chaque split, seul un
        sous-ensemble de m prédicteurs tirés au hasard (parmi p) est autorisé à concourir, ce qui décorrèle les
        arbres. La variance de la moyenne de B arbres de corrélation ρ et de variance σ² vaut ρσ² + (1-ρ)σ²/B : plus
        d&apos;arbres fait tendre le second terme vers 0, mais seul un m plus petit abaisse le plancher ρσ². m est
        donc un arbitrage (trop petit, chaque arbre devient trop faible) ; en pratique on le règle, ainsi que la
        taille des feuilles, par l&apos;erreur <strong>out-of-bag</strong> (chaque arbre n&apos;ayant pas vu environ
        37&nbsp;% de l&apos;échantillon, elle sert de validation gratuite) plutôt que sur le jeu de test. Le prix à
        payer : contrairement à un petit arbre, une forêt de centaines d&apos;arbres ne se lit plus directement, et
        son interprétation passe par des mesures d&apos;importance des variables (à prendre avec précaution si des
        prédicteurs sont corrélés).
          </>,
          <>
            <strong>Random forests</strong> exploit this instability rather than suffer from it. <strong>Bagging</strong> builds B deep trees on B bootstrap samples (drawn with replacement from the training sample) and averages their predictions: each tree keeps a low bias, and the average reduces the variance. But bagged trees stay correlated, because almost all of them open on the same strong predictor. The random forest adds a second ingredient of chance: at each split, only a subset of m randomly drawn predictors (out of p) is allowed to compete, which decorrelates the trees. The variance of the average of B trees with correlation ρ and variance σ² is ρσ² + (1-ρ)σ²/B: more trees drive the second term toward 0, but only a smaller m lowers the floor ρσ². m is therefore a trade-off (too small, and each tree becomes too weak); in practice you tune it, along with the leaf size, using the <strong>out-of-bag</strong> error (since each tree has not seen about 37%&nbsp;of the sample, it serves as free validation) rather than the test set. The price to pay: unlike a small tree, a forest of hundreds of trees can no longer be read directly, and its interpretation goes through variable importance measures (to be taken with care if predictors are correlated).
          </>,
        )}
      </p>
    </section>
  );
}

type DiagramNode = { label: string; left?: DiagramNode; right?: DiagramNode; leaf?: boolean };

// A small, static illustrative tree (not the live demo's tree): three
// levels, two questions on two different features, four leaves — enough to
// show the mechanism (a threshold on one feature at a time) without being
// tied to the dataset below.
const DIAGRAM_TREE: DiagramNode = {
  label: tr("x ≤ 5 ?", "x ≤ 5?"),
  left: {
    label: tr("y ≤ 3 ?", "y ≤ 3?"),
    left: { label: tr("classe 0", "class 0"), leaf: true },
    right: { label: tr("classe 0", "class 0"), leaf: true },
  },
  right: {
    label: tr("y ≤ 7 ?", "y ≤ 7?"),
    left: { label: tr("classe 1", "class 1"), leaf: true },
    right: { label: tr("classe 1", "class 1"), leaf: true },
  },
};

/** Static illustration of a small binary decision tree (S04_IML.pdf, "The idea: cut the space into rectangles"). */
function TreeDiagram(): JSX.Element {
  const width = 520;
  const height = 230;
  const boxWidth = 96;
  const boxHeight = 40;
  const levelY = [20, 100, 180];
  const levelX = [[260], [130, 390], [65, 195, 325, 455]];

  const box = (x: number, y: number, label: string) => (
    <g key={`${x}-${y}-${label}`}>
      <rect x={x - boxWidth / 2} y={y} width={boxWidth} height={boxHeight} fill="none" stroke="currentColor" />
      <text x={x} y={y + boxHeight / 2 + 4} textAnchor="middle" fontSize="12" fill="currentColor">
        {label}
      </text>
    </g>
  );

  const edge = (x1: number, y1: number, x2: number, y2: number, label: string) => (
    <g key={`${x1}-${y1}-${x2}-${y2}`}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" strokeWidth={1} />
      <text x={(x1 + x2) / 2 + (x2 > x1 ? 8 : -8)} y={(y1 + y2) / 2} fontSize="10" fill="currentColor" textAnchor="middle">
        {label}
      </text>
    </g>
  );

  const root = DIAGRAM_TREE;
  const l1 = [root.left!, root.right!];
  const l2 = [root.left!.left!, root.left!.right!, root.right!.left!, root.right!.right!];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: "100%", maxWidth: `${width}px`, height: "auto" }}
      role="img"
      aria-label={tr(
        "Arbre de décision à trois niveaux : la racine pose la question « x est-il inférieur ou égal à 5 ? », " +
        "chacun de ses deux enfants pose une question sur y avec un seuil différent, et les quatre feuilles " +
        "prédisent une classe constante. Chaque question ne porte que sur un seul prédicteur à la fois.",
        "Three-level decision tree: the root asks the question “is x less than or equal to 5?”, " +
        "each of its two children asks a question about y with a different threshold, and the four leaves " +
        "predict a constant class. Each question concerns only a single predictor at a time.",
      )}
    >
      {box(levelX[0][0], levelY[0], root.label)}
      {l1.map((node, i) => box(levelX[1][i], levelY[1], node.label))}
      {l2.map((node, i) => box(levelX[2][i], levelY[2], node.label))}

      {edge(levelX[0][0] - 20, levelY[0] + boxHeight, levelX[1][0] + 10, levelY[1], tr("oui", "yes"))}
      {edge(levelX[0][0] + 20, levelY[0] + boxHeight, levelX[1][1] - 10, levelY[1], tr("non", "no"))}

      {edge(levelX[1][0] - 20, levelY[1] + boxHeight, levelX[2][0] + 10, levelY[2], tr("oui", "yes"))}
      {edge(levelX[1][0] + 20, levelY[1] + boxHeight, levelX[2][1] - 10, levelY[2], tr("non", "no"))}
      {edge(levelX[1][1] - 20, levelY[1] + boxHeight, levelX[2][2] + 10, levelY[2], tr("oui", "yes"))}
      {edge(levelX[1][1] + 20, levelY[1] + boxHeight, levelX[2][3] - 10, levelY[2], tr("non", "no"))}
    </svg>
  );
}

type Bounds = { xMin: number; xMax: number; yMin: number; yMax: number };

const DOMAIN: Bounds = { xMin: 0, xMax: 10, yMin: 0, yMax: 10 };

/** Walk the (live, computed) tree and collect the axis-aligned rectangle + prediction of every leaf, clipped to `bounds`. */
function collectRegions(node: TreeNode, bounds: Bounds): Array<{ bounds: Bounds; prediction: 0 | 1 }> {
  if (node.kind === "leaf") return [{ bounds, prediction: node.prediction }];
  if (node.feature === "x") {
    return [
      ...collectRegions(node.left, { ...bounds, xMax: node.threshold }),
      ...collectRegions(node.right, { ...bounds, xMin: node.threshold }),
    ];
  }
  return [
    ...collectRegions(node.left, { ...bounds, yMax: node.threshold }),
    ...collectRegions(node.right, { ...bounds, yMin: node.threshold }),
  ];
}

function countLeaves(node: TreeNode): number {
  return node.kind === "leaf" ? 1 : countLeaves(node.left) + countLeaves(node.right);
}

type TreesChartProps = { trainPoints: Point[]; testPoints: Point[]; tree: TreeNode };

/**
 * Plots the labelled train/test scatter (test points as open rings, like
 * Pipeline.tsx's FitChart) and the partition rectangles of `tree`, both
 * recomputed from the live tree (never a precomputed illustration): the
 * rectangles are `collectRegions(tree, DOMAIN)`, not hand-drawn shapes.
 */
function TreesChart({ trainPoints, testPoints, tree }: TreesChartProps): JSX.Element {
  const width = 440;
  const height = 440;
  const margin = { top: 10, right: 10, bottom: 10, left: 10 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  const toPx = (x: number) => margin.left + ((x - DOMAIN.xMin) / (DOMAIN.xMax - DOMAIN.xMin)) * innerWidth;
  const toPy = (y: number) => margin.top + innerHeight - ((y - DOMAIN.yMin) / (DOMAIN.yMax - DOMAIN.yMin)) * innerHeight;

  const regions = collectRegions(tree, DOMAIN);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", maxWidth: `${width}px`, height: "auto" }} aria-hidden="true">
      {regions.map((region, i) => (
        <rect
          key={`region-${i}`}
          x={toPx(region.bounds.xMin)}
          y={toPy(region.bounds.yMax)}
          width={Math.max(0, toPx(region.bounds.xMax) - toPx(region.bounds.xMin))}
          height={Math.max(0, toPy(region.bounds.yMin) - toPy(region.bounds.yMax))}
          fill={region.prediction === 1 ? "var(--amber)" : "var(--sky)"}
          fillOpacity={0.1}
          stroke="var(--line)"
          strokeWidth={1}
        />
      ))}
      {trainPoints.map((p) => (
        <circle
          key={`train-${p.x}-${p.y}`}
          cx={toPx(p.x)}
          cy={toPy(p.y)}
          r={3}
          fill={p.label === 1 ? "var(--amber)" : "var(--sky)"}
          fillOpacity={0.8}
        />
      ))}
      {testPoints.map((p) => (
        <circle
          key={`test-${p.x}-${p.y}`}
          cx={toPx(p.x)}
          cy={toPy(p.y)}
          r={3.5}
          fill="none"
          stroke={p.label === 1 ? "var(--amber)" : "var(--sky)"}
          strokeWidth={1.5}
        />
      ))}
    </svg>
  );
}

export default function Trees(): JSX.Element {
  useDocumentTitle(tr("Atlas — Arbres de décision & forêts aléatoires", "Atlas — Decision trees & random forests"));

  const [maxDepth, setMaxDepth] = useState(DEFAULT_MAX_DEPTH);

  // The dataset only depends on the fixed seed/size, never on the max-depth
  // control — moving that control must regrow a tree on the *same* sample,
  // not re-roll it.
  const points = useMemo(() => generateNoisyTreeDataset(SEED, N_POINTS, LABEL_FLIP_PROB), []);
  const trainPoints = useMemo(() => points.slice(0, TRAIN_SIZE), [points]);
  const testPoints = useMemo(() => points.slice(TRAIN_SIZE), [points]);

  const tree = useMemo(() => buildTree(trainPoints, maxDepth), [trainPoints, maxDepth]);

  const trainAccuracy = useMemo(() => accuracyOf(trainPoints, tree), [trainPoints, tree]);
  const testAccuracy = useMemo(() => accuracyOf(testPoints, tree), [testPoints, tree]);

  const leafCount = useMemo(() => countLeaves(tree), [tree]);

  return (
    <div className="fiche-page">
      <HeaderBand title={tr("Arbres de décision & forêts aléatoires", "Decision trees & random forests")} session="Session 4" status="cours-leger" />

      <CoursSection />

      <div className="chart-plate">
        <div className="plate-title">{tr("Fig. 1 — Un petit arbre de décision", "Fig. 1 — A small decision tree")}</div>
        <div className="plate-body">
          <TreeDiagram />
        </div>
      </div>

      <section aria-label={tr("Exemple dynamique", "Live example")} className="fiche-demo">
        <h2>{tr("Exemple dynamique — construction d'un arbre par impureté de Gini", "Live example: building a tree with Gini impurity")}</h2>
        <p>
          {tr(
            <>
              {N_POINTS} points tirés dans le carré [0,&nbsp;10] × [0,&nbsp;10] et séparés en {TRAIN_SIZE} points
              d&apos;entraînement (pleins) et {N_POINTS - TRAIN_SIZE} points de test (cerclés). L&apos;étiquette suit la
              position par rapport à la droite x&nbsp;=&nbsp;5, mais {Math.round(LABEL_FLIP_PROB * 100)}&nbsp;% des
              points sont volontairement mal étiquetés : aucune profondeur n&apos;atteint donc 100&nbsp;% de précision.
              Changez la profondeur maximale : l&apos;arbre (CART, impureté de Gini) est reconstruit sur l&apos;échantillon
              d&apos;entraînement et ses rectangles de partition sont recalculés en direct — au-delà d&apos;une certaine
              profondeur, la précision d&apos;entraînement continue de monter alors que la précision de test stagne ou
              se degrade : c&apos;est le sur-apprentissage décrit plus haut.
            </>,
            <>
              {N_POINTS} points drawn in the square [0,&nbsp;10] × [0,&nbsp;10] and split into {TRAIN_SIZE} training
              points (filled) and {N_POINTS - TRAIN_SIZE} test points (ringed). The label follows the position
              relative to the line x&nbsp;=&nbsp;5, but {Math.round(LABEL_FLIP_PROB * 100)}% of the points are
              deliberately mislabeled: no depth therefore reaches 100% accuracy. Change the maximum depth: the tree
              (CART, Gini impurity) is rebuilt on the training sample and its partition rectangles are recomputed live.
              Beyond a certain depth, the training accuracy keeps rising while the test accuracy stalls or gets worse:
              this is the overfitting described above.
            </>,
          )}
        </p>

        <div className="data-panel">
          <div>
            <label htmlFor="trees-max-depth">{tr("Profondeur maximale", "Maximum depth")}</label>
            <br />
            <select
              id="trees-max-depth"
              value={maxDepth}
              onChange={(e) => setMaxDepth(Number(e.target.value))}
            >
              {MAX_DEPTH_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="chart-plate">
          <div className="plate-title">{tr(`Fig. 2 — Nuage de points et partitions de l'arbre (profondeur ${maxDepth})`, `Fig. 2 — Scatter plot and partitions of the tree (depth ${maxDepth})`)}</div>
          <div className="plate-body">
            <TreesChart trainPoints={trainPoints} testPoints={testPoints} tree={tree} />
          </div>
        </div>

        <div className="stat-tiles">
          <div className="stat-tile">
            <div className="lbl">{tr("Précision — entraînement", "Accuracy: training")}</div>
            <div className="val" data-testid="trees-accuracy">
              <TickValue>{percentOf(trainAccuracy, 1)}</TickValue>
            </div>
          </div>
          <div className="stat-tile">
            <div className="lbl">{tr("Précision — test", "Accuracy: test")}</div>
            <div className="val" data-testid="trees-test-accuracy">
              <TickValue>{percentOf(testAccuracy, 1)}</TickValue>
            </div>
          </div>
          <div className="stat-tile">
            <div className="lbl">{tr("Nombre de feuilles", "Number of leaves")}</div>
            <div className="val" data-testid="trees-leaves">
              <TickValue>{leafCount}</TickValue>
            </div>
          </div>
        </div>
      </section>

      <p className="footnote">
        {tr(<>Pour aller plus loin : <em>Introduction to Machine Learning</em>, Session 4.</>, <>To go further: <em>Introduction to Machine Learning</em>, Session 4.</>)}
      </p>
    </div>
  );
}

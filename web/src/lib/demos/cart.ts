import { createRng } from "../rng";
import { solveLinear } from "./penalized";
import { sigmoid } from "./regression";
import { dmath } from "../dmath";

// CART classification trees, bagging and random forests as in the course
// (Session 4): Gini impurity 2p(1 − p), greedy binary splits, cost-complexity
// pruning, bootstrap samples, out-of-bag error and variable importance.

export type Row = { x: number[]; y: 0 | 1 };
export type Split = { feature: number; threshold: number; gain: number; left: Tree; right: Tree };
export type Tree = { n: number; ones: number; split: Split | null };
export type Rng = () => number;

export const gini = (ones: number, n: number): number => (n === 0 ? 0 : 2 * (ones / n) * (1 - ones / n));
export const share = (t: Tree): number => (t.n === 0 ? 0 : t.ones / t.n);
const countOnes = (rows: Row[]) => rows.reduce((s, r) => s + r.y, 0);

export type Cut = { threshold: number; score: number };

/** The size-weighted Gini of every possible threshold on one feature (midpoints between observed values). */
export function cutCurve(rows: Row[], feature: number, minLeaf = 1): Cut[] {
  const sorted = [...rows].sort((a, b) => a.x[feature] - b.x[feature]);
  const total = countOnes(rows);
  const cuts: Cut[] = [];
  let ones = 0;
  for (let i = 1; i < sorted.length; i++) {
    ones += sorted[i - 1].y;
    const low = sorted[i - 1].x[feature];
    const high = sorted[i].x[feature];
    if (low === high || i < minLeaf || sorted.length - i < minLeaf) continue;
    const score = (i * gini(ones, i) + (sorted.length - i) * gini(total - ones, sorted.length - i)) / sorted.length;
    cuts.push({ threshold: (low + high) / 2, score });
  }
  return cuts;
}

export function bestCut(rows: Row[], feature: number, minLeaf = 1): Cut | null {
  let best: Cut | null = null;
  for (const cut of cutCurve(rows, feature, minLeaf)) if (!best || cut.score < best.score - 1e-12) best = cut;
  return best;
}

export type Growth = { maxDepth: number; minLeaf: number; tries?: number; rng?: Rng };

/** Greedy recursive splitting. With `tries`, each split only sees that many features drawn at random. */
export function grow(rows: Row[], options: Growth, depth = 0): Tree {
  const node: Tree = { n: rows.length, ones: countOnes(rows), split: null };
  if (depth >= options.maxDepth || node.ones === 0 || node.ones === node.n) return node;

  const features = rows[0].x.map((_, j) => j);
  if (options.rng) {
    for (let i = features.length - 1; i > 0; i--) {
      const k = Math.floor(options.rng() * (i + 1));
      [features[i], features[k]] = [features[k], features[i]];
    }
  }
  const tries = options.tries ?? features.length;
  let best: (Cut & { feature: number }) | null = null;
  for (let i = 0; i < features.length; i++) {
    // Past the drawn features, keep looking only if none of them could be cut at all.
    if (i >= tries && best) break;
    const cut = bestCut(rows, features[i], options.minLeaf);
    if (cut && (!best || cut.score < best.score - 1e-12)) best = { ...cut, feature: features[i] };
  }
  if (!best) return node;

  const { feature, threshold } = best;
  node.split = {
    feature,
    threshold,
    gain: gini(node.ones, node.n) - best.score,
    left: grow(rows.filter((r) => r.x[feature] <= threshold), options, depth + 1),
    right: grow(rows.filter((r) => r.x[feature] > threshold), options, depth + 1),
  };
  return node;
}

export function probabilityOf(tree: Tree, x: number[]): number {
  let node = tree;
  while (node.split) node = x[node.split.feature] <= node.split.threshold ? node.split.left : node.split.right;
  return share(node);
}

export const leafCount = (t: Tree): number => (t.split ? leafCount(t.split.left) + leafCount(t.split.right) : 1);
export const depthOf = (t: Tree): number => (t.split ? 1 + Math.max(depthOf(t.split.left), depthOf(t.split.right)) : 0);

/** The internal nodes level by level, which is the order the animation draws them in. */
export function splitOrder(tree: Tree): Tree[] {
  const order: Tree[] = [];
  const queue = [tree];
  while (queue.length) {
    const node = queue.shift()!;
    if (!node.split) continue;
    order.push(node);
    queue.push(node.split.left, node.split.right);
  }
  return order;
}

/** The tree with only its first `count` splits. */
export function truncate(tree: Tree, count: number): Tree {
  const kept = new Set(splitOrder(tree).slice(0, count));
  const copy = (node: Tree): Tree =>
    node.split && kept.has(node) ? { ...node, split: { ...node.split, left: copy(node.split.left), right: copy(node.split.right) } } : { ...node, split: null };
  return copy(tree);
}

export type Region = { x0: number; x1: number; y0: number; y1: number; p: number; n: number };

/** The rectangles of a tree on two features, over the unit square. */
export function regions(tree: Tree, box = { x0: 0, x1: 1, y0: 0, y1: 1 }): Region[] {
  if (!tree.split) return [{ ...box, p: share(tree), n: tree.n }];
  const { feature, threshold, left, right } = tree.split;
  return feature === 0
    ? [...regions(left, { ...box, x1: threshold }), ...regions(right, { ...box, x0: threshold })]
    : [...regions(left, { ...box, y1: threshold }), ...regions(right, { ...box, y0: threshold })];
}

export type Segment = { feature: number; threshold: number; x0: number; x1: number; y0: number; y1: number };

/** The cut drawn by each split, in the same order as `splitOrder`. */
export function splitSegments(tree: Tree): Segment[] {
  const segments: Segment[] = [];
  const queue = [{ node: tree, box: { x0: 0, x1: 1, y0: 0, y1: 1 } }];
  while (queue.length) {
    const { node, box } = queue.shift()!;
    if (!node.split) continue;
    const { feature, threshold, left, right } = node.split;
    segments.push({ feature, threshold, ...box });
    queue.push({ node: left, box: feature === 0 ? { ...box, x1: threshold } : { ...box, y1: threshold } });
    queue.push({ node: right, box: feature === 0 ? { ...box, x0: threshold } : { ...box, y0: threshold } });
  }
  return segments;
}

/** One cut of the root, wherever the visitor puts it. */
export function cutAt(rows: Row[], feature: number, threshold: number) {
  const left = rows.filter((r) => r.x[feature] <= threshold);
  const right = rows.filter((r) => r.x[feature] > threshold);
  const describe = (side: Row[]) => ({ n: side.length, ones: countOnes(side), gini: gini(countOnes(side), side.length) });
  const a = describe(left);
  const b = describe(right);
  return { left: a, right: b, score: (a.n * a.gini + b.n * b.gini) / rows.length };
}

/** Share of all observations misfit by a subtree's leaves, measured by impurity. */
const impurity = (t: Tree, total: number): number =>
  t.split ? impurity(t.split.left, total) + impurity(t.split.right, total) : (t.n / total) * gini(t.ones, t.n);

/** Cost-complexity pruning: cuts the weakest branch while it saves less than `alpha` per leaf. */
export function prune(tree: Tree, alpha: number): Tree {
  if (alpha <= 0) return tree;
  let current = tree;
  for (;;) {
    let weakest: Tree | null = null;
    let cost = Infinity;
    for (const node of splitOrder(current)) {
      const saved = ((node.n / tree.n) * gini(node.ones, node.n) - impurity(node, tree.n)) / (leafCount(node) - 1);
      if (saved < cost) {
        cost = saved;
        weakest = node;
      }
    }
    if (!weakest || cost > alpha) return current;
    const target = weakest;
    const copy = (node: Tree): Tree => {
      if (node === target || !node.split) return { ...node, split: null };
      return { ...node, split: { ...node.split, left: copy(node.split.left), right: copy(node.split.right) } };
    };
    current = copy(current);
  }
}

export const errorRate = (rows: Row[], p: (x: number[]) => number): number =>
  rows.filter((r) => (p(r.x) > 0.5 ? 1 : 0) !== r.y).length / rows.length;

export type Score = { mean: number; se: number };

/** K-fold cross-validated error rate of a tree-building rule, on shuffled folds. */
export function crossValidatedError(rows: Row[], k: number, build: (train: Row[]) => Tree): Score {
  const rng = createRng(77);
  const order = rows.map((_, i) => ({ i, u: rng() })).sort((a, b) => a.u - b.u).map((e) => e.i);
  const fold = Array<number>(rows.length);
  order.forEach((row, rank) => (fold[row] = rank % k));
  const errors = Array.from({ length: k }, (_, f) => {
    const tree = build(rows.filter((_, i) => fold[i] !== f));
    return errorRate(rows.filter((_, i) => fold[i] === f), (x) => probabilityOf(tree, x));
  });
  const mean = errors.reduce((s, e) => s + e, 0) / k;
  const sd = Math.sqrt(errors.reduce((s, e) => s + dmath.pow(e - mean, 2), 0) / (k - 1));
  return { mean, se: sd / Math.sqrt(k) };
}

export type World = "blocks" | "diagonal" | "disk";

/** The probability of default behind each simulated world, on the unit square. */
export const WORLDS: Record<World, (a: number, b: number) => number> = {
  blocks: (a, b) => (a > 0.55 ? (b > 0.3 ? 0.9 : 0.45) : b < 0.35 ? 0.75 : 0.08),
  diagonal: (a, b) => (b > a ? 0.96 : 0.04),
  disk: (a, b) => (dmath.hypot(a - 0.56, b - 0.46) < 0.31 ? 0.88 : 0.12),
};

export function sampleRows(world: World, seed: number, n: number): Row[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => {
    const a = rng();
    const b = rng();
    return { x: [a, b], y: rng() < WORLDS[world](a, b) ? 1 : 0 };
  });
}

/** Logistic regression on two features, to compare a straight boundary with a staircase. */
export function logisticRule(rows: Row[]): (x: number[]) => number {
  let w = [0, 0, 0];
  for (let iteration = 0; iteration < 30; iteration++) {
    const g = [0, 0, 0];
    const h = [0, 1, 2].map((i) => [0, 1, 2].map((j) => (i === j ? 0.05 : 0)));
    for (const r of rows) {
      const z = [1, r.x[0], r.x[1]];
      const p = sigmoid(w[0] + w[1] * z[1] + w[2] * z[2]);
      for (let i = 0; i < 3; i++) {
        g[i] += (r.y - p) * z[i];
        for (let j = 0; j < 3; j++) h[i][j] += p * (1 - p) * z[i] * z[j];
      }
    }
    // The small ridge term keeps a separable sample from running off to infinity.
    const step = solveLinear(h, g.map((v, i) => v - 0.05 * w[i]));
    w = w.map((v, i) => v + step[i]);
  }
  return (x) => sigmoid(w[0] + w[1] * x[0] + w[2] * x[1]);
}

export type Forest = { trees: Tree[]; drawn: number[][] };

/** Deep trees on bootstrap samples; `drawn[b][i]` is how often row i entered tree b. */
export function growForest(rows: Row[], count: number, options: { tries: number; minLeaf: number; seed: number }): Forest {
  const rng = createRng(options.seed);
  const trees: Tree[] = [];
  const drawn: number[][] = [];
  for (let b = 0; b < count; b++) {
    const times = Array<number>(rows.length).fill(0);
    const sample = rows.map(() => {
      const i = Math.floor(rng() * rows.length);
      times[i]++;
      return rows[i];
    });
    trees.push(grow(sample, { maxDepth: 30, minLeaf: options.minLeaf, tries: options.tries, rng }));
    drawn.push(times);
  }
  return { trees, drawn };
}

export const forestProbability = (forest: Forest, size: number, x: number[]): number => {
  let sum = 0;
  for (let b = 0; b < size; b++) sum += probabilityOf(forest.trees[b], x);
  return sum / size;
};

/** The prediction of row i by the trees that never saw it, if any. */
export function outOfBag(forest: Forest, rows: Row[], size: number, i: number): { trees: number; p: number } {
  let count = 0;
  let sum = 0;
  for (let b = 0; b < size; b++) {
    if (forest.drawn[b][i] > 0) continue;
    count++;
    sum += probabilityOf(forest.trees[b], rows[i].x);
  }
  return { trees: count, p: count ? sum / count : Number.NaN };
}

/** Error rates after 1, 2, … trees: on new data, out of bag, and on the training rows. */
export function errorsByForestSize(forest: Forest, rows: Row[], test: Row[]): { test: number; oob: number; training: number }[] {
  const testSum = test.map(() => 0);
  const trainSum = rows.map(() => 0);
  const oobSum = rows.map(() => 0);
  const oobCount = rows.map(() => 0);
  const wrong = (p: number, y: number) => ((p > 0.5 ? 1 : 0) !== y ? 1 : 0);
  return forest.trees.map((tree, b) => {
    let testErrors = 0;
    test.forEach((r, i) => {
      testSum[i] += probabilityOf(tree, r.x);
      testErrors += wrong(testSum[i] / (b + 1), r.y);
    });
    let trainErrors = 0;
    let oobErrors = 0;
    let judged = 0;
    rows.forEach((r, i) => {
      const p = probabilityOf(tree, r.x);
      trainSum[i] += p;
      trainErrors += wrong(trainSum[i] / (b + 1), r.y);
      if (forest.drawn[b][i] === 0) {
        oobSum[i] += p;
        oobCount[i]++;
      }
      if (oobCount[i] > 0) {
        judged++;
        oobErrors += wrong(oobSum[i] / oobCount[i], r.y);
      }
    });
    return { test: testErrors / test.length, oob: judged ? oobErrors / judged : Number.NaN, training: trainErrors / rows.length };
  });
}

/** Average correlation between the predictions of two trees on the same new observations. */
export function treeCorrelation(forest: Forest, test: Row[], count = 30): number {
  const columns = forest.trees.slice(0, count).map((tree) => {
    const values = test.map((r) => probabilityOf(tree, r.x));
    const mean = values.reduce((s, v) => s + v, 0) / values.length;
    const centred = values.map((v) => v - mean);
    const norm = Math.sqrt(centred.reduce((s, v) => s + v * v, 0)) || 1;
    return centred.map((v) => v / norm);
  });
  let sum = 0;
  let pairs = 0;
  for (let a = 0; a < columns.length; a++) {
    for (let b = a + 1; b < columns.length; b++) {
      sum += columns[a].reduce((s, v, i) => s + v * columns[b][i], 0);
      pairs++;
    }
  }
  return sum / pairs;
}

/** Adds two columns of pure chance: a continuous one and a yes/no one. */
export function withNoiseColumns(rows: Row[], seed: number): Row[] {
  const rng = createRng(seed);
  return rows.map((r) => ({ x: [...r.x, rng(), rng() < 0.5 ? 0 : 1], y: r.y }));
}

/** Impurity importance on the training sample, and permutation importance on new data. */
export function importance(forest: Forest, test: Row[], repeats = 3): { impurity: number[]; permutation: number[] } {
  const features = test[0].x.map((_, j) => j);
  const decrease = features.map(() => 0);
  for (const tree of forest.trees) {
    for (const node of splitOrder(tree)) decrease[node.split!.feature] += (node.n / tree.n) * node.split!.gain;
  }
  const total = decrease.reduce((s, v) => s + v, 0) || 1;
  const size = forest.trees.length;
  const base = errorRate(test, (x) => forestProbability(forest, size, x));
  const rng = createRng(31);
  const permutation = features.map((j) => {
    let rise = 0;
    for (let r = 0; r < repeats; r++) {
      const column = test.map((row) => row.x[j]);
      for (let i = column.length - 1; i > 0; i--) {
        const k = Math.floor(rng() * (i + 1));
        [column[i], column[k]] = [column[k], column[i]];
      }
      const shuffled = test.map((row, i) => ({ y: row.y, x: row.x.map((v, f) => (f === j ? column[i] : v)) }));
      rise += errorRate(shuffled, (x) => forestProbability(forest, size, x)) - base;
    }
    return rise / repeats;
  });
  return { impurity: decrease.map((v) => v / total), permutation };
}

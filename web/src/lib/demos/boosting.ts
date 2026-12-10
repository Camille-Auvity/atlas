import { createRng, gaussian } from "../rng";
import type { Row } from "./cart";
import { dmath } from "../dmath";

// Boosting: small trees added one after another, each correcting the ones
// before it. Gradient boosting (Friedman, 2001) fits every tree to what is
// still missing; XGBoost (Chen and Guestrin, 2016) shrinks its leaves by
// lambda and refuses cuts that gain less than gamma; AdaBoost (Freund and
// Schapire, 1997) re-weights the points the previous stumps got wrong.

// Regression on one variable

export type Pair = { x: number; y: number };

/** The relation behind the simulated points: a wave, then a jump. */
export const truth = (x: number): number => dmath.sin(2 * Math.PI * x) + (x > 0.65 ? 0.8 : 0);
export const NOISE = 0.3;

export function curvePoints(seed: number, n: number): Pair[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => {
    const x = rng();
    return { x, y: truth(x) + NOISE * gaussian(rng) };
  });
}

export type Node = { value: number; n: number; split: { threshold: number; gain: number; left: Node; right: Node } | null };
export type Growth = { depth: number; lambda: number; gamma: number };

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const score = (total: number, n: number, lambda: number) => (total * total) / (n + lambda);

/** XGBoost's gain of a cut under squared loss, before gamma is taken off: the residuals on each side. */
export const splitGain = (left: number[], right: number[], lambda: number): number =>
  0.5 * (score(sum(left), left.length, lambda) + score(sum(right), right.length, lambda) - score(sum(left) + sum(right), left.length + right.length, lambda));

function node(points: { x: number; r: number }[], growth: Growth, depth: number): Node {
  const total = sum(points.map((p) => p.r));
  const n = points.length;
  const leaf: Node = { value: total / (n + growth.lambda), n, split: null };
  if (depth >= growth.depth) return leaf;
  let best: { at: number; gain: number } | null = null;
  let left = 0;
  for (let i = 1; i < n; i++) {
    left += points[i - 1].r;
    if (points[i - 1].x === points[i].x) continue;
    const gain = 0.5 * (score(left, i, growth.lambda) + score(total - left, n - i, growth.lambda) - score(total, n, growth.lambda));
    if (!best || gain > best.gain + 1e-12) best = { at: i, gain };
  }
  if (!best || best.gain <= 1e-12) return leaf;
  const low = node(points.slice(0, best.at), growth, depth + 1);
  const high = node(points.slice(best.at), growth, depth + 1);
  // As XGBoost does: grow first, then take back, from the bottom, the cuts that do not pay for gamma.
  if (!low.split && !high.split && best.gain <= growth.gamma) return leaf;
  return { ...leaf, split: { threshold: (points[best.at - 1].x + points[best.at].x) / 2, gain: best.gain, left: low, right: high } };
}

export const fitTree = (xs: number[], residuals: number[], growth: Growth): Node =>
  node(xs.map((x, i) => ({ x, r: residuals[i] })).sort((a, b) => a.x - b.x), growth, 0);

export function treeValue(tree: Node, x: number): number {
  let at = tree;
  while (at.split) at = x <= at.split.threshold ? at.split.left : at.split.right;
  return at.value;
}

export const leavesOf = (tree: Node): number => (tree.split ? leavesOf(tree.split.left) + leavesOf(tree.split.right) : 1);

export type BoostOptions = Growth & { trees: number; eta: number };
export type Boosted = { base: number; eta: number; trees: Node[] };

/** Starts from the mean, then adds trees fitted to the residuals, each shrunk by eta. */
export function boost(train: Pair[], options: BoostOptions): Boosted {
  const base = sum(train.map((p) => p.y)) / train.length;
  const fitted = train.map(() => base);
  const xs = train.map((p) => p.x);
  const trees: Node[] = [];
  for (let t = 0; t < options.trees; t++) {
    const tree = fitTree(xs, train.map((p, i) => p.y - fitted[i]), options);
    trees.push(tree);
    xs.forEach((x, i) => { fitted[i] += options.eta * treeValue(tree, x); });
  }
  return { base, eta: options.eta, trees };
}

/** The prediction made by the first `count` trees. */
export function predictAt(model: Boosted, x: number, count = model.trees.length): number {
  let value = model.base;
  for (let t = 0; t < count; t++) value += model.eta * treeValue(model.trees[t], x);
  return value;
}

/** Mean squared errors after 0, 1, 2, … trees. */
export function errorsByRound(model: Boosted, train: Pair[], test: Pair[]): { train: number; test: number }[] {
  const sets = [train, test].map((points) => ({ points, fitted: points.map(() => model.base) }));
  const mse = (set: (typeof sets)[number]) => sum(set.points.map((p, i) => dmath.pow(p.y - set.fitted[i], 2))) / set.points.length;
  const out = [{ train: mse(sets[0]), test: mse(sets[1]) }];
  for (const tree of model.trees) {
    for (const set of sets) set.points.forEach((p, i) => { set.fitted[i] += model.eta * treeValue(tree, p.x); });
    out.push({ train: mse(sets[0]), test: mse(sets[1]) });
  }
  return out;
}

// Classification of points in the unit square

export const DISK = { x: 0.5, y: 0.5, radius: 0.32 };

/** Points inside a disk are of class 1; a share `flip` of the labels is then written wrong. */
export function diskPoints(seed: number, n: number, flip: number): Row[] {
  const where = createRng(seed);
  const wrong = createRng(seed + 500);
  return Array.from({ length: n }, () => {
    const x = [where(), where()];
    const inside = dmath.hypot(x[0] - DISK.x, x[1] - DISK.y) < DISK.radius;
    return { x, y: (inside !== wrong() < flip ? 1 : 0) as 0 | 1 };
  });
}

/** One cut on one feature: it says `sign` above the threshold and the opposite below. */
export type Stump = { feature: number; threshold: number; sign: 1 | -1; error: number; alpha: number };
export type Ada = { stumps: Stump[]; /** weights[t]: the weights after t rounds. */ weights: number[][] };

export const stumpSays = (stump: Stump, x: number[]): 1 | -1 => (x[stump.feature] > stump.threshold ? stump.sign : (-stump.sign as 1 | -1));

export function adaBoost(rows: Row[], rounds: number): Ada {
  const n = rows.length;
  const signs = rows.map((r) => (r.y === 1 ? 1 : -1));
  const orders = [0, 1].map((f) => rows.map((_, i) => i).sort((i, j) => rows[i].x[f] - rows[j].x[f]));
  const model: Ada = { stumps: [], weights: [rows.map(() => 1 / n)] };
  for (let t = 0; t < rounds; t++) {
    const w = model.weights[t];
    const negatives = sum(w.filter((_, i) => signs[i] < 0));
    let best: Omit<Stump, "alpha"> | null = null;
    orders.forEach((order, feature) => {
      // The weighted error of "+1 above the threshold", as the threshold moves up one point at a time.
      let error = negatives;
      for (let k = 1; k < n; k++) {
        const i = order[k - 1];
        error += signs[i] > 0 ? w[i] : -w[i];
        const low = rows[i].x[feature];
        const high = rows[order[k]].x[feature];
        if (low === high) continue;
        const sign: 1 | -1 = error <= 0.5 ? 1 : -1;
        const smaller = Math.min(error, 1 - error);
        if (!best || smaller < best.error - 1e-12) best = { feature, threshold: (low + high) / 2, sign, error: smaller };
      }
    });
    const found = best as Omit<Stump, "alpha"> | null;
    if (!found || found.error >= 0.5 - 1e-12) break;
    const error = Math.max(found.error, 1e-10);
    const stump: Stump = { ...found, error, alpha: 0.5 * dmath.log((1 - error) / error) };
    model.stumps.push(stump);
    const raised = w.map((v, i) => v * dmath.exp(-stump.alpha * signs[i] * stumpSays(stump, rows[i].x)));
    const total = sum(raised);
    model.weights.push(raised.map((v) => v / total));
  }
  return model;
}

/** The weighted vote of the first `count` stumps: positive means class 1. */
export function vote(model: Ada, x: number[], count = model.stumps.length): number {
  let total = 0;
  for (let t = 0; t < Math.min(count, model.stumps.length); t++) total += model.stumps[t].alpha * stumpSays(model.stumps[t], x);
  return total;
}

/** Misclassification rates after 0, 1, 2, … stumps. */
export function adaErrors(model: Ada, train: Row[], test: Row[]): { train: number; test: number }[] {
  const sets = [train, test].map((rows) => ({ rows, votes: rows.map(() => 0) }));
  const rate = (set: (typeof sets)[number]) => set.rows.filter((r, i) => (set.votes[i] > 0 ? 1 : 0) !== r.y).length / set.rows.length;
  const out = [{ train: rate(sets[0]), test: rate(sets[1]) }];
  for (const stump of model.stumps) {
    for (const set of sets) set.rows.forEach((r, i) => { set.votes[i] += stump.alpha * stumpSays(stump, r.x); });
    out.push({ train: rate(sets[0]), test: rate(sets[1]) });
  }
  return out;
}

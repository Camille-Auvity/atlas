import { createRng, gaussian } from "../rng";
import { fitTree, treeValue, truth, NOISE, type Boosted, type Node, type Pair } from "./boosting";

// Gradient boosting (Friedman, 2001): a model F built by adding small trees,
// each one fitted to the negative gradient of the loss at the current F. For
// the squared loss that gradient is the residual; for other losses it is not,
// and that is the whole point: change the loss, change what each tree learns.

export type Loss = "squared" | "absolute" | "huber";
export const LOSSES: Loss[] = ["squared", "absolute", "huber"];
/** The width, in units of y, inside which the Huber loss is a square. */
export const HUBER = 0.5;

const clip = (v: number, bound: number) => Math.max(-bound, Math.min(bound, v));
/** The loss of a point whose residual is r = y − F. */
export const lossOf = (loss: Loss, r: number): number =>
  loss === "squared" ? 0.5 * r * r : loss === "absolute" ? Math.abs(r) : Math.abs(r) <= HUBER ? 0.5 * r * r : HUBER * (Math.abs(r) - 0.5 * HUBER);
/** The negative gradient of the loss with respect to F, at a residual r: what the next tree is fitted to. */
export const gradientOf = (loss: Loss, r: number): number =>
  loss === "squared" ? r : loss === "absolute" ? (r > 0 ? 1 : r < 0 ? -1 : 0) : clip(r, HUBER);

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
export const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length === 0 ? 0 : sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

/** The best constant for a set of residuals under a loss: a mean, a median, or a median plus a clipped mean. */
export function leafOf(loss: Loss, residuals: number[]): number {
  if (residuals.length === 0) return 0;
  if (loss === "squared") return sum(residuals) / residuals.length;
  const m = median(residuals);
  return loss === "absolute" ? m : m + sum(residuals.map((r) => clip(r - m, HUBER))) / residuals.length;
}

/** The same cuts, with the value of every leaf set again from the points that fall in it. */
function refit(tree: Node, points: { x: number; r: number }[], loss: Loss): Node {
  if (!tree.split) return { ...tree, value: leafOf(loss, points.map((p) => p.r)), n: points.length };
  const { threshold, left, right } = tree.split;
  return { ...tree, split: { ...tree.split, left: refit(left, points.filter((p) => p.x <= threshold), loss), right: refit(right, points.filter((p) => p.x > threshold), loss) } };
}

export type GradientOptions = { loss: Loss; depth: number; eta: number; trees: number; /** The share of the points each tree is fitted on. */ subsample: number; seed?: number };

/** Starts from the best constant, then adds trees fitted to the negative gradient, their leaves set by the loss, each shrunk by eta. */
export function gradientBoost(train: Pair[], options: GradientOptions): Boosted {
  const base = leafOf(options.loss, train.map((p) => p.y));
  const fitted = train.map(() => base);
  const draw = createRng(options.seed ?? 11);
  const size = Math.max(2, Math.round(options.subsample * train.length));
  const trees: Node[] = [];
  for (let t = 0; t < options.trees; t++) {
    const chosen = options.subsample >= 1 ? train.map((_, i) => i) : sample(train.length, size, draw);
    const residuals = chosen.map((i) => train[i].y - fitted[i]);
    const structure = fitTree(chosen.map((i) => train[i].x), residuals.map((r) => gradientOf(options.loss, r)), { depth: options.depth, lambda: 0, gamma: 0 });
    const tree = refit(structure, chosen.map((i, k) => ({ x: train[i].x, r: residuals[k] })), options.loss);
    trees.push(tree);
    train.forEach((p, i) => { fitted[i] += options.eta * treeValue(tree, p.x); });
  }
  return { base, eta: options.eta, trees };
}

/** `size` distinct indices out of `n`, by a partial shuffle. */
function sample(n: number, size: number, rng: () => number): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = 0; i < size; i++) {
    const j = i + Math.floor(rng() * (n - i));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.slice(0, size);
}

// The simulated points: the wave and the jump of the boosting fiche, with a share of wild values

export const OUTLIER = 3;
/** n points of the wave; a share `wild` of them are pushed by 3, mostly upwards. */
export function wildPoints(seed: number, n: number, wild: number): Pair[] {
  const rng = createRng(seed);
  const pick = createRng(seed + 700);
  return Array.from({ length: n }, () => {
    const x = rng();
    const shift = pick() < wild ? (pick() < 0.75 ? OUTLIER : -OUTLIER) : 0;
    return { x, y: truth(x) + NOISE * gaussian(rng) + shift };
  });
}

/** The grid on which a model is compared with the true relation. */
export const GRID: Pair[] = Array.from({ length: 201 }, (_, i) => ({ x: i / 200, y: truth(i / 200) }));

/**
 * The number of trees kept when training stops once the validation error has
 * not improved for `patience` rounds (0 means it never stops early). As in
 * most libraries, the trees added while waiting are kept too.
 */
export function stopRound(valid: number[], patience: number): number {
  const last = valid.length - 1;
  if (patience <= 0) return last;
  let best = 0;
  for (let t = 1; t <= last; t++) {
    if (valid[t] < valid[best] - 1e-12) best = t;
    else if (t - best >= patience) return t;
  }
  return last;
}

/** The round with the lowest error (the first one if several tie). */
export const bestRound = (errors: number[]): number => errors.reduce((at, v, i) => (v < errors[at] - 1e-12 ? i : at), 0);

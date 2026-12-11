import { dmath } from "../dmath";
import { createRng, gaussian } from "../rng";
import type { Rng, Row } from "./cart";

// Isolation forest (Liu, Ting and Zhou, 2008): an anomaly is a point that a few random cuts are enough to isolate. Each
// tree is grown on a small subsample: at every node a feature is drawn, then a threshold uniformly between the smallest
// and the largest value of that feature in the node, until every point is alone (or the tree is as deep as a balanced
// tree of that many points would be). The shorter the path to a point, averaged over the trees, the more anomalous it is.

export type ITree = { size: number; split: null | { feature: number; threshold: number; left: ITree; right: ITree } };
/** `samples[b]` is the rows tree b was grown on. */
export type IForest = { trees: ITree[]; subsample: number; samples: number[][] };

const EULER = 0.5772156649;

/** The average path length of an unsuccessful search in a binary search tree of n points: what a tree of n points would need to isolate one. */
export function averagePath(n: number): number {
  if (n <= 1) return 0;
  if (n === 2) return 1;
  return 2 * (dmath.log(n - 1) + EULER) - (2 * (n - 1)) / n;
}

/** A tree whose cuts are drawn at random, down to single points or to `limit` cuts. */
export function growIsolationTree(points: number[][], limit: number, rng: Rng, depth = 0): ITree {
  const node: ITree = { size: points.length, split: null };
  if (depth >= limit || points.length <= 1) return node;
  const features = points[0].map((_, j) => j).filter((j) => points.some((p) => p[j] !== points[0][j]));
  if (features.length === 0) return node;
  const feature = features[Math.floor(rng() * features.length)];
  let low = Infinity;
  let high = -Infinity;
  for (const p of points) {
    low = Math.min(low, p[feature]);
    high = Math.max(high, p[feature]);
  }
  const threshold = low + rng() * (high - low);
  node.split = {
    feature, threshold,
    left: growIsolationTree(points.filter((p) => p[feature] <= threshold), limit, rng, depth + 1),
    right: growIsolationTree(points.filter((p) => p[feature] > threshold), limit, rng, depth + 1),
  };
  return node;
}

/** The deepest a tree of `subsample` points is grown: the depth of a balanced tree of them. */
export const depthLimit = (subsample: number): number => Math.ceil(dmath.log2(Math.max(2, subsample)));

/** `count` trees, each on a subsample of `subsample` points drawn without replacement. */
export function isolationForest(points: number[][], options: { trees: number; subsample: number; seed: number }): IForest {
  const rng = createRng(options.seed);
  const subsample = Math.min(options.subsample, points.length);
  const trees: ITree[] = [];
  const samples: number[][] = [];
  for (let b = 0; b < options.trees; b++) {
    const order = points.map((_, i) => i);
    for (let i = 0; i < subsample; i++) {
      const k = i + Math.floor(rng() * (order.length - i));
      [order[i], order[k]] = [order[k], order[i]];
    }
    const chosen = order.slice(0, subsample);
    trees.push(growIsolationTree(chosen.map((i) => points[i]), depthLimit(subsample), rng));
    samples.push(chosen);
  }
  return { trees, subsample, samples };
}

/** How many cuts it takes to reach the point, and how many points share its leaf. */
export function cutsToIsolate(tree: ITree, x: number[]): { cuts: number; leaf: number } {
  let node = tree;
  let cuts = 0;
  while (node.split) {
    node = x[node.split.feature] <= node.split.threshold ? node.split.left : node.split.right;
    cuts++;
  }
  return { cuts, leaf: node.size };
}

/** The path length h(x): the cuts it took, plus what a tree could still need to separate the points left in its leaf. */
export function pathLength(tree: ITree, x: number[]): number {
  const { cuts, leaf } = cutsToIsolate(tree, x);
  return cuts + averagePath(leaf);
}

/** The score 2^(−E[h] / c(ψ)): about 1 for a point isolated at once, 0.5 for a point as hard to isolate as the average, less for the deep ones. */
export const scoreOfPath = (meanPath: number, subsample: number): number => dmath.pow(2, -meanPath / averagePath(subsample));

/** The mean path of each point over the first `upTo` trees. */
export function meanPaths(forest: IForest, points: number[][], upTo = forest.trees.length): number[] {
  return points.map((p) => forest.trees.slice(0, upTo).reduce((s, t) => s + pathLength(t, p), 0) / upTo);
}

export const scoresOf = (forest: IForest, points: number[][], upTo = forest.trees.length): number[] =>
  meanPaths(forest, points, upTo).map((h) => scoreOfPath(h, forest.subsample));

/** The probability that a random anomaly scores higher than a random ordinary point (ties count half). */
export function auc(scores: number[], anomalies: boolean[]): number {
  const order = scores.map((_, i) => i).sort((a, b) => scores[a] - scores[b]);
  let rankSum = 0;
  let at = 0;
  while (at < order.length) {
    let end = at;
    while (end + 1 < order.length && scores[order[end + 1]] === scores[order[at]]) end++;
    const rank = (at + end) / 2 + 1;
    for (let k = at; k <= end; k++) if (anomalies[order[k]]) rankSum += rank;
    at = end + 1;
  }
  const positives = anomalies.filter(Boolean).length;
  const negatives = anomalies.length - positives;
  return (rankSum - (positives * (positives + 1)) / 2) / (positives * negatives);
}

/** The AUC after 1, 2, … trees. */
export function aucByTrees(forest: IForest, points: number[][], anomalies: boolean[]): number[] {
  const sums = points.map(() => 0);
  return forest.trees.map((tree, b) => {
    points.forEach((p, i) => { sums[i] += pathLength(tree, p); });
    return auc(sums.map((s) => scoreOfPath(s / (b + 1), forest.subsample)), anomalies);
  });
}

/** The points with the highest `share` of the scores. */
export function flagTop(scores: number[], share: number): boolean[] {
  const count = Math.round(share * scores.length);
  const order = scores.map((_, i) => i).sort((a, b) => scores[b] - scores[a] || a - b);
  const flags = scores.map(() => false);
  for (const i of order.slice(0, count)) flags[i] = true;
  return flags;
}

/** What an alert catches: the share of the alerts that are anomalies, and the share of the anomalies that are alerts. */
export function alertQuality(flags: boolean[], anomalies: boolean[]): { precision: number; recall: number; alerts: number } {
  const alerts = flags.filter(Boolean).length;
  const caught = flags.filter((f, i) => f && anomalies[i]).length;
  return { precision: alerts === 0 ? 1 : caught / alerts, recall: caught / Math.max(1, anomalies.filter(Boolean).length), alerts };
}

/** How many of the planted anomalies are among as many of the highest scores. */
export function hitsAtK(scores: number[], anomalies: boolean[]): number {
  const k = anomalies.filter(Boolean).length;
  return flagTop(scores, k / scores.length).filter((f, i) => f && anomalies[i]).length;
}

// ——— The cuts of a tree, to draw ———

export type Segment = { feature: 0 | 1; at: number; from: number; to: number; depth: number };
export type Box = { x: [number, number]; y: [number, number] };
export const UNIT: Box = { x: [0, 1], y: [0, 1] };

/** The cuts of the first two features, as segments across the box they split. */
export function segments(tree: ITree, box: Box = UNIT, depth = 0): Segment[] {
  if (!tree.split || tree.split.feature > 1) return tree.split ? [...segments(tree.split.left, box, depth + 1), ...segments(tree.split.right, box, depth + 1)] : [];
  const { feature, threshold, left, right } = tree.split;
  const [lo, hi] = feature === 0 ? box.x : box.y;
  const cut = Math.min(hi, Math.max(lo, threshold));
  const lowBox: Box = feature === 0 ? { x: [lo, cut], y: box.y } : { x: box.x, y: [lo, cut] };
  const highBox: Box = feature === 0 ? { x: [cut, hi], y: box.y } : { x: box.x, y: [cut, hi] };
  const [from, to] = feature === 0 ? box.y : box.x;
  return [{ feature: feature as 0 | 1, at: cut, from, to, depth }, ...segments(left, lowBox, depth + 1), ...segments(right, highBox, depth + 1)];
}

/** The box of the leaf a point falls into (cuts of the first two features only). */
export function leafBox(tree: ITree, x: number[], box: Box = UNIT): Box {
  let node = tree;
  let current = box;
  while (node.split) {
    const { feature, threshold } = node.split;
    const goesLeft = x[feature] <= threshold;
    if (feature < 2) {
      const cut = Math.min(feature === 0 ? current.x[1] : current.y[1], Math.max(feature === 0 ? current.x[0] : current.y[0], threshold));
      current = feature === 0
        ? { x: goesLeft ? [current.x[0], cut] : [cut, current.x[1]], y: current.y }
        : { x: current.x, y: goesLeft ? [current.y[0], cut] : [cut, current.y[1]] };
    }
    node = goesLeft ? node.split.left : node.split.right;
  }
  return current;
}

// ——— Three worlds of unlabelled points in the unit square, with the anomalies the simulation planted ———

export type World = "round" | "group" | "band";
export const WORLDS: World[] = ["round", "group", "band"];
/** The planted anomalies of each world: scattered, a tight group of them, or off a thin diagonal band. */
export const ISOLATION = { seed: 11, ordinary: 285, anomalies: { round: 15, group: 40, band: 15 } as Record<World, number> };

const clamp = (v: number) => Math.min(0.99, Math.max(0.01, v));

/** `y` is 1 for the planted anomalies; a real analyst would not have that column. */
export function sampleWorld(world: World, seed: number = ISOLATION.seed, ordinary = ISOLATION.ordinary, anomalies = ISOLATION.anomalies[world]): Row[] {
  const rng = createRng(seed);
  const rows: Row[] = [];
  const cloud = (): number[] => {
    if (world === "band") {
      const along = 0.15 + 0.7 * rng();
      return [clamp(along + 0.035 * gaussian(rng)), clamp(along + 0.035 * gaussian(rng))];
    }
    return [clamp(0.5 + 0.09 * gaussian(rng)), clamp(0.5 + 0.09 * gaussian(rng))];
  };
  for (let i = 0; i < ordinary; i++) rows.push({ x: cloud(), y: 0 });
  for (let i = 0; i < anomalies; i++) {
    if (world === "group") rows.push({ x: [clamp(0.84 + 0.02 * gaussian(rng)), clamp(0.84 + 0.02 * gaussian(rng))], y: 1 });
    else if (world === "band") {
      // Far from the diagonal, yet within the range of each column.
      const side = i % 2 === 0 ? 1 : -1;
      const along = 0.25 + 0.5 * rng();
      rows.push({ x: [clamp(along + side * 0.28), clamp(along - side * 0.28)], y: 1 });
    } else {
      let p: number[];
      do p = [0.03 + 0.94 * rng(), 0.03 + 0.94 * rng()];
      while (dmath.hypot(p[0] - 0.5, p[1] - 0.5) < 0.3);
      rows.push({ x: p, y: 1 });
    }
  }
  // The rows come in a fixed shuffled order, so that the anomalies are not the last ones.
  for (let i = rows.length - 1; i > 0; i--) {
    const k = Math.floor(rng() * (i + 1));
    [rows[i], rows[k]] = [rows[k], rows[i]];
  }
  return rows;
}

// Decision-tree demo for the Session 4 fiche (CART-style classification
// tree, Gini impurity). Every number here is computed live in TypeScript
// from the generated points — never a precomputed or hardcoded illustration
// (project rule: never fake a computation).

import { createRng } from "../rng";

export type Point = { x: number; y: number; label: 0 | 1 };

export type TreeNode =
  | { kind: "leaf"; prediction: 0 | 1 }
  | { kind: "split"; feature: "x" | "y"; threshold: number; left: TreeNode; right: TreeNode };

/**
 * Generate a synthetic 2D classification dataset: `n` points drawn
 * uniformly in `[0, 10] x [0, 10]`, labelled deterministically by which
 * side of the vertical line `x = 5` they fall on (`label = 0` if `x < 5`,
 * `label = 1` otherwise) — no noise on the label, so the dataset is
 * perfectly separable by a single threshold on `x`. Deterministic for a
 * given `seed`.
 */
export function generateTreeDataset(seed: number, n: number): Point[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => {
    const x = rng() * 10;
    const y = rng() * 10;
    const label: 0 | 1 = x < 5 ? 0 : 1;
    return { x, y, label };
  });
}

/** Gini impurity of a set of binary labels: `1 - sum(p_k^2)` over the classes present. */
export function giniImpurity(labels: Array<0 | 1>): number {
  const n = labels.length;
  if (n === 0) return 0;
  let count1 = 0;
  for (const label of labels) if (label === 1) count1++;
  const p1 = count1 / n;
  const p0 = 1 - p1;
  return 1 - (p0 * p0 + p1 * p1);
}

/** The majority label of a set, breaking ties toward 0. */
function majorityLabel(labels: Array<0 | 1>): 0 | 1 {
  if (labels.length === 0) return 0;
  let count1 = 0;
  for (const label of labels) if (label === 1) count1++;
  return count1 * 2 > labels.length ? 1 : 0;
}

/**
 * Search, over both features and every candidate threshold (the midpoints
 * between consecutive distinct sorted values), for the split that most
 * reduces the Gini impurity, weighted by the size of each side. Returns
 * `null` if `points` is empty, already pure (impurity 0), or no candidate
 * threshold yields a strictly positive gain.
 */
export function bestSplit(points: Point[]): { feature: "x" | "y"; threshold: number; gain: number } | null {
  if (points.length === 0) return null;

  const parentGini = giniImpurity(points.map((p) => p.label));
  if (parentGini === 0) return null;

  let best: { feature: "x" | "y"; threshold: number; gain: number } | null = null;

  for (const feature of ["x", "y"] as const) {
    const sortedValues = [...new Set(points.map((p) => p[feature]))].sort((a, b) => a - b);
    for (let i = 0; i < sortedValues.length - 1; i++) {
      const threshold = (sortedValues[i] + sortedValues[i + 1]) / 2;
      const left = points.filter((p) => p[feature] <= threshold);
      const right = points.filter((p) => p[feature] > threshold);
      if (left.length === 0 || right.length === 0) continue;

      const weightedGini =
        (left.length / points.length) * giniImpurity(left.map((p) => p.label)) +
        (right.length / points.length) * giniImpurity(right.map((p) => p.label));
      const gain = parentGini - weightedGini;

      if (best === null || gain > best.gain) {
        best = { feature, threshold, gain };
      }
    }
  }

  if (best === null || best.gain <= 0) return null;
  return best;
}

/**
 * Recursively build a classification tree by greedy Gini-impurity
 * splitting (CART). Stops when `maxDepth` reaches 0, the points are pure,
 * or `bestSplit` finds no useful split — in every stopping case the node is
 * a leaf predicting the majority label of its points.
 */
export function buildTree(points: Point[], maxDepth: number): TreeNode {
  const labels = points.map((p) => p.label);

  if (maxDepth === 0 || giniImpurity(labels) === 0) {
    return { kind: "leaf", prediction: majorityLabel(labels) };
  }

  const split = bestSplit(points);
  if (split === null) {
    return { kind: "leaf", prediction: majorityLabel(labels) };
  }

  const left = points.filter((p) => p[split.feature] <= split.threshold);
  const right = points.filter((p) => p[split.feature] > split.threshold);

  return {
    kind: "split",
    feature: split.feature,
    threshold: split.threshold,
    left: buildTree(left, maxDepth - 1),
    right: buildTree(right, maxDepth - 1),
  };
}

/** Walk the tree from the root, following the `feature <= threshold` test at each split, down to a leaf's prediction. */
export function predict(tree: TreeNode, point: { x: number; y: number }): 0 | 1 {
  if (tree.kind === "leaf") return tree.prediction;
  const value = point[tree.feature];
  return value <= tree.threshold ? predict(tree.left, point) : predict(tree.right, point);
}

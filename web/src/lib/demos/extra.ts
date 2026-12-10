import { createRng } from "../rng";
import { gini, type Forest, type Rng, type Row, type Tree } from "./cart";

// Extremely randomized trees: a tree like the others, but each cut is drawn at random instead of searched for. At
// every node, `tries` features are drawn; on each, a threshold is drawn uniformly between the smallest and the largest
// value of that feature in the node; of these random cuts, the one with the lowest impurity is kept.

export type ExtraGrowth = { maxDepth: number; minLeaf: number; tries: number; rng: Rng };

const countOnes = (rows: Row[]) => rows.reduce((s, r) => s + r.y, 0);

/** A tree whose cuts are drawn at random. A feature that is constant in a node cannot be cut, and a cut that leaves a leaf too small is not kept. */
export function growExtra(rows: Row[], options: ExtraGrowth, depth = 0): Tree {
  const node: Tree = { n: rows.length, ones: countOnes(rows), split: null };
  if (depth >= options.maxDepth || node.ones === 0 || node.ones === node.n || rows.length < 2 * options.minLeaf) return node;

  const features = rows[0].x.map((_, j) => j).filter((j) => rows.some((r) => r.x[j] !== rows[0].x[j]));
  for (let i = features.length - 1; i > 0; i--) {
    const k = Math.floor(options.rng() * (i + 1));
    [features[i], features[k]] = [features[k], features[i]];
  }
  let best: { feature: number; threshold: number; score: number } | null = null;
  let drawn = 0;
  // Past the drawn features, keep drawing only if none of them gave a cut that leaves leaves big enough.
  for (const feature of features) {
    if (drawn >= options.tries && best) break;
    drawn++;
    let low = Infinity;
    let high = -Infinity;
    for (const r of rows) {
      low = Math.min(low, r.x[feature]);
      high = Math.max(high, r.x[feature]);
    }
    const threshold = low + options.rng() * (high - low);
    let left = 0;
    let leftOnes = 0;
    for (const r of rows) if (r.x[feature] <= threshold) { left++; leftOnes += r.y; }
    const right = rows.length - left;
    if (left < options.minLeaf || right < options.minLeaf) continue;
    const score = (left * gini(leftOnes, left) + right * gini(node.ones - leftOnes, right)) / rows.length;
    if (!best || score < best.score) best = { feature, threshold, score };
  }
  if (!best) return node;

  const { feature, threshold } = best;
  node.split = {
    feature, threshold, gain: gini(node.ones, node.n) - best.score,
    left: growExtra(rows.filter((r) => r.x[feature] <= threshold), options, depth + 1),
    right: growExtra(rows.filter((r) => r.x[feature] > threshold), options, depth + 1),
  };
  return node;
}

/** Trees on the whole sample (or on bootstrap draws of it); `drawn[b][i]` is how often row i entered tree b. */
export function growExtraForest(rows: Row[], count: number, options: { tries: number; minLeaf: number; seed: number; bootstrap?: boolean }): Forest {
  const rng = createRng(options.seed);
  const trees: Tree[] = [];
  const drawn: number[][] = [];
  for (let b = 0; b < count; b++) {
    const times = Array<number>(rows.length).fill(options.bootstrap ? 0 : 1);
    let sample = rows;
    if (options.bootstrap) {
      sample = rows.map(() => {
        const i = Math.floor(rng() * rows.length);
        times[i]++;
        return rows[i];
      });
    }
    trees.push(growExtra(sample, { maxDepth: 30, minLeaf: options.minLeaf, tries: options.tries, rng }));
    drawn.push(times);
  }
  return { trees, drawn };
}

/**
 * The cuts a tree had to compare to be grown with `tries` features per node: all of the (n − 1) possible cuts of each
 * drawn feature for a search, one cut per drawn feature for a draw at random.
 */
export function cutsLookedAt(tree: Tree, tries: number, rule: "search" | "random"): number {
  if (!tree.split) return 0;
  return (rule === "search" ? tries * (tree.n - 1) : tries) + cutsLookedAt(tree.split.left, tries, rule) + cutsLookedAt(tree.split.right, tries, rule);
}

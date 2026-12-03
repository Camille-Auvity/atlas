import { describe, expect, test } from "vitest";
import {
  bestCut, cutCurve, errorRate, errorsByForestSize, forestProbability, gini, grow, growForest, importance, leafCount, logisticRule,
  outOfBag, probabilityOf, prune, regions, sampleRows, splitOrder, treeCorrelation, truncate, withNoiseColumns, type Row,
} from "./cart";

// The eight clients of the course: [late, high use] and default.
const clients: Row[] = [
  [0, 0, 0], [0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 0], [1, 1, 1], [1, 0, 1], [1, 1, 0],
].map(([a, b, y]) => ({ x: [a, b], y: y as 0 | 1 }));

test("the course's split by hand", () => {
  expect(gini(3, 8)).toBeCloseTo(0.469, 3);
  expect(bestCut(clients, 0)!.score).toBeCloseTo(0.367, 3);
  expect(bestCut(clients, 1)!.score).toBeCloseTo(0.4375, 4);
  expect(grow(clients, { maxDepth: 1, minLeaf: 1 }).split!.feature).toBe(0);
});

const rows = sampleRows("blocks", 2, 160);
const fresh = sampleRows("blocks", 902, 500);
const full = grow(rows, { maxDepth: 30, minLeaf: 1 });
const error = (tree: typeof full, data: Row[]) => errorRate(data, (x) => probabilityOf(tree, x));

describe("a single tree", () => {
  test("grown to the end it learns the training sample by heart and does worse on new data", () => {
    expect(error(full, rows)).toBe(0);
    expect(error(full, fresh)).toBeGreaterThan(error(grow(rows, { maxDepth: 3, minLeaf: 3 }), fresh));
  });

  test("the best cut is the lowest point of its curve", () => {
    const best = bestCut(rows, 0)!;
    expect(Math.min(...cutCurve(rows, 0).map((c) => c.score))).toBeCloseTo(best.score, 12);
  });

  test("regions tile the unit square and hold every observation", () => {
    const parts = regions(full);
    expect(parts.length).toBe(leafCount(full));
    expect(parts.reduce((s, r) => s + (r.x1 - r.x0) * (r.y1 - r.y0), 0)).toBeCloseTo(1, 9);
    expect(parts.reduce((s, r) => s + r.n, 0)).toBe(rows.length);
  });

  test("truncating keeps the first splits only", () => {
    expect(leafCount(truncate(full, 0))).toBe(1);
    expect(leafCount(truncate(full, 4))).toBe(5);
    expect(splitOrder(full).length).toBe(leafCount(full) - 1);
  });

  test("a larger penalty never leaves more leaves, down to the root", () => {
    const sizes = [0, 0.002, 0.01, 0.05, 1].map((alpha) => leafCount(prune(full, alpha)));
    sizes.slice(1).forEach((size, i) => expect(size).toBeLessThanOrEqual(sizes[i]));
    expect(sizes[4]).toBe(1);
    expect(leafCount(full)).toBe(sizes[0]);
  });
});

test("a straight boundary beats a staircase on a diagonal world", () => {
  const train = sampleRows("diagonal", 4, 160);
  const next = sampleRows("diagonal", 904, 600);
  const tree = grow(train, { maxDepth: 8, minLeaf: 3 });
  expect(errorRate(next, logisticRule(train))).toBeLessThan(error(tree, next));
});

describe("a forest", () => {
  const train = sampleRows("disk", 5, 150);
  const next = sampleRows("disk", 905, 400);
  const forest = growForest(train, 80, { tries: 1, minLeaf: 1, seed: 9 });
  const history = errorsByForestSize(forest, train, next);

  test("about 37 % of the rows are missing from each bootstrap sample", () => {
    const missing = forest.drawn.reduce((s, d) => s + d.filter((v) => v === 0).length, 0) / (80 * 150);
    expect(missing).toBeGreaterThan(0.34);
    expect(missing).toBeLessThan(0.4);
  });

  test("the running errors agree with a direct computation", () => {
    expect(history[79].test).toBeCloseTo(errorRate(next, (x) => forestProbability(forest, 80, x)), 12);
    const judged = train.map((r, i) => ({ r, o: outOfBag(forest, train, 80, i) })).filter((e) => e.o.trees > 0);
    expect(history[79].oob).toBeCloseTo(judged.filter((e) => (e.o.p > 0.5 ? 1 : 0) !== e.r.y).length / judged.length, 12);
  });

  test("averaging beats one tree, and out-of-bag is far less optimistic than training", () => {
    const single = forest.trees.reduce((s, t) => s + error(t, next), 0) / 80;
    expect(history[79].test).toBeLessThan(single - 0.02);
    expect(history[79].training).toBeLessThan(history[79].oob - 0.05);
  });

  test("restricting the features lowers the correlation between trees", () => {
    const bagged = growForest(train, 40, { tries: 2, minLeaf: 1, seed: 9 });
    expect(treeCorrelation(forest, next)).toBeLessThan(treeCorrelation(bagged, next));
  });

  test("impurity importance credits pure noise that permutation does not", () => {
    const noisy = growForest(withNoiseColumns(train, 41), 80, { tries: 2, minLeaf: 1, seed: 9 });
    const result = importance(noisy, withNoiseColumns(next, 42));
    expect(result.impurity[2]).toBeGreaterThan(0.12);
    expect(result.impurity[2]).toBeGreaterThan(2 * result.impurity[3]);
    expect(Math.abs(result.permutation[2])).toBeLessThan(0.03);
    expect(result.permutation[0]).toBeGreaterThan(0.1);
  });
});

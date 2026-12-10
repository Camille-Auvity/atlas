import { describe, expect, test } from "vitest";
import { createRng } from "../rng";
import { errorRate, forestProbability, leafCount, probabilityOf, sampleRows, splitOrder, type Row, type Tree } from "./cart";
import { cutsLookedAt, growExtra, growExtraForest } from "./extra";

const rows = sampleRows("disk", 2, 150);
const fresh = sampleRows("disk", 902, 400);
const leaves = (t: Tree): Tree[] => (t.split ? [...leaves(t.split.left), ...leaves(t.split.right)] : [t]);

describe("an extremely randomized tree", () => {
  const grow = (minLeaf: number, seed = 1) => growExtra(rows, { maxDepth: 30, minLeaf, tries: 1, rng: createRng(seed) });

  test("it is grown the same way from the same seed, and differently from another", () => {
    expect(grow(1)).toEqual(grow(1));
    expect(grow(1, 2)).not.toEqual(grow(1, 1));
  });

  test("the root cut falls between the smallest and the largest value of its feature, wherever it is drawn", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { feature, threshold } = grow(1, seed).split!;
      const values = rows.map((r) => r.x[feature]);
      expect(threshold).toBeGreaterThan(Math.min(...values));
      expect(threshold).toBeLessThan(Math.max(...values));
    }
  });

  test("with a leaf of one observation it grows until every leaf is pure, and fits its training rows", () => {
    const tree = grow(1);
    expect(leaves(tree).every((l) => l.ones === 0 || l.ones === l.n)).toBe(true);
    expect(errorRate(rows, (x) => probabilityOf(tree, x))).toBe(0);
  });

  test("no leaf holds fewer observations than asked, and a larger minimum gives fewer leaves", () => {
    for (const m of [3, 6]) expect(Math.min(...leaves(grow(m)).map((l) => l.n))).toBeGreaterThanOrEqual(m);
    expect(leafCount(grow(6))).toBeLessThan(leafCount(grow(3)));
    expect(leafCount(grow(3))).toBeLessThan(leafCount(grow(1)));
  });

  test("a node that cannot be cut, because its rows are the same point, stays a leaf", () => {
    const same: Row[] = [{ x: [0.5, 0.5], y: 0 }, { x: [0.5, 0.5], y: 1 }, { x: [0.5, 0.5], y: 1 }];
    expect(growExtra(same, { maxDepth: 30, minLeaf: 1, tries: 2, rng: createRng(1) }).split).toBeNull();
  });
});

describe("a forest of them", () => {
  test("it takes the whole sample for each tree unless asked for bootstrap draws", () => {
    const whole = growExtraForest(rows, 5, { tries: 1, minLeaf: 1, seed: 1 });
    expect(whole.drawn.every((d) => d.every((t) => t === 1))).toBe(true);
    const boot = growExtraForest(rows, 5, { tries: 1, minLeaf: 1, seed: 1, bootstrap: true });
    expect(boot.drawn.every((d) => d.reduce((s, t) => s + t, 0) === rows.length)).toBe(true);
    expect(boot.drawn[0].some((t) => t === 0)).toBe(true);
  });

  test("averaging trees lowers the error of one tree, and a leaf of three observations lowers it further", () => {
    const forest = (minLeaf: number) => growExtraForest(rows, 100, { tries: 1, minLeaf, seed: 9 });
    const f1 = forest(1);
    const alone = f1.trees.reduce((s, t) => s + errorRate(fresh, (x) => probabilityOf(t, x)), 0) / f1.trees.length;
    const averaged = errorRate(fresh, (x) => forestProbability(f1, 100, x));
    expect(averaged).toBeLessThan(alone - 0.04);
    expect(errorRate(fresh, (x) => forestProbability(forest(3), 100, x))).toBeLessThan(averaged - 0.04);
  });

  test("its trees have more leaves than those of the same size of search", () => {
    const f = growExtraForest(rows, 20, { tries: 1, minLeaf: 1, seed: 9 });
    const total = f.trees.reduce((s, t) => s + leafCount(t), 0) / 20;
    expect(total).toBeGreaterThan(60);
  });
});

describe("the cuts compared", () => {
  const tree = growExtra(rows, { maxDepth: 30, minLeaf: 1, tries: 1, rng: createRng(1) });

  test("a draw at random compares one cut per drawn feature at each node that is cut", () => {
    expect(cutsLookedAt(tree, 1, "random")).toBe(splitOrder(tree).length);
    expect(cutsLookedAt(tree, 2, "random")).toBe(2 * splitOrder(tree).length);
  });

  test("a search compares every possible cut of each drawn feature: far more", () => {
    const search = cutsLookedAt(tree, 1, "search");
    expect(search).toBe(splitOrder(tree).reduce((s, node) => s + node.n - 1, 0));
    expect(search).toBeGreaterThan(5 * cutsLookedAt(tree, 1, "random"));
  });
});

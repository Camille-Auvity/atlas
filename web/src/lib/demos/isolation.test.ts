import { describe, expect, test } from "vitest";
import { createRng } from "../rng";
import {
  alertQuality, auc, aucByTrees, averagePath, cutsToIsolate, depthLimit, flagTop, growIsolationTree, isolationForest, ISOLATION, leafBox, meanPaths,
  pathLength, sampleWorld, scoreOfPath, scoresOf, segments, UNIT, WORLDS,
} from "./isolation";

const points = (world: Parameters<typeof sampleWorld>[0]) => sampleWorld(world).map((r) => r.x);
const planted = (world: Parameters<typeof sampleWorld>[0]) => sampleWorld(world).map((r) => r.y === 1);

describe("the average path length c(n)", () => {
  test("it is 0 for one point, 1 for two, and grows like 2 ln n", () => {
    expect(averagePath(1)).toBe(0);
    expect(averagePath(2)).toBe(1);
    expect(averagePath(256)).toBeCloseTo(10.24, 1);
    expect(averagePath(8)).toBeCloseTo(3.3, 1);
  });
});

describe("a tree of random cuts", () => {
  const sample = points("round").slice(0, 64);
  test("every point ends alone in a deep enough tree, and the sizes of the leaves add up", () => {
    const tree = growIsolationTree(sample, 40, createRng(1));
    expect(tree.size).toBe(64);
    expect(sample.every((p) => cutsToIsolate(tree, p).leaf === 1)).toBe(true);
  });
  test("the depth is capped at the depth of a balanced tree, and the points left share a leaf", () => {
    expect(depthLimit(256)).toBe(8);
    expect(depthLimit(8)).toBe(3);
    const tree = growIsolationTree(sample, depthLimit(64), createRng(1));
    const cuts = sample.map((p) => cutsToIsolate(tree, p).cuts);
    expect(Math.max(...cuts)).toBeLessThanOrEqual(6);
    expect(sample.some((p) => cutsToIsolate(tree, p).leaf > 1)).toBe(true);
  });
  test("a leaf of several points counts the cuts they would still need", () => {
    const tree = growIsolationTree(sample, 2, createRng(3));
    const { cuts, leaf } = cutsToIsolate(tree, sample[0]);
    expect(pathLength(tree, sample[0])).toBeCloseTo(cuts + averagePath(leaf), 10);
    expect(leaf).toBeGreaterThan(1);
  });
  test("identical points cannot be cut", () => {
    const tree = growIsolationTree([[0.2, 0.2], [0.2, 0.2], [0.2, 0.2]], 5, createRng(1));
    expect(tree.split).toBeNull();
    expect(tree.size).toBe(3);
  });
  test("it is deterministic given the seed", () => {
    expect(growIsolationTree(sample, 8, createRng(5))).toEqual(growIsolationTree(sample, 8, createRng(5)));
    expect(growIsolationTree(sample, 8, createRng(5))).not.toEqual(growIsolationTree(sample, 8, createRng(6)));
  });
});

describe("the forest and its score", () => {
  test("a subsample larger than the data is the data, and trees are grown on subsamples", () => {
    const small = points("round").slice(0, 20);
    expect(isolationForest(small, { trees: 3, subsample: 256, seed: 1 }).subsample).toBe(20);
    const forest = isolationForest(points("round"), { trees: 5, subsample: 32, seed: 1 });
    expect(forest.trees.every((t) => t.size === 32)).toBe(true);
    expect(forest.samples.every((s) => s.length === 32 && new Set(s).size === 32)).toBe(true);
    expect(forest.samples[0]).not.toEqual(forest.samples[1]);
  });
  test("the score is 0.5 for a path as long as c(ψ), above for a shorter one, and 1 at 0", () => {
    expect(scoreOfPath(averagePath(256), 256)).toBeCloseTo(0.5, 10);
    expect(scoreOfPath(3, 256)).toBeGreaterThan(0.75);
    expect(scoreOfPath(0, 256)).toBe(1);
    expect(scoreOfPath(15, 256)).toBeLessThan(0.4);
  });
  test("an anomaly is isolated in fewer cuts than a point at the centre of the cloud", () => {
    const rows = sampleWorld("round");
    const forest = isolationForest(rows.map((r) => r.x), { trees: 100, subsample: 256, seed: 1 });
    const paths = meanPaths(forest, rows.map((r) => r.x));
    const mean = (flag: number) => {
      const chosen = paths.filter((_, i) => rows[i].y === flag);
      return chosen.reduce((s, v) => s + v, 0) / chosen.length;
    };
    expect(mean(1)).toBeLessThan(mean(0) - 3);
  });
  test("the planted anomalies are found in the round world, nearly always", () => {
    const forest = isolationForest(points("round"), { trees: 100, subsample: 256, seed: 1 });
    expect(auc(scoresOf(forest, points("round")), planted("round"))).toBeGreaterThan(0.99);
  });
  test("a tight group of anomalies hides in a large subsample and shows in a small one", () => {
    const run = (subsample: number) => auc(scoresOf(isolationForest(points("group"), { trees: 100, subsample, seed: 1 }), points("group")), planted("group"));
    expect(run(256)).toBeLessThan(0.93);
    expect(run(16)).toBeGreaterThan(0.99);
  });
  test("a thin band is not seen with a subsample of 8 points, and is with 256", () => {
    const run = (subsample: number) => auc(scoresOf(isolationForest(points("band"), { trees: 100, subsample, seed: 1 }), points("band")), planted("band"));
    expect(run(8)).toBeLessThan(0.9);
    expect(run(256)).toBeGreaterThan(0.99);
  });
  test("more trees make the ranking steadier", () => {
    const rows = points("band");
    const history = aucByTrees(isolationForest(rows, { trees: 60, subsample: 64, seed: 1 }), rows, planted("band"));
    expect(history).toHaveLength(60);
    expect(history[59]).toBeGreaterThan(history[0]);
    expect(history[59]).toBe(auc(scoresOf(isolationForest(rows, { trees: 60, subsample: 64, seed: 1 }), rows), planted("band")));
  });
});

describe("auc and alerts", () => {
  test("the auc is 1 for a perfect ranking, 0.5 for ties, 0 for a reversed ranking", () => {
    expect(auc([0.1, 0.2, 0.8, 0.9], [false, false, true, true])).toBe(1);
    expect(auc([0.5, 0.5, 0.5, 0.5], [false, false, true, true])).toBe(0.5);
    expect(auc([0.9, 0.8, 0.2, 0.1], [false, false, true, true])).toBe(0);
  });
  test("the top share is flagged, ties going to the first rows", () => {
    expect(flagTop([0.1, 0.9, 0.5, 0.7], 0.5)).toEqual([false, true, false, true]);
    expect(flagTop([0.5, 0.5, 0.5, 0.5], 0.25)).toEqual([true, false, false, false]);
    expect(flagTop([0.1, 0.9], 0)).toEqual([false, false]);
  });
  test("an alert has a precision and a recall, and no alert has full precision and no recall", () => {
    const q = alertQuality([true, true, false, false], [true, false, true, false]);
    expect(q).toEqual({ precision: 0.5, recall: 0.5, alerts: 2 });
    expect(alertQuality([false, false], [true, false])).toEqual({ precision: 1, recall: 0, alerts: 0 });
  });
  test("a score above 0.5 flags far more points than the anomalies, a score above 0.6 about as many", () => {
    const rows = points("round");
    const scores = scoresOf(isolationForest(rows, { trees: 100, subsample: 256, seed: 1 }), rows);
    expect(scores.filter((s) => s > 0.5).length).toBeGreaterThan(2 * ISOLATION.anomalies.round);
    expect(scores.filter((s) => s > 0.6).length).toBeLessThan(1.5 * ISOLATION.anomalies.round);
  });
});

describe("the worlds", () => {
  test("each has the planted anomalies, the points stay in the unit square, and it is deterministic", () => {
    for (const world of WORLDS) {
      const rows = sampleWorld(world);
      expect(rows).toHaveLength(ISOLATION.ordinary + ISOLATION.anomalies[world]);
      expect(rows.filter((r) => r.y === 1)).toHaveLength(ISOLATION.anomalies[world]);
      expect(rows.every((r) => r.x.every((v) => v > 0 && v < 1))).toBe(true);
      expect(sampleWorld(world)).toEqual(rows);
    }
  });
  test("the anomalies are not the last rows", () => {
    expect(sampleWorld("round").slice(-30).some((r) => r.y === 0)).toBe(true);
    expect(sampleWorld("round").slice(0, 30).some((r) => r.y === 1) || sampleWorld("group").slice(0, 30).some((r) => r.y === 1)).toBe(true);
  });
});

describe("the cuts to draw", () => {
  const rows = points("round").slice(0, 32);
  const tree = growIsolationTree(rows, 5, createRng(2));
  test("one segment per cut, inside the box, and a point's leaf box contains it", () => {
    const lines = segments(tree);
    expect(lines.length).toBeGreaterThan(5);
    expect(lines.every((l) => l.at >= 0 && l.at <= 1 && l.from >= 0 && l.to <= 1 && l.from < l.to)).toBe(true);
    for (const p of rows) {
      const box = leafBox(tree, p);
      expect(p[0]).toBeGreaterThanOrEqual(box.x[0]);
      expect(p[0]).toBeLessThanOrEqual(box.x[1]);
      expect(p[1]).toBeGreaterThanOrEqual(box.y[0]);
      expect(p[1]).toBeLessThanOrEqual(box.y[1]);
    }
    expect(leafBox({ size: 1, split: null }, [0.5, 0.5])).toEqual(UNIT);
  });
});

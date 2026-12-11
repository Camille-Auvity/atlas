import { describe, expect, test } from "vitest";
import { createRng } from "../rng";
import { aucByK, auc, hitsAtK, kDistance, lof, lofOfNew, LOF_DATA, neighboursOf, reach, sampleWorld, scoresBy, WORLDS } from "./lof";

const line = [[0], [1], [2], [3], [10]];

describe("neighbours and distances", () => {
  test("each point's neighbours come from the nearest, itself left out, ties by index", () => {
    const nb = neighboursOf(line);
    expect(nb.order[0]).toEqual([1, 2, 3, 4]);
    expect(nb.order[4]).toEqual([3, 2, 1, 0]);
    expect(nb.order[1]).toEqual([0, 2, 3, 4]);
    expect(nb.dist[0][3]).toBe(3);
  });
  test("the k-distance is the distance to the k-th neighbour", () => {
    const nb = neighboursOf(line);
    expect(kDistance(nb, 0, 1)).toBe(1);
    expect(kDistance(nb, 0, 3)).toBe(3);
    expect(kDistance(nb, 4, 2)).toBe(8);
  });
  test("the reachability distance never goes below the neighbour's own k-distance", () => {
    const nb = neighboursOf(line);
    // From 1 to 0: they are 1 apart, but 0's 2-distance is 2 (its neighbours are at 1 and 2).
    expect(reach(nb, 1, 0, 2)).toBe(2);
    // From 1 to 2: 1 apart, and 2's own 2-distance is 1: the distance itself.
    expect(reach(nb, 1, 2, 2)).toBe(1);
    expect(reach(nb, 0, 4, 2)).toBe(10);
  });
});

describe("the local outlier factor", () => {
  test("on four evenly spread points and one far away, the far one has the highest factor, well above 1", () => {
    const model = lof(neighboursOf(line), 2);
    expect(model.k).toBe(2);
    expect(model.factor[4]).toBe(Math.max(...model.factor));
    expect(model.factor[4]).toBeGreaterThan(3);
    expect(model.factor[1]).toBeLessThan(1.5);
  });
  test("by hand on the line: the density of point 0 for k = 2", () => {
    const nb = neighboursOf(line);
    const model = lof(nb, 2);
    // k-distances: 2 (pt 0: neighbours at 1 and 2), 1, 1 for pt 2? Point 2: neighbours 1 and 3 at distance 1.
    expect(model.kdist).toEqual([2, 1, 1, 2, 8]);
    // Point 0 reaches 1 (max(1, 1) = 1) and 2 (max(1, 2) = 2): mean 1.5, density 2/3.
    expect(model.density[0]).toBeCloseTo(2 / 3, 10);
    // Its neighbours are points 1 and 2: reach(0,1) = max(kdist 1 = 1, 1) = 1, reach(0,2) = max(1, 2) = 2.
    expect(1 / model.density[0]).toBeCloseTo(1.5, 10);
  });
  test("an evenly spread cloud has factors near 1, and the factor is scale free", () => {
    // A jittered grid: no two distances are equal, so scaling cannot reorder the neighbours.
    const jitter = createRng(3);
    const grid = Array.from({ length: 100 }, (_, i) => [(i % 10) / 10 + 0.02 * jitter(), Math.floor(i / 10) / 10 + 0.02 * jitter()]);
    const a = lof(neighboursOf(grid), 5).factor;
    const b = lof(neighboursOf(grid.map((p) => p.map((v) => 100 * v))), 5).factor;
    expect(a.every((v, i) => Math.abs(v - b[i]) < 1e-9)).toBe(true);
    const inner = a.filter((_, i) => i % 10 > 1 && i % 10 < 8 && Math.floor(i / 10) > 1 && Math.floor(i / 10) < 8);
    expect(Math.max(...inner)).toBeLessThan(1.3);
    expect(Math.min(...inner)).toBeGreaterThan(0.75);
  });
  test("k is capped by the number of other points", () => {
    expect(lof(neighboursOf(line), 50).k).toBe(4);
  });
  test("a new point far from the data has a high factor and its k-distance", () => {
    const grid = Array.from({ length: 100 }, (_, i) => [(i % 10) / 10, Math.floor(i / 10) / 10]);
    const model = lof(neighboursOf(grid), 5);
    const far = lofOfNew(grid, model, [3, 3]);
    expect(far.factor).toBeGreaterThan(3);
    expect(far.kdist).toBeGreaterThan(2);
    expect(lofOfNew(grid, model, [0.45, 0.45]).factor).toBeLessThan(1.3);
  });
});

describe("local against global", () => {
  const rows = sampleWorld("densities");
  const points = rows.map((r) => r.x);
  const anomalies = rows.map((r) => r.y === 1);
  const nb = neighboursOf(points);
  test("a loose group raises false alarms for the plain k-distance, not for the factor", () => {
    const distance = scoresBy(nb, 10, "distance");
    const factor = scoresBy(nb, 10, "lof");
    expect(hitsAtK(distance, anomalies)).toBeLessThanOrEqual(1);
    expect(hitsAtK(factor, anomalies)).toBeGreaterThanOrEqual(8);
    expect(auc(factor, anomalies)).toBeGreaterThan(0.99);
    expect(auc(distance, anomalies)).toBeLessThan(0.95);
  });
  test("the plain k-distance gets worse as k grows, the factor does not", () => {
    const distance = aucByK(nb, anomalies, "distance", 50);
    const factor = aucByK(nb, anomalies, "lof", 50);
    expect(distance).toHaveLength(50);
    expect(distance[49]).toBeLessThan(distance[4] - 0.2);
    expect(factor[49]).toBeGreaterThan(0.99);
  });
  test("a tight group of 6 anomalies hides while k is below 6", () => {
    const g = sampleWorld("group");
    const gn = neighboursOf(g.map((r) => r.x));
    const ga = g.map((r) => r.y === 1);
    expect(hitsAtK(scoresBy(gn, 5, "lof"), ga)).toBeLessThanOrEqual(5);
    expect(hitsAtK(scoresBy(gn, 20, "lof"), ga)).toBe(10);
  });
});

describe("the worlds", () => {
  test("each has its planted anomalies, stays in the unit square, and is deterministic", () => {
    for (const world of WORLDS) {
      const rows = sampleWorld(world);
      expect(rows.filter((r) => r.y === 1)).toHaveLength(LOF_DATA.anomalies[world]);
      expect(rows.every((r) => r.x.every((v) => v > 0 && v < 1))).toBe(true);
      expect(sampleWorld(world)).toEqual(rows);
    }
  });
  test("the densities world has a tight group, a loose one, and anomalies around the tight one", () => {
    const rows = sampleWorld("densities");
    expect(rows).toHaveLength(260);
    const tight = rows.filter((r) => r.y === 0 && r.x[0] < 0.4);
    const loose = rows.filter((r) => r.y === 0 && r.x[0] >= 0.4);
    expect(tight).toHaveLength(150);
    expect(loose).toHaveLength(100);
    const spread = (rs: typeof rows) => Math.max(...rs.map((r) => r.x[1])) - Math.min(...rs.map((r) => r.x[1]));
    expect(spread(loose)).toBeGreaterThan(3 * spread(tight));
  });
});

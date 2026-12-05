import { describe, expect, test } from "vitest";
import { neighboursKept, spaceGroups } from "./tsne";
import { components, fitCurve, fuzzyGraph, localScale, nestedGroups, spectralStart, umap } from "./umap";

const total = (v: number[]) => v.reduce((a, b) => a + b, 0);

describe("the width of a point's reach", () => {
  const distances = [1, 2, 3, 5, 9];

  test("the closest neighbour is at no distance at all, and weighs one", () => {
    expect(localScale(distances, Math.log2(6)).rho).toBe(1);
  });

  test("the width is set so that the weights add up to the logarithm of the neighbourhood", () => {
    for (const target of [1.5, 2, 3]) {
      const { rho, sigma } = localScale(distances, target);
      expect(total(distances.map((d) => Math.exp(-Math.max(0, d - rho) / sigma)))).toBeCloseTo(target, 4);
    }
  });
});

describe("the graph of the neighbours", () => {
  const line = [[0], [1], [2.5], [10], [11], [13]];

  test("each point reaches its neighbours only, and a link takes the union of both ways", () => {
    const { weights, reached } = fuzzyGraph(line, 3);
    expect(reached[0]).toEqual([1, 2]);
    expect(weights[0][1]).toBe(1);
    weights.forEach((row, i) => row.forEach((w, j) => {
      expect(w).toBeCloseTo(weights[j][i], 12);
      expect(w).toBeGreaterThanOrEqual(0);
      expect(w).toBeLessThanOrEqual(1);
    }));
    expect(weights[0][3]).toBe(0);
    expect(weights[0][0]).toBe(0);
  });

  test("with few neighbours the graph falls into pieces, with enough it holds together", () => {
    expect(components(fuzzyGraph(line, 3).weights)).toEqual([0, 0, 0, 1, 1, 1]);
    expect(new Set(components(fuzzyGraph(line, 5).weights))).toEqual(new Set([0]));
  });
});

describe("the curve read on the map", () => {
  test("is the one the reference library fits for the usual minimal distance", () => {
    const { a, b } = fitCurve(0.1);
    expect(a).toBeCloseTo(1.577, 2);
    expect(b).toBeCloseTo(0.895, 2);
  });

  test("is kept to four decimals, where the fit ends the same on every machine", () => {
    for (const minDist of [0, 0.3, 0.95]) {
      const { a, b } = fitCurve(minDist);
      for (const v of [a, b]) expect(v * 1e4).toBeCloseTo(Math.round(v * 1e4), 8);
    }
  });

  test("falls later when the minimal distance is larger", () => {
    const at = (minDist: number) => {
      const { a, b } = fitCurve(minDist);
      return 1 / (1 + a * 0.8 ** (2 * b));
    };
    expect(at(0.8)).toBeGreaterThan(at(0.1));
  });
});

describe("laying the points out", () => {
  const cloud = spaceGroups(1, 4, 10, 25);

  test("the spectral start puts the two pieces of a barely linked graph apart", () => {
    const weights = [
      [0, 1, 1, 0, 0, 0], [1, 0, 1, 0, 0, 0], [1, 1, 0, 0.01, 0, 0],
      [0, 0, 0.01, 0, 1, 1], [0, 0, 0, 1, 0, 1], [0, 0, 0, 1, 1, 0],
    ];
    const side = spectralStart(weights).map((p) => Math.sign(p[0]));
    expect(new Set(side.slice(0, 3)).size).toBe(1);
    expect(side[3]).toBe(-side[0]);
  });

  test("keeps the neighbours far better than its starting point", () => {
    const { frames, points } = umap(cloud.points, { neighbours: 10, minDist: 0.1, epochs: 200, start: "random", every: 100 });
    expect(frames.map((f) => f.epoch)).toEqual([0, 100, 200]);
    expect(frames[2].points).toBe(points);
    expect(neighboursKept(cloud.points, points, 10)).toBeGreaterThan(neighboursKept(cloud.points, frames[0].points, 10) + 0.3);
  });

  test("the same seed gives the same map, another seed another one", () => {
    const run = (seed: number) => umap(cloud.points, { neighbours: 10, minDist: 0.1, epochs: 30, seed }).points;
    expect(run(2)).toEqual(run(2));
    expect(run(2)).not.toEqual(run(3));
  });

  test("the last bit of the data, which differs from one machine to another, does not change the map", () => {
    const nudged = cloud.points.map((p) => p.map((v) => v * (1 + Number.EPSILON)));
    expect(nudged).not.toEqual(cloud.points);
    const run = (rows: number[][]) => umap(rows, { neighbours: 10, minDist: 0.1, epochs: 100 }).points;
    expect(run(nudged)).toEqual(run(cloud.points));
  });

  test("a larger minimal distance spreads the points of a group", () => {
    const crowding = (minDist: number) => {
      const { points } = umap(cloud.points, { neighbours: 10, minDist, epochs: 200 });
      const near = points.map((p, i) => Math.min(...points.filter((_, j) => j !== i).map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))));
      return total(near) / near.length;
    };
    expect(crowding(0.8)).toBeGreaterThan(2 * crowding(0));
  });
});

describe("the data of the fiche", () => {
  test("two families of three groups each, in ten dimensions", () => {
    const { points, truth, family } = nestedGroups();
    expect(points[0]).toHaveLength(10);
    expect(new Set(truth).size).toBe(6);
    expect(truth.map((t) => Math.floor(t / 3))).toEqual(family);
  });
});

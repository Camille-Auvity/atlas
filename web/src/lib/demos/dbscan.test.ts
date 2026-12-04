import { describe, expect, test } from "vitest";
import { anomalies, crescents, dbscan, kDistances, neighbours, rings, scored, threeDensities, twoInNoise } from "./dbscan";

// Eight clients on a single measure.
const LINE = [1, 2, 3, 4.5, 8, 9, 10, 15].map((v) => [v]);

describe("DBSCAN", () => {
  test("the neighbourhood of a point holds the point itself and those within the radius", () => {
    expect(neighbours(LINE, 1, 1.5)).toEqual([0, 1, 2]);
    expect(neighbours(LINE, 3, 1.5)).toEqual([2, 3]);
    expect(neighbours(LINE, 7, 1.5)).toEqual([7]);
  });

  test("core points open a group, border points join one, the rest is noise", () => {
    const { labels, kinds } = dbscan(LINE, 1.5, 3);
    expect(kinds).toEqual(["border", "core", "core", "border", "border", "core", "border", "noise"]);
    expect(labels).toEqual([0, 0, 0, 0, 1, 1, 1, -1]);
  });

  test("a chain of core points carries a group as far as it goes", () => {
    const row = Array.from({ length: 30 }, (_, i) => [i]);
    expect(new Set(dbscan(row, 1, 3).labels)).toEqual(new Set([0]));
  });

  test("with a radius too short for anyone, everything is noise", () => {
    const { labels, order } = dbscan(LINE, 0.1, 2);
    expect(labels.every((l) => l === -1)).toBe(true);
    expect(order).toEqual([]);
  });

  test("the points are listed in the order they join a group, each once", () => {
    const { order } = dbscan(LINE, 1.5, 3);
    expect(order).toHaveLength(7);
    expect(new Set(order).size).toBe(7);
    // The first core point comes first, then its neighbourhood, then what it reaches.
    expect(order.slice(0, 4)).toEqual([1, 0, 2, 3]);
  });

  test("the distance to the k-th neighbour, the point itself counted, sorted from the densest", () => {
    expect(kDistances([[0], [1], [3]], 2)).toEqual([1, 1, 2]);
  });
});

describe("scoring groups against the truth", () => {
  test("each true group takes the group found that holds most of it, no group serving twice", () => {
    expect(scored([1, 1, 0, 0], [0, 0, 1, 1])).toBe(1);
    expect(scored([0, 0, 0, 0], [0, 0, 1, 1])).toBe(0.5);
  });

  test("a point left as noise is never right, and a point of no group is not counted", () => {
    expect(scored([0, -1, 1, 5], [0, 0, 1, -1])).toBeCloseTo(2 / 3, 12);
    expect(scored([-1, -1], [0, 1])).toBe(0);
  });
});

describe("the data of the fiche", () => {
  test("every cloud lies in the unit square, with a truth for each point", () => {
    for (const cloud of [crescents(), rings(), threeDensities(), twoInNoise(), anomalies()]) {
      expect(cloud.truth).toHaveLength(cloud.points.length);
      for (const p of cloud.points) for (const v of p) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
    expect(twoInNoise().truth.filter((t) => t < 0).length).toBeGreaterThan(20);
    expect(anomalies().truth.filter((t) => t < 0)).toHaveLength(10);
  });
});

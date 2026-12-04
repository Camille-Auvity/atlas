import { describe, expect, test } from "vitest";
import { agglomerate, bridgedGroups, correlationDistance, cutAt, cutInto, distances, found, LINKAGES, leafOrder, mergeColours, sectorReturns, strayGroups } from "./hierarchy";

// Four clients on a single measure.
const LINE = distances([[0], [2], [5], [9.5]]);
const heights = (linkage: (typeof LINKAGES)[number]) => agglomerate(LINE, linkage).map((m) => m.height);

describe("merging the two closest groups, again and again", () => {
  test("distances between points are the straight-line ones, the same both ways", () => {
    const d = distances([[0, 0], [3, 4]]);
    expect(d).toEqual([[0, 5], [5, 0]]);
  });

  test("single linkage takes the closest pair of members, and chains along the line", () => {
    expect(agglomerate(LINE, "single")).toEqual([
      { a: 0, b: 1, height: 2, size: 2 }, { a: 2, b: 4, height: 3, size: 3 }, { a: 3, b: 5, height: 4.5, size: 4 },
    ]);
  });

  test("complete linkage takes the farthest pair, and builds two couples instead", () => {
    expect(agglomerate(LINE, "complete")).toEqual([
      { a: 0, b: 1, height: 2, size: 2 }, { a: 2, b: 3, height: 4.5, size: 2 }, { a: 4, b: 5, height: 9.5, size: 4 },
    ]);
  });

  test("average linkage takes the mean over all the pairs", () => {
    const [first, second, third] = heights("average");
    expect([first, second]).toEqual([2, 4]);
    expect(third).toBeCloseTo((9.5 + 7.5 + 4.5) / 3, 10);
  });

  test("Ward weighs the gap between the centres by the sizes of the groups", () => {
    const [first, second, third] = heights("ward");
    expect([first, second]).toEqual([2, 4.5]);
    // Centres 1 and 7.25, two members each: sqrt(2 × 2 × 2 / 4) × 6.25.
    expect(third).toBeCloseTo(Math.SQRT2 * 6.25, 10);
  });

  test("the heights never go down, whatever the linkage", () => {
    const d = distances(strayGroups().points);
    for (const linkage of LINKAGES) {
      const found = agglomerate(d, linkage).map((m) => m.height);
      found.slice(1).forEach((h, i) => expect(h).toBeGreaterThanOrEqual(found[i] - 1e-12));
    }
  });
});

describe("cutting the tree", () => {
  const merges = agglomerate(LINE, "complete");

  test("cutting into k groups undoes the last k − 1 merges, groups numbered from the left of the tree", () => {
    expect(cutInto(merges, 1)).toEqual([0, 0, 0, 0]);
    expect(cutInto(merges, 2)).toEqual([0, 0, 1, 1]);
    expect(cutInto(merges, 3)).toEqual([0, 0, 1, 2]);
    expect(cutInto(merges, 4)).toEqual([0, 1, 2, 3]);
  });

  test("cutting at a height keeps the merges below it", () => {
    expect(cutAt(merges, 1)).toBe(4);
    expect(cutAt(merges, 2)).toBe(3);
    expect(cutAt(merges, 5)).toBe(2);
    expect(cutAt(merges, 99)).toBe(1);
  });

  test("the leaves are ordered so that no branch crosses another", () => {
    expect(leafOrder(agglomerate(distances([[0], [9], [1], [8]]), "average"))).toEqual([0, 2, 1, 3]);
  });
});

describe("the colours of the groups", () => {
  test("a group keeps its colour while it grows, and a point alone has none", () => {
    const merges = agglomerate(LINE, "complete");
    expect(mergeColours(merges, 0)).toEqual([null, null, null, null]);
    expect(mergeColours(merges, 1)).toEqual([0, 0, null, null]);
    expect(mergeColours(merges, 2)).toEqual([0, 0, 1, 1]);
    expect(mergeColours(merges, 3)).toEqual([0, 0, 0, 0]);
  });

  test("when two groups join, the larger one gives its colour", () => {
    const merges = agglomerate(distances([[0], [1], [10], [11], [12.5]]), "average");
    expect(mergeColours(merges, 4)).toEqual([1, 1, 1, 1, 1]);
  });
});

describe("the data of the fiche", () => {
  test("groups are scored under their best naming, leaving aside the points that belong to neither", () => {
    expect(found([2, 2, 0, 1], [0, 0, 1, -1])).toBe(1);
    expect(found([0, 0, 0, 0], [0, 0, 1, 1])).toBe(0.5);
  });

  test("the distance between two return series depends only on their correlation", () => {
    const up = [1, 2, 3, 4];
    const d = correlationDistance([up, up.map((v) => 10 * v + 3), up.map((v) => -v)]);
    expect(d[0][1]).toBeCloseTo(0, 6);
    expect(d[0][2]).toBeCloseTo(2, 6);
    expect(d[0][0]).toBe(0);
  });

  test("twelve simulated stocks in four sectors, those of a sector moving together", () => {
    const { names, sector, series } = sectorReturns(3, 800);
    expect(names).toHaveLength(12);
    expect(series.every((s) => s.length === 800)).toBe(true);
    const d = correlationDistance(series);
    const mean = (same: boolean) => {
      const found = d.flatMap((row, i) => row.filter((_, j) => j > i && (sector[i] === sector[j]) === same));
      return found.reduce((a, b) => a + b, 0) / found.length;
    };
    expect(mean(true)).toBeLessThan(mean(false) - 0.15);
  });

  test("two groups, with a few points between them or far from everything", () => {
    for (const cloud of [bridgedGroups(), strayGroups()]) {
      expect(cloud.points).toHaveLength(cloud.truth.length);
      for (const p of cloud.points) for (const v of p) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
    expect(bridgedGroups().truth.filter((t) => t < 0).length).toBeGreaterThan(3);
    expect(strayGroups().truth.filter((t) => t < 0)).toHaveLength(3);
  });
});

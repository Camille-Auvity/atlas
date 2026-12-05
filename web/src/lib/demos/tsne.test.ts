import { describe, expect, test, vi } from "vitest";
import {
  affinities, ballInShell, chainedGroups, divergence, joint, neighboursKept, orderKept, pcaMap, squaredDistances,
  spaceGroups, tsne, unevenPlane, type Start,
} from "./tsne";

const total = (v: number[]) => v.reduce((a, b) => a + b, 0);
const entropyBits = (p: number[]) => -total(p.map((v) => (v > 0 ? v * Math.log2(v) : 0)));

describe("the neighbours a point listens to", () => {
  const d2 = squaredDistances([[0], [1], [2], [4], [9], [16]]);

  test("squared distances, the same both ways", () => {
    expect(squaredDistances([[0, 0], [3, 4]])).toEqual([[0, 25], [25, 0]]);
  });

  test("the weights of a point's neighbours add up to one, itself excluded, the closest heaviest", () => {
    const { p } = affinities(d2, 0, 3);
    expect(p[0]).toBe(0);
    expect(total(p)).toBeCloseTo(1, 10);
    for (let j = 2; j < p.length; j++) expect(p[j]).toBeLessThan(p[j - 1]);
  });

  test("the width of the bell is set so that the perplexity is the one asked", () => {
    for (const perplexity of [2, 3, 4.5]) {
      const { p, sigma } = affinities(d2, 2, perplexity);
      expect(2 ** entropyBits(p)).toBeCloseTo(perplexity, 3);
      expect(p[1] / p[3]).toBeCloseTo(Math.exp((d2[2][3] - d2[2][1]) / (2 * sigma * sigma)), 4);
    }
  });

  test("a point in a dense place gets a narrower bell than one in an empty place", () => {
    expect(affinities(d2, 1, 2).sigma).toBeLessThan(affinities(d2, 5, 2).sigma);
  });

  test("the weights of the pairs are symmetric and add up to one", () => {
    const P = joint(d2, 3);
    expect(total(P.map(total))).toBeCloseTo(1, 10);
    P.forEach((row, i) => row.forEach((v, j) => expect(v).toBeCloseTo(P[j][i], 12)));
  });
});

describe("laying the points out", () => {
  const rows = spaceGroups(1, 3, 5, 12).points;
  const P = joint(squaredDistances(rows), 6);
  const layout = rows.map((_, i) => [Math.cos(i * 2.1), Math.sin(i * 1.3)]);

  test("the gradient is the slope of the divergence it reports", () => {
    const { gradient } = divergence(P, layout);
    const h = 1e-5;
    for (const [i, axis] of [[0, 0], [7, 1], [30, 0]]) {
      const moved = (by: number) => layout.map((y, j) => (j === i ? y.map((v, a) => (a === axis ? v + by : v)) : y));
      const slope = (divergence(P, moved(h)).kl - divergence(P, moved(-h)).kl) / (2 * h);
      expect(gradient[i][axis]).toBeCloseTo(slope, 6);
    }
  });

  test("the divergence falls, and the frames tell the way there", () => {
    const { frames, points, kl } = tsne(rows, { perplexity: 6, iterations: 300, every: 50 });
    expect(frames.map((f) => f.step)).toEqual([0, 50, 100, 150, 200, 250, 300]);
    expect(frames[6].points).toBe(points);
    expect(frames[6].kl).toBe(kl);
    expect(kl).toBeLessThan(frames[0].kl / 3);
  });

  test("the same seed gives the same map, another seed another one", () => {
    const run = (seed: number) => tsne(rows, { perplexity: 6, iterations: 60, seed }).points;
    expect(run(2)).toEqual(run(2));
    expect(run(2)).not.toEqual(run(3));
  });

  test("started from the principal components, the map no longer depends on the seed", () => {
    const run = (seed: number) => tsne(rows, { perplexity: 6, iterations: 60, seed, start: "pca" }).points;
    expect(run(2)).toEqual(run(3));
  });

  test("groups far apart in ten dimensions stay apart on the map", () => {
    const cloud = spaceGroups(4, 4, 10, 20);
    const { points } = tsne(cloud.points, { perplexity: 10, iterations: 400 });
    const alike = points.map((p, i) => {
      const near = points.map((q, j) => ({ j, d: Math.hypot(p[0] - q[0], p[1] - q[1]) })).filter((n) => n.j !== i).sort((a, b) => a.d - b.d).slice(0, 5);
      return near.filter((n) => cloud.truth[n.j] === cloud.truth[i]).length / 5;
    });
    expect(total(alike) / alike.length).toBeGreaterThan(0.95);
  });
});

describe("the same map on every machine", () => {
  const rows = spaceGroups(1, 4, 10, 25).points;
  const run = (data: number[][], start: Start = "random") => tsne(data, { perplexity: 10, iterations: 200, start }).points;

  test("the last bit of the data, which differs from one machine to another, does not change the map", () => {
    const nudged = rows.map((p) => p.map((v) => v * (1 + Number.EPSILON)));
    expect(nudged).not.toEqual(rows);
    for (const start of ["random", "pca"] as const) expect(run(nudged, start)).toEqual(run(rows, start));
  });

  test("nor does the last bit of the exponentials, logarithms and cosines computed on the way", () => {
    const expected = run(rows);
    try {
      for (const name of ["exp", "log", "cos"] as const) {
        const here = Math[name];
        vi.spyOn(Math, name).mockImplementation((x) => here(x) * (1 + Number.EPSILON));
      }
      expect(run(rows)).toEqual(expected);
    } finally {
      vi.restoreAllMocks();
    }
  });
});

describe("judging a map", () => {
  const line = [[0], [1], [3], [7], [15]];

  test("the share of the nearest neighbours that remain nearest on the map", () => {
    expect(neighboursKept(line, line.map(([v]) => [v, 0]), 2)).toBe(1);
    expect(neighboursKept(line, [[0, 0], [100, 0], [1, 0], [101, 0], [2, 0]], 1)).toBe(0);
  });

  test("the order of the distances between groups, from 1 when kept to below 0 when reversed", () => {
    const rows = [[0], [1], [5], [20]];
    const truth = [0, 1, 2, 3];
    expect(orderKept(rows, rows, truth)).toBeCloseTo(1, 10);
    expect(orderKept(rows, [[0], [30], [15], [14]], truth)).toBeLessThan(0);
  });

  test("the map of the principal components keeps the two widest directions", () => {
    const rows = Array.from({ length: 20 }, (_, i) => [10 * Math.cos(i), 0.1 * (i % 2), 3 * Math.sin(i)]);
    const flat = pcaMap(rows);
    expect(flat).toHaveLength(20);
    expect(neighboursKept(rows, flat, 3)).toBeGreaterThan(0.95);
  });
});

describe("the data of the fiche", () => {
  test("groups in space, a ball inside a sphere, groups strung along a line and an uneven plane", () => {
    expect(spaceGroups(1, 5, 10, 30).points).toHaveLength(150);
    expect(spaceGroups(1, 5, 10, 30).points[0]).toHaveLength(10);
    const ball = ballInShell();
    const radius = (t: number) => Math.max(...ball.points.filter((_, i) => ball.truth[i] === t).map((p) => Math.hypot(...p)));
    expect(radius(0)).toBeLessThan(radius(1) / 1.5);
    expect(new Set(chainedGroups().truth).size).toBe(5);
    for (const p of unevenPlane().points) for (const v of p) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
});

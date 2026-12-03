import { describe, expect, test } from "vitest";
import {
  agreement, best, compact, correlationSplit, industries, lloyd, longGroups, manyStarts, randomStart, roundGroups, startReading, strayPoint, unequalGroups,
} from "./kmeans";

describe("Lloyd's algorithm", () => {
  const { points } = roundGroups(3);

  test("follows the course on a small example by hand", () => {
    const run = lloyd([[1], [2], [3], [8], [10]], [[1], [2]]);
    expect(run.centres).toEqual([[2], [9]]);
    expect(run.labels).toEqual([0, 0, 0, 1, 1]);
    expect(run.wcss).toBeCloseTo(4, 10);
  });

  test("never raises the within-group sum of squares", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const values = lloyd(points, randomStart(points, 4, seed)).frames.flatMap((f) => (f.wcss === null ? [] : [f.wcss]));
      values.forEach((v, i) => { if (i) expect(v).toBeLessThanOrEqual(values[i - 1] + 1e-9); });
    }
  });

  test("some starts stop in a worse local minimum", () => {
    const ends = manyStarts(points, 3, 40).map((r) => r.wcss);
    expect(Math.max(...ends)).toBeGreaterThan(3 * Math.min(...ends));
  });

  test("finds round groups but cuts long ones across", () => {
    const round = roundGroups(3);
    expect(agreement(best(manyStarts(round.points, 3, 20)).labels, round.truth)).toBeGreaterThan(0.97);
    const long = longGroups(3);
    expect(agreement(best(manyStarts(long.points, 2, 20)).labels, long.truth)).toBeLessThan(0.65);
  });

  test("shares out the points of a large group to even the sizes", () => {
    const { points: p, truth } = unequalGroups(3);
    expect(agreement(best(manyStarts(p, 2, 20)).labels, truth)).toBeLessThan(0.9);
  });

  test("gives a far point a centre of its own", () => {
    const { points: p } = strayPoint(3);
    const { labels } = best(manyStarts(p, 2, 40));
    expect(labels.filter((l) => l === labels[p.length - 1])).toHaveLength(1);
  });

  test("names of the groups do not matter for agreement", () => {
    expect(agreement([2, 2, 0, 0, 1], [0, 0, 1, 1, 2])).toBe(1);
    expect(agreement([0, 0, 0, 0], [0, 0, 1, 1])).toBe(0.5);
  });
});

describe("simulated industries", () => {
  const data = industries();
  const points = compact(data.series);

  test("keeps every distance, which depends only on the correlation", () => {
    const [a, b] = [data.series[3], data.series[31]];
    const long = a.reduce((t, v, i) => t + (v - b[i]) ** 2, 0);
    const short = points[3].reduce((t, v, i) => t + (v - points[31][i]) ** 2, 0);
    const rho = a.reduce((t, v, i) => t + v * b[i], 0) / (a.length - 1);
    expect(short).toBeCloseTo(long, 5);
    expect(long).toBeCloseTo(2 * (a.length - 1) * (1 - rho), 5);
  });

  test("a single start rarely reaches the best of a hundred", () => {
    const runs = manyStarts(points, 6, 100);
    const top = best(runs).wcss;
    expect(runs.slice(0, 20).every((r) => r.wcss > top + 1)).toBe(true);
    const split = correlationSplit(data.series, best(runs).labels);
    expect(split.within).toBeGreaterThan(split.between + 0.1);
  });
});

describe("what a start is worth, in words", () => {
  test("says nothing of quality before the algorithm has stopped", () => {
    expect(startReading(null, false, 1, 40)).toBe("Les points ne sont pas encore répartis.");
    expect(startReading(2, false, 1, 40)).toBe("En cours : l’algorithme n’a pas fini.");
  });

  test("compares a finished run with the best of the random starts", () => {
    expect(startReading(1 + 1e-12, true, 1, 40)).toBe("Aussi bien que le meilleur de 40 départs.");
    expect(startReading(4, true, 1, 40)).toBe("Moins bon que le meilleur de 40 départs : un autre départ ferait mieux.");
    expect(startReading(0.5, true, 1, 40)).toBe("Mieux que le meilleur de 40 départs tirés au hasard.");
  });
});

import { describe, expect, test } from "vitest";
import { sampleRows } from "./cart";
import {
  chronological, crossValidatedErrors, errorsByK, history, nearest, nearness, r2, regressNearest, shareAmong, shuffled, standardiser, withNoise,
} from "./knn";
import { voteMap, type Month, type Split } from "./knn";

const line = [
  { x: [0, 0], y: 0 as const }, { x: [1, 0], y: 1 as const }, { x: [2, 0], y: 1 as const }, { x: [5, 0], y: 0 as const },
];

describe("the k nearest neighbours", () => {
  test("are the rows at the smallest straight-line distance, closest first", () => {
    expect(nearest(line, [1.2, 0], 3).map((n) => n.index)).toEqual([1, 2, 0]);
    expect(nearest(line, [1.2, 0], 1)[0].distance).toBeCloseTo(0.2, 10);
  });
  test("the estimated probability is the share of defaults among them", () => {
    expect(shareAmong(line, [1.2, 0], 3)).toBeCloseTo(2 / 3, 10);
    expect(shareAmong(line, [1.2, 0], 4)).toBeCloseTo(0.5, 10);
  });
});

describe("choosing k", () => {
  const train = sampleRows("disk", 5, 200);
  const fresh = sampleRows("disk", 905, 800);
  const ks = [1, 3, 15, 41, 199];
  const errors = errorsByK(train, fresh, ks);
  const training = errorsByK(train, train, ks);
  test("one neighbour never errs on its own training data", () => {
    expect(training[0]).toBe(0);
  });
  test("a middling k beats both extremes on new clients", () => {
    expect(errors[2]).toBeLessThan(errors[0]);
    expect(errors[2]).toBeLessThan(errors[4]);
  });
  test("with almost every client as a neighbour, everybody gets the majority class", () => {
    const share = fresh.filter((r) => r.y === 1).length / fresh.length;
    expect(errors[4]).toBeCloseTo(Math.min(share, 1 - share), 10);
  });
  test("agrees with the point-by-point vote", () => {
    const wrong = fresh.filter((r) => (shareAmong(train, r.x, 15) > 0.5 ? 1 : 0) !== r.y).length / fresh.length;
    expect(errors[2]).toBeCloseTo(wrong, 10);
  });
  test("cross-validation on the training data alone does not pick one neighbour", () => {
    const cv = crossValidatedErrors(train, ks, 5);
    expect(cv).toHaveLength(ks.length);
    expect(cv.indexOf(Math.min(...cv))).not.toBe(0);
  });
});

describe("scales and dimensions", () => {
  const train = sampleRows("disk", 5, 200);
  const fresh = sampleRows("disk", 905, 800);
  const stretch = (rows: typeof train) => rows.map((r) => ({ y: r.y, x: [r.x[0] * 1000, r.x[1]] }));
  const error = (a: typeof train, b: typeof train) => errorsByK(a, b, [15])[0];
  test("one column in large units drowns the other", () => {
    expect(error(stretch(train), stretch(fresh))).toBeGreaterThan(error(train, fresh) * 1.5);
  });
  test("standardising, with the means and spreads of the training data, repairs it", () => {
    const scale = standardiser(stretch(train));
    const scaled = scale(stretch(train));
    expect(scaled.reduce((t, r) => t + r.x[0], 0) / scaled.length).toBeCloseTo(0, 10);
    expect(error(scaled, scale(stretch(fresh)))).toBeLessThan(error(train, fresh) * 1.15);
  });
  test("columns of pure chance keep the first two and push the neighbours away", () => {
    const wide = withNoise(train, 20, 1);
    expect(wide[0].x).toHaveLength(22);
    expect(wide[0].x.slice(0, 2)).toEqual(train[0].x);
    const wideFresh = withNoise(fresh, 20, 2);
    expect(error(wide, wideFresh)).toBeGreaterThan(error(train, fresh) * 1.5);
    expect(nearness(train, fresh)).toBeLessThan(0.2);
    expect(nearness(wide, wideFresh)).toBeGreaterThan(0.6);
  });
});

describe("a history that drifts", () => {
  const months = history(3, 480);
  const scored = (split: Split<Month>) => {
    const scale = standardiser(split.train);
    const train = scale(split.train);
    return r2(split.test.map((m) => m.y), scale(split.test).map((m) => regressNearest(train, m.x, 5)));
  };
  test("the chronological split tests only months after the training ones", () => {
    const split = chronological(months, 0.25);
    expect(split.train).toHaveLength(360);
    expect(split.test[0]).toBe(months[360]);
  });
  test("the shuffled split keeps the same sizes and mixes the months", () => {
    const split = shuffled(months, 0.25, 4);
    expect(split.test).toHaveLength(120);
    expect(new Set([...split.train, ...split.test]).size).toBe(480);
    expect(split.test.some((m) => months.indexOf(m) < 100)).toBe(true);
  });
  test("shuffled, the neighbours look brilliant; in order of time, they fail", () => {
    expect(scored(shuffled(months, 0.25, 4))).toBeGreaterThan(0.95);
    expect(scored(chronological(months, 0.25))).toBeLessThan(0);
  });
  test("the R² of the mean is zero", () => {
    expect(r2([1, 2, 3], [2, 2, 2])).toBeCloseTo(0, 10);
    expect(r2([1, 2, 3], [1, 2, 3])).toBe(1);
  });
});

test("a vote map answers each cell of the unit square, row by row from the bottom", () => {
  const train = [{ x: [0, 0], y: 0 as const }, { x: [1, 1], y: 1 as const }];
  expect(voteMap(train, 1, 2)).toEqual([false, false, false, true]);
  // The point of a cell is written as the training rows are before distances are measured.
  expect(voteMap(train, 1, 2, ([a, b]) => [1 - a, 1 - b])).toEqual([true, false, false, false]);
});

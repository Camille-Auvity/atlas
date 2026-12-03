import { describe, expect, test } from "vitest";
import {
  assignFolds,
  chronologicalSplit,
  crossValidate,
  decomposeAt,
  errorByDegree,
  fitPolynomial,
  makeSample,
  meanLoss,
  oneStandardError,
  randomSplit,
  repeatedFits,
  standardError,
} from "./foundations";
import { truth } from "./penalized";

describe("fitPolynomial", () => {
  test("recovers a cubic exactly", () => {
    const points = Array.from({ length: 9 }, (_, i) => {
      const x = -1 + i / 4;
      return { x, y: 1 - 2 * x + 0.5 * x ** 3 };
    });
    const f = fitPolynomial(points, 3);
    expect(f(0.37)).toBeCloseTo(1 - 2 * 0.37 + 0.5 * 0.37 ** 3, 10);
  });

  test("is a least-squares fit even at degree 10: residuals are orthogonal to every power", () => {
    const points = makeSample(3, 30, 0.27);
    const f = fitPolynomial(points, 10);
    for (let k = 0; k <= 10; k++) {
      expect(points.reduce((s, p) => s + (p.y - f(p.x)) * p.x ** k, 0)).toBeCloseTo(0, 7);
    }
  });

  test("training error never rises with the degree", () => {
    const points = makeSample(5, 25, 0.27);
    const errors = [1, 2, 3, 4, 5, 6, 7, 8].map((d) => meanLoss(fitPolynomial(points, d), points));
    errors.slice(1).forEach((e, i) => expect(e).toBeLessThanOrEqual(errors[i] + 1e-9));
  });
});

describe("train / test split", () => {
  test("a random split holds out exactly the requested number of points", () => {
    expect(randomSplit(40, 12, 7).filter(Boolean)).toHaveLength(12);
  });

  test("a chronological split holds out the latest points", () => {
    const points = makeSample(2, 20, 0.2);
    const held = chronologicalSplit(points, 5);
    const lastTrain = Math.max(...points.filter((_, i) => !held[i]).map((p) => p.x));
    expect(points.filter((_, i) => held[i]).every((p) => p.x > lastTrain)).toBe(true);
    expect(held.filter(Boolean)).toHaveLength(5);
  });

  test("standard error is the sample standard deviation over root n", () => {
    expect(standardError([1, 3, 5, 7])).toBeCloseTo(Math.sqrt(20 / 3) / 2, 12);
  });
});

describe("bias and variance", () => {
  const spread = (degree: number, n: number) => decomposeAt(repeatedFits(200, n, 0.27, degree), 0.55, 0.27);

  test("squared bias plus variance equals the mean squared gap to the truth", () => {
    const fits = repeatedFits(50, 15, 0.27, 4);
    const gap = fits.reduce((s, r) => s + (r.f(0.3) - truth(0.3)) ** 2, 0) / fits.length;
    const parts = decomposeAt(fits, 0.3, 0.27);
    expect(parts.bias2 + parts.variance).toBeCloseTo(gap, 10);
    expect(parts.total).toBeCloseTo(gap + 0.27 ** 2, 10);
  });

  test("a rigid model is biased, a flexible one is unstable", () => {
    expect(spread(1, 15).bias2).toBeGreaterThan(10 * spread(5, 15).bias2);
    expect(spread(9, 15).variance).toBeGreaterThan(spread(3, 15).variance);
  });

  test("more data lowers the variance", () => {
    expect(spread(5, 60).variance).toBeLessThan(spread(5, 15).variance / 2);
  });

  test("the averaged error is U-shaped in the degree", () => {
    const total = errorByDegree([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 200, 15, 0.27).map((r) => r.total);
    const best = total.indexOf(Math.min(...total));
    expect(best).toBeGreaterThan(0);
    expect(best).toBeLessThan(9);
  });
});

describe("cross-validation", () => {
  const points = makeSample(4, 30, 0.27);

  test("every point sits in exactly one fold, folds balanced", () => {
    const folds = assignFolds(points, 7, "shuffled", 1);
    const sizes = Array.from({ length: 7 }, (_, k) => folds.filter((f) => f === k).length);
    expect(sizes.reduce((a, b) => a + b)).toBe(30);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
  });

  test("blocked folds are contiguous in time", () => {
    const folds = assignFolds(points, 5, "blocked", 1);
    const ordered = points.map((p, i) => [p.x, folds[i]]).sort((a, b) => a[0] - b[0]).map((r) => r[1]);
    expect(ordered).toEqual([...ordered].sort((a, b) => a - b));
  });

  test("the score is the mean of the fold errors, down to leave-one-out", () => {
    const result = crossValidate(points, assignFolds(points, 30, "shuffled", 1), 30, 3, false);
    expect(result.folds).toHaveLength(30);
    expect(result.mean).toBeCloseTo(result.folds.reduce((s, f) => s + f.error!, 0) / 30, 12);
    expect(result.folds.every((f) => f.train.length === 29)).toBe(true);
  });

  test("an expanding window only trains on the past, and skips folds with too few points", () => {
    const result = crossValidate(points, assignFolds(points, 5, "blocked", 1), 5, 8, true);
    expect(result.folds).toHaveLength(4);
    expect(result.folds[0].error).toBeNull(); // 6 points cannot fit degree 8
    for (const fold of result.folds) {
      expect(Math.max(...fold.train.map((i) => points[i].x))).toBeLessThan(Math.min(...fold.valid.map((i) => points[i].x)));
    }
  });

  test("the one-standard-error rule takes the simplest model within reach of the best", () => {
    const curve = [
      { degree: 1, mean: 0.5, se: 0.05 },
      { degree: 2, mean: 0.22, se: 0.04 },
      { degree: 3, mean: 0.2, se: 0.03 },
      { degree: 4, mean: Number.NaN, se: 0 },
    ];
    expect(oneStandardError(curve)).toEqual({ best: 3, simplest: 2 });
  });
});

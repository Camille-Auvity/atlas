import { describe, expect, test } from "vitest";
import {
  ballBoundary,
  design,
  fitElasticNet,
  fitRidge,
  makeCurveData,
  penaltyValue,
  POWERS,
  regularizationPath,
} from "./penalized";

const data = makeCurveData(4);
const d = design(data.train, POWERS);
const lambdas = Array.from({ length: 41 }, (_, i) => 10 ** (-4 + (4.5 * i) / 40));

// Standardized features rebuilt from the data, to check optimality from the
// course objectives rather than from the matrices the solver itself uses.
const Z = data.train.map((p) => POWERS.map((k, j) => (p.x ** k - d.mu[j]) / d.sd[j]));
const y = data.train.map((p) => p.y - d.yMean);
const residuals = (w: number[]) => y.map((yi, i) => yi - Z[i].reduce((s, z, j) => s + z * w[j], 0));
const correlation = (w: number[], j: number) => residuals(w).reduce((s, r, i) => s + Z[i][j] * r, 0);

test("ridge cancels the gradient of ‖y − Zw‖² + λ‖w‖²", () => {
  for (const lambda of [0.01, 1, 100]) {
    const w = fitRidge(d, lambda);
    w.forEach((wj, j) => expect(correlation(w, j)).toBeCloseTo(lambda * wj, 6));
  }
});

describe("fitElasticNet", () => {
  test.each([
    ["lasso", 1],
    ["elastic net", 0.5],
    ["ridge end", 0],
  ])("%s satisfies its optimality conditions across the path", (_, alpha) => {
    const weights = regularizationPath(d, { kind: "elastic", alpha: alpha as number }, lambdas);
    lambdas.forEach((lambda, i) => {
      const w = weights[i];
      w.forEach((wj, j) => {
        const pull = correlation(w, j) / data.train.length - lambda * (1 - (alpha as number)) * wj;
        const l1 = lambda * (alpha as number);
        if (wj === 0) expect(Math.abs(pull)).toBeLessThan(l1 + 1e-4);
        else expect(Math.abs(pull - l1 * Math.sign(wj))).toBeLessThan(1e-4);
      });
    });
  });

  test("lasso zeroes coefficients exactly, ridge never does", () => {
    expect(fitElasticNet(d, 0.02, 1).filter((v) => v === 0).length).toBeGreaterThan(3);
    expect(fitRidge(d, 1).filter((v) => v === 0).length).toBe(0);
  });

  test("a very strong lasso penalty removes every coefficient", () => {
    expect(fitElasticNet(d, 3, 1).every((v) => v === 0)).toBe(true);
  });
});

test("ballBoundary lies on the level set of the penalty", () => {
  for (const alpha of [0, 0.5, 1]) {
    const level = penaltyValue([0.8, -0.3], alpha);
    for (const point of ballBoundary(level, alpha, 16)) expect(penaltyValue(point, alpha)).toBeCloseTo(level, 9);
  }
});

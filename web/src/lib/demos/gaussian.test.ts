import { describe, expect, test } from "vitest";
import { backward, cholesky, covariance, fitGp, forward, GRID, predictGp, sampleCurves, turns, type Hyper } from "./gaussian";

const H: Hyper = { length: 0.8, amplitude: 1, noise: 0.2 };

describe("the linear algebra", () => {
  test("the Cholesky factor multiplies back to the matrix, and the two solves invert it", () => {
    const A = [[4, 2, 0.6], [2, 5, 1], [0.6, 1, 3]];
    const L = cholesky(A);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) expect(L[i].reduce((t, v, k) => t + v * L[j][k], 0)).toBeCloseTo(A[i][j], 10);
    const b = [1, -2, 3];
    const x = backward(L, forward(L, b));
    for (let i = 0; i < 3; i++) expect(A[i].reduce((t, v, k) => t + v * x[k], 0)).toBeCloseTo(b[i], 10);
  });
  test("the covariance is the amplitude squared at a distance of 0 and falls with the distance", () => {
    expect(covariance({ ...H, amplitude: 2 }, 1, 1)).toBe(4);
    expect(covariance(H, 0, 0.8)).toBeCloseTo(Math.exp(-0.5), 12);
    expect(covariance(H, 0, 3)).toBeLessThan(covariance(H, 0, 1));
  });
});

describe("the process", () => {
  const xs = [0.5, 1, 1.5, 3.5];
  const ys = [0.4, 0.8, 0.5, -0.6];
  test("with no point, it is the prior: a mean of 0 and the spread of the amplitude, everywhere", () => {
    const gp = fitGp([], [], H);
    const p = predictGp(gp, [0, 3, 6]);
    expect(p.mean).toEqual([0, 0, 0]);
    expect(p.variance.every((v) => Math.abs(v - 1) < 1e-12)).toBe(true);
    expect(gp.logEvidence).toBe(0);
  });
  test("with points, the mean goes near them, the spread falls on them and grows back far from them, to the prior", () => {
    const gp = fitGp(xs, ys, H);
    const p = predictGp(gp, [1, 2.5, 6, 20]);
    expect(Math.abs(p.mean[0] - 0.8)).toBeLessThan(0.15);
    expect(p.spread[0]).toBeLessThan(0.3);
    expect(p.spread[1]).toBeGreaterThan(p.spread[0]);
    expect(p.spread[2]).toBeGreaterThan(p.spread[1]);
    expect(p.variance[3]).toBeCloseTo(1, 6);
    expect(p.mean[3]).toBeCloseTo(0, 6);
  });
  test("the variance of the curve is never above the prior, and the spread of a new output adds the noise", () => {
    const gp = fitGp(xs, ys, H);
    const p = predictGp(gp, GRID);
    expect(Math.max(...p.variance)).toBeLessThanOrEqual(1 + 1e-9);
    expect(p.spread[10]).toBeCloseTo(Math.sqrt(p.variance[10] + 0.04), 12);
  });
  test("the evidence is the density of the points: one point, by hand", () => {
    const gp = fitGp([1], [0.5], H);
    const v = 1 + 0.04;
    expect(gp.logEvidence).toBeCloseTo(-0.5 * (0.25 / v) - 0.5 * Math.log(v) - 0.5 * Math.log(2 * Math.PI), 10);
  });
  test("the evidence favours the setting that generated the points over a too-short reach", () => {
    const f = (x: number) => Math.sin(1.5 * x);
    const x = Array.from({ length: 12 }, (_, i) => 0.4 + 0.35 * i);
    const y = x.map(f);
    expect(fitGp(x, y, H).logEvidence).toBeGreaterThan(fitGp(x, y, { ...H, length: 0.1 }).logEvidence);
  });
});

describe("the curves drawn from the process", () => {
  test("they are the same for a seed, and drawn from the prior they turn round more as the reach falls", () => {
    const prior = (length: number) => fitGp([], [], { ...H, length });
    expect(sampleCurves(prior(0.8), GRID, 3, 5)).toEqual(sampleCurves(prior(0.8), GRID, 3, 5));
    const average = (length: number) => sampleCurves(prior(length), GRID, 20, 7).reduce((t, c) => t + turns(c), 0) / 20;
    expect(average(0.4)).toBeGreaterThan(1.6 * average(0.8));
  });
  test("drawn after the points, they pass near them and spread out where nothing is known", () => {
    const gp = fitGp([1, 2], [0.5, -0.5], H);
    const curves = sampleCurves(gp, [1, 2, 5], 200, 3);
    const spread = (k: number) => Math.sqrt(curves.reduce((t, c) => t + (c[k] - predictGp(gp, [[1, 2, 5][k]]).mean[0]) ** 2, 0) / curves.length);
    expect(spread(0)).toBeLessThan(0.35);
    expect(spread(2)).toBeGreaterThan(0.8);
  });
});

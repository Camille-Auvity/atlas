import { describe, expect, test } from "vitest";
import { createRng, gaussian } from "../rng";
import {
  correlation, covariance, MATURITIES, pca, planePca, rateCloud, rebuild, rebuildError, standardizePlane, symmetricEigen, varianceAlong, yieldChanges, yieldLevels, scoreOf,
} from "./pca";

describe("symmetric eigen-decomposition", () => {
  test("solves M v = λ v with orthonormal vectors, largest first", () => {
    const rng = createRng(2);
    const rows = Array.from({ length: 40 }, () => Array.from({ length: 6 }, () => gaussian(rng)));
    const { cov } = covariance(rows);
    const { values, vectors } = symmetricEigen(cov);
    values.forEach((v, k) => {
      if (k) expect(v).toBeLessThanOrEqual(values[k - 1]);
      cov.forEach((row, i) => expect(row.reduce((t, m, j) => t + m * vectors[k][j], 0)).toBeCloseTo(v * vectors[k][i], 8));
      vectors.forEach((u, j) => expect(u.reduce((t, x, i) => t + x * vectors[k][i], 0)).toBeCloseTo(j === k ? 1 : 0, 8));
    });
  });
});

describe("two rates", () => {
  const plane = planePca(rateCloud());

  test("has the course's eigenvalues, angle and share", () => {
    expect(plane.big).toBeCloseTo(1343, 6);
    expect(plane.small).toBeCloseTo(171, 6);
    expect(plane.angle).toBeCloseTo(45, 6);
    expect(plane.share).toBeCloseTo(0.887, 3);
  });

  test("no direction keeps more variance than the first component", () => {
    for (let d = 0; d < 180; d += 5) expect(varianceAlong(plane, d)).toBeLessThanOrEqual(plane.big + 1e-9);
    expect(varianceAlong(plane, 135)).toBeCloseTo(plane.small, 6);
  });

  test("mixed units hand the first component to the largest numbers, standardizing undoes it", () => {
    const mixed = rateCloud().map(([a, b]) => [a / 100, b] as [number, number]);
    expect(planePca(mixed).angle).toBeCloseTo(90, 0);
    expect(planePca(standardizePlane(mixed)).angle).toBeCloseTo(45, 6);
  });
});

describe("yield curve", () => {
  const changes = yieldChanges(1);
  const model = pca(changes);

  test("three components carry about 99 % of the variance, in the course's proportions", () => {
    expect(model.shares[0]).toBeGreaterThan(0.86);
    expect(model.shares[0]).toBeLessThan(0.91);
    expect(model.shares[1]).toBeGreaterThan(0.06);
    expect(model.shares[0] + model.shares[1] + model.shares[2]).toBeGreaterThan(0.975);
  });

  test("they read as level, slope and curvature", () => {
    const [level, slope, curve] = model.vectors;
    expect(level.every((w) => w > 0)).toBe(true);
    expect(slope[0]).toBeLessThan(0);
    expect(slope[29]).toBeGreaterThan(0);
    expect(curve[8]).toBeGreaterThan(0);
    expect(curve[0]).toBeLessThan(0);
    expect(curve[29]).toBeLessThan(0);
  });

  test("all thirty components rebuild a month exactly, fewer ones less well", () => {
    rebuild(model, changes[7], MATURITIES.length).forEach((v, j) => expect(v).toBeCloseTo(changes[7][j], 6));
    expect(rebuildError(model, changes, 3)).toBeLessThan(rebuildError(model, changes, 1) / 2);
  });

  test("on levels the first component mostly tells the passing of time", () => {
    const levels = yieldLevels(changes);
    const onLevels = pca(levels);
    const time = levels.map((_, i) => i);
    expect(onLevels.shares[0]).toBeGreaterThan(0.94);
    expect(Math.abs(correlation(levels.map((r) => scoreOf(onLevels, r, 0)), time))).toBeGreaterThan(0.8);
    expect(Math.abs(correlation(changes.map((r) => scoreOf(model, r, 0)), time))).toBeLessThan(0.15);
  });

  test("weights learnt on one era rebuild another one worse", () => {
    const later = yieldChanges(2, 200, "new");
    expect(rebuildError(model, later, 3)).toBeGreaterThan(1.5 * rebuildError(pca(later), later, 3));
  });
});

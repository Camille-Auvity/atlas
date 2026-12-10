import { describe, expect, test } from "vitest";
import { createRng } from "../rng";
import { fitLine, lineAt } from "./linear";
import { coverage, DISPERSED, devianceOf, fitPoisson, fresh, poissonDraw, rateAt, sample, TRUE } from "./poisson";

describe("a Poisson draw", () => {
  test("its mean and its variance are both λ", () => {
    const rng = createRng(4);
    for (const lambda of [0.4, 3, 9]) {
      const draws = Array.from({ length: 20000 }, () => poissonDraw(rng, lambda));
      const mean = draws.reduce((s, v) => s + v, 0) / draws.length;
      const variance = draws.reduce((s, v) => s + (v - mean) * (v - mean), 0) / draws.length;
      expect(Math.abs(mean - lambda), `mean at ${lambda}`).toBeLessThan(0.05 * Math.max(1, lambda));
      expect(Math.abs(variance - lambda), `variance at ${lambda}`).toBeLessThan(0.12 * Math.max(1, lambda));
    }
  });

  test("it only gives whole numbers, never negative", () => {
    const rng = createRng(2);
    for (let i = 0; i < 2000; i++) {
      const k = poissonDraw(rng, 2.5);
      expect(Number.isInteger(k) && k >= 0).toBe(true);
    }
  });
});

describe("the fit by maximum likelihood", () => {
  const obs = sample(3, 60);

  test("at the solution the residuals add up to zero, alone and weighted by x", () => {
    const fit = fitPoisson(obs);
    expect(obs.reduce((s, o) => s + o.y - fit.f(o.x), 0)).toBeCloseTo(0, 6);
    expect(obs.reduce((s, o) => s + (o.y - fit.f(o.x)) * o.x, 0)).toBeCloseTo(0, 6);
  });

  test("no other pair of coefficients has a smaller deviance", () => {
    const fit = fitPoisson(obs);
    const rng = createRng(1);
    for (let k = 0; k < 300; k++) {
      const a = fit.a + 0.4 * (rng() - 0.5);
      const b = fit.b + 0.8 * (rng() - 0.5);
      expect(fit.deviance).toBeLessThanOrEqual(devianceOf(obs.map((o) => o.y), obs.map((o) => Math.exp(a + b * o.x))) + 1e-9);
    }
  });

  test("with many observations it finds the coefficients that made the data", () => {
    const fit = fitPoisson(sample(8, 4000));
    expect(Math.abs(fit.a - TRUE.a)).toBeLessThan(0.06);
    expect(Math.abs(fit.b - TRUE.b)).toBeLessThan(0.08);
  });

  test("the dispersion is about 1 for Poisson counts and clearly above 1 for overdispersed ones", () => {
    expect(Math.abs(fitPoisson(sample(8, 4000)).phi - 1)).toBeLessThan(0.1);
    expect(fitPoisson(sample(8, 4000, { noise: DISPERSED })).phi).toBeGreaterThan(1.8);
  });

  test("a rate multiplies by e^b for each unit of x", () => {
    const fit = fitPoisson(obs);
    expect(fit.f(0.5) / fit.f(0)).toBeCloseTo(Math.exp(fit.b * 0.5), 10);
    expect(rateAt(1) / rateAt(0)).toBeCloseTo(Math.exp(TRUE.b), 10);
  });

  test("the deviance is zero when the means are the counts", () => {
    expect(devianceOf([0, 2, 5], [0.0001, 2, 5])).toBeCloseTo(0.0002, 3);
  });
});

describe("a straight line on counts", () => {
  test("it predicts a negative count at the left edge, where the Poisson mean stays positive", () => {
    const obs = sample(3, 60);
    const line = fitLine(obs);
    expect(lineAt(line, -1.04)).toBeLessThan(0);
    expect(fitPoisson(obs).f(-1.04)).toBeGreaterThan(0);
  });

  test("on fresh counts the Poisson fit is closer than the line, and the spread of counts grows with their mean", () => {
    const train = sample(3, 60);
    const rows = fresh(3);
    const line = fitLine(train);
    const fit = fitPoisson(train);
    const mse = (f: (x: number) => number) => rows.reduce((s, o) => s + (o.y - f(o.x)) * (o.y - f(o.x)), 0) / rows.length;
    expect(mse(fit.f)).toBeLessThan(mse((x) => lineAt(line, x)));
    const left = rows.filter((o) => o.x < -0.3).map((o) => o.y);
    const right = rows.filter((o) => o.x > 0.3).map((o) => o.y);
    const sd = (v: number[]) => { const m = v.reduce((s, c) => s + c, 0) / v.length; return Math.sqrt(v.reduce((s, c) => s + (c - m) * (c - m), 0) / v.length); };
    expect(sd(right)).toBeGreaterThan(2 * sd(left));
  });
});

describe("exposure", () => {
  test("ignoring the observation time inflates the slope; an offset gives it back", () => {
    const obs = sample(8, 3000, { exposure: true });
    expect(fitPoisson(obs, false).b).toBeGreaterThan(TRUE.b + 0.4);
    expect(Math.abs(fitPoisson(obs, true).b - TRUE.b)).toBeLessThan(0.08);
  });
});

describe("the interval of the slope", () => {
  test("for Poisson counts it holds the truth about 95 times in 100", () => {
    expect(Math.abs(coverage(200, 60, {}, false) - 0.95)).toBeLessThan(0.05);
  });

  test("for overdispersed counts the classic one fails far too often, and the scaled one mostly holds", () => {
    expect(coverage(200, 60, { noise: DISPERSED }, false)).toBeLessThan(0.8);
    expect(coverage(200, 60, { noise: DISPERSED }, true)).toBeGreaterThan(0.88);
  });
});

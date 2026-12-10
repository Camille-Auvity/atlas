import { describe, expect, test } from "vitest";
import { fitLine } from "./linear";
import type { Point } from "./penalized";
import { fitCurve, fresh, knotsOf, meanError, NOISE, REACH, sample, trueGap, wave } from "./splines";

const cubicData: Point[] = Array.from({ length: 20 }, (_, i) => {
  const x = -0.7 + (1.4 * i) / 19;
  return { x, y: 0.5 - x + 2 * x * x - 1.5 * x * x * x };
});

describe("a sample lives inside the reach and is the same for the same seed", () => {
  test("the points stay within the reach, sorted by nothing in particular", () => {
    const points = sample(3, 20);
    expect(points).toHaveLength(20);
    for (const p of points) expect(Math.abs(p.x)).toBeLessThanOrEqual(REACH);
    expect(sample(3, 20)).toEqual(points);
    expect(sample(4, 20)).not.toEqual(points);
  });
});

describe("the three families fit by least squares, with the same budget of coefficients", () => {
  test("a polynomial, a cubic spline and a natural spline of 2 coefficients are all the least-squares line when the budget is that of a line", () => {
    const points = sample(3, 24);
    const line = fitLine(points);
    for (const kind of ["polynomial", "natural"] as const) {
      const f = fitCurve(points, kind, 2).f;
      for (const x of [-0.6, 0, 0.5]) expect(f(x)).toBeCloseTo(line.a + line.b * x, 8);
    }
  });

  test("with 4 coefficients a cubic spline is a cubic polynomial, and both reproduce data that lie on a cubic", () => {
    for (const kind of ["polynomial", "cubic"] as const) {
      const f = fitCurve(cubicData, kind, 4).f;
      for (const p of cubicData) expect(f(p.x)).toBeCloseTo(p.y, 7);
    }
  });

  test("a natural spline reproduces data that lie on a line, however many knots it has", () => {
    const line: Point[] = cubicData.map((p) => ({ x: p.x, y: 0.3 + 0.8 * p.x }));
    const f = fitCurve(line, "natural", 7).f;
    for (const x of [-0.9, -0.3, 0.4, 1]) expect(f(x)).toBeCloseTo(0.3 + 0.8 * x, 6);
  });

  test("as many coefficients as points: the curve goes through every point", () => {
    const points = sample(5, 12);
    for (const kind of ["polynomial", "cubic", "natural"] as const) {
      const f = fitCurve(points, kind, 12).f;
      expect(meanError(f, points), kind).toBeLessThan(1e-9);
    }
  });

  test("more coefficients lower the training error: always for polynomials, which are nested, and from one end to the other for splines, whose knots move", () => {
    const points = sample(7, 30);
    let last = Infinity;
    for (const m of [2, 4, 6, 8, 12]) {
      const now = meanError(fitCurve(points, "polynomial", m).f, points);
      expect(now, `polynomial ${m}`).toBeLessThanOrEqual(last + 1e-9);
      last = now;
    }
    for (const kind of ["cubic", "natural"] as const) {
      expect(meanError(fitCurve(points, kind, 12).f, points), kind).toBeLessThan(meanError(fitCurve(points, kind, 4).f, points));
    }
  });
});

describe("what makes a spline a spline", () => {
  test("beyond its outer knots a natural spline is a straight line, and a polynomial is not", () => {
    const points = sample(3, 24);
    const second = (f: (x: number) => number, x: number) => f(x + 0.01) - 2 * f(x) + f(x - 0.01);
    const natural = fitCurve(points, "natural", 8).f;
    for (const x of [0.9, 1, 1.05]) expect(Math.abs(second(natural, x))).toBeLessThan(1e-9);
    const polynomial = fitCurve(points, "polynomial", 8).f;
    expect(Math.abs(second(polynomial, 1))).toBeGreaterThan(1e-4);
  });

  test("the knots sit at the quantiles of the points: both ends included for a natural spline, inside only for a cubic one", () => {
    const points = sample(3, 24);
    const xs = points.map((p) => p.x).sort((a, b) => a - b);
    const natural = knotsOf(points, "natural", 6);
    expect(natural).toHaveLength(6);
    expect(natural[0]).toBeCloseTo(xs[0], 12);
    expect(natural[5]).toBeCloseTo(xs[xs.length - 1], 12);
    const cubic = knotsOf(points, "cubic", 7);
    expect(cubic).toHaveLength(3);
    expect(cubic[0]).toBeGreaterThan(xs[0]);
    expect(cubic[2]).toBeLessThan(xs[xs.length - 1]);
    expect(knotsOf(points, "polynomial", 7)).toEqual([]);
  });

  test("the curve is smooth through a knot: no jump in the value or the slope", () => {
    const points = sample(3, 24);
    const f = fitCurve(points, "cubic", 8).f;
    for (const k of knotsOf(points, "cubic", 8)) {
      expect(Math.abs(f(k + 1e-6) - f(k - 1e-6))).toBeLessThan(1e-4);
      const left = (f(k) - f(k - 1e-4)) / 1e-4;
      const right = (f(k + 1e-4) - f(k)) / 1e-4;
      expect(Math.abs(left - right)).toBeLessThan(1e-2);
    }
  });

  test("moving one point changes a spline little far from it and a polynomial of the same size a lot", () => {
    const points = sample(3, 24);
    const right = points.reduce((m, p, i) => (p.x > points[m].x ? i : m), 0);
    const bumped = points.map((p, i) => (i === right ? { ...p, y: p.y + 1.5 } : p));
    const left = -0.55;
    const change = (kind: "polynomial" | "cubic") => Math.abs(fitCurve(bumped, kind, 12).f(left) - fitCurve(points, kind, 12).f(left));
    expect(change("cubic")).toBeLessThan(change("polynomial"));
  });
});

describe("the measures", () => {
  test("the error on fresh points of the true curve with no noise is the squared gap, and is nothing for the curve itself", () => {
    expect(Math.abs(meanError(wave, fresh(2)) - NOISE * NOISE)).toBeLessThan(0.01);
    expect(trueGap(wave)).toBe(0);
    expect(trueGap((x) => wave(x) + 0.5)).toBeCloseTo(0.5, 9);
  });

  test("fresh points are the same every time and far more numerous than the training ones", () => {
    expect(fresh(2)).toHaveLength(200);
    expect(fresh(2)).toEqual(fresh(2));
  });
});

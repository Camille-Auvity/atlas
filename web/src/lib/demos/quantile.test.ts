import { describe, expect, test } from "vitest";
import { createRng } from "../rng";
import { fitLine, lineAt, type Line } from "./linear";
import type { Point } from "./penalized";
import {
  bandShare, fitQuantile, fresh, normalQuantile, olsBand, pinball, pinballLoss, quantileBand, sample, sampleQuantile, spreadOfShare, thirdOf, trueLine,
} from "./quantile";

describe("the pinball loss", () => {
  test("it costs τ per unit when the point is above the line, 1 − τ when it is below", () => {
    expect(pinball(0.9, 2)).toBeCloseTo(1.8, 12);
    expect(pinball(0.9, -2)).toBeCloseTo(0.2, 12);
    expect(pinball(0.5, -2)).toBeCloseTo(1, 12);
    expect(pinball(0.5, 0)).toBe(0);
  });

  test("at τ = 1/2 it is half the absolute error", () => {
    const points = sample(3, 30);
    const line = { a: 0.1, b: 0.3 };
    const absolute = points.reduce((s, p) => s + Math.abs(p.y - lineAt(line, p.x)), 0) / points.length;
    expect(pinballLoss(points, line, 0.5)).toBeCloseTo(absolute / 2, 12);
  });
});

describe("a quantile of a list of numbers", () => {
  test("it is the value that makes the pinball loss smallest", () => {
    const values = [0.3, 1.2, -0.4, 2.2, 0.9, 0.1, 1.7, -1.1, 0.6, 1.4];
    for (const tau of [0.1, 0.5, 0.9]) {
      const q = sampleQuantile(values, tau);
      const loss = (c: number) => values.reduce((s, v) => s + pinball(tau, v - c), 0);
      for (let c = -1.5; c <= 2.5; c += 0.05) expect(loss(q), `tau ${tau}`).toBeLessThanOrEqual(loss(c) + 1e-9);
    }
  });
});

describe("the line of a quantile regression", () => {
  const points = sample(3, 60);

  test("no other line has a smaller pinball loss, and it goes through at least two points", () => {
    const rng = createRng(1);
    for (const tau of [0.1, 0.5, 0.9]) {
      const line = fitQuantile(points, tau);
      const best = pinballLoss(points, line, tau);
      for (let k = 0; k < 400; k++) {
        const other: Line = { a: line.a + 0.6 * (rng() - 0.5), b: line.b + 1.2 * (rng() - 0.5) };
        expect(best, `tau ${tau}`).toBeLessThanOrEqual(pinballLoss(points, other, tau) + 1e-9);
      }
      expect(points.filter((p) => Math.abs(p.y - lineAt(line, p.x)) < 1e-9).length).toBeGreaterThanOrEqual(2);
    }
  });

  test("about τ of the points lie on or under it", () => {
    for (const tau of [0.1, 0.5, 0.9]) {
      const line = fitQuantile(points, tau);
      const under = points.filter((p) => p.y <= lineAt(line, p.x) + 1e-9).length / points.length;
      expect(Math.abs(under - tau), `tau ${tau}`).toBeLessThanOrEqual(2 / points.length);
    }
  });

  test("data that lie on a line give that line, whatever τ", () => {
    const exact: Point[] = Array.from({ length: 12 }, (_, i) => ({ x: -1 + i / 6, y: 0.3 - 0.7 * (-1 + i / 6) }));
    for (const tau of [0.2, 0.5, 0.8]) {
      const line = fitQuantile(exact, tau);
      expect(line.a).toBeCloseTo(0.3, 9);
      expect(line.b).toBeCloseTo(-0.7, 9);
    }
  });

  test("scaling y scales the line, and the quantile lines do not cross inside the data", () => {
    const doubled = points.map((p) => ({ x: p.x, y: 2 * p.y }));
    expect(fitQuantile(doubled, 0.7).b).toBeCloseTo(2 * fitQuantile(points, 0.7).b, 9);
    const low = fitQuantile(points, 0.1);
    const high = fitQuantile(points, 0.9);
    for (const p of points) expect(lineAt(high, p.x)).toBeGreaterThan(lineAt(low, p.x));
  });

  test("the lines fan out when the noise grows: the 10–90 gap is larger on the right than on the left", () => {
    const low = fitQuantile(points, 0.1);
    const high = fitQuantile(points, 0.9);
    expect(lineAt(high, 0.9) - lineAt(low, 0.9)).toBeGreaterThan(2 * (lineAt(high, -0.9) - lineAt(low, -0.9)));
  });

  test("a few extreme points move the least squares slope far more than the median line", () => {
    const outliers = [{ x: 0.9, y: -3 }, { x: 0.95, y: -3.2 }, { x: 0.85, y: -2.8 }];
    const withThem = [...points, ...outliers];
    const mean = Math.abs(fitLine(withThem).b - fitLine(points).b);
    const median = Math.abs(fitQuantile(withThem, 0.5).b - fitQuantile(points, 0.5).b);
    expect(mean).toBeGreaterThan(3 * median);
  });
});

describe("the normal quantile and the true lines", () => {
  test("known values, and symmetry", () => {
    expect(normalQuantile(0.5)).toBeCloseTo(0, 9);
    expect(normalQuantile(0.975)).toBeCloseTo(1.959964, 4);
    expect(normalQuantile(0.9)).toBeCloseTo(1.281552, 4);
    expect(normalQuantile(0.1)).toBeCloseTo(-normalQuantile(0.9), 9);
    expect(normalQuantile(0.001)).toBeCloseTo(-3.090232, 3);
  });

  test("a share τ of fresh points lies under the true line of quantile τ, in every third", () => {
    const points = fresh(3);
    for (const tau of [0.1, 0.5, 0.9]) {
      const line = trueLine(tau);
      for (const third of [0, 1, 2]) {
        const inThird = points.filter((p) => thirdOf(p.x) === third);
        const under = inThird.filter((p) => p.y <= lineAt(line, p.x)).length / inThird.length;
        expect(Math.abs(under - tau), `tau ${tau} third ${third}`).toBeLessThan(0.06);
      }
    }
  });
});

describe("a band, and the share of fresh points it holds", () => {
  const train = sample(3, 120);
  const test_ = fresh(3);

  test("the quantile band holds about 80 % in every third; the constant-width band does not", () => {
    const quantile = quantileBand(train, 0.1);
    const ols = olsBand(train, 0.1);
    for (const third of [0, 1, 2] as const) expect(Math.abs(bandShare(quantile, test_, third) - 0.8), `third ${third}`).toBeLessThan(0.1);
    expect(bandShare(ols, test_, 0)).toBeGreaterThan(0.9);
    expect(bandShare(ols, test_, 2)).toBeLessThan(0.7);
  });

  test("the constant-width band holds about 80 % overall in its training points", () => {
    const ols = olsBand(train, 0.1);
    const inside = train.filter((p) => p.y >= lineAt(ols.low, p.x) && p.y <= lineAt(ols.high, p.x)).length / train.length;
    expect(Math.abs(inside - 0.8)).toBeLessThan(0.02);
  });
});

describe("how much a share of points under a quantile line varies from one sample to the next", () => {
  test("with few points it varies much more than with many", () => {
    const few = spreadOfShare(0.95, 20, 30);
    const many = spreadOfShare(0.95, 120, 30);
    expect(few.high - few.low).toBeGreaterThan(1.5 * (many.high - many.low));
    expect(few.mean).toBeGreaterThan(0.85);
    expect(few.mean).toBeLessThan(1);
  });
});

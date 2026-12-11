import { describe, expect, test } from "vitest";
import { boost, curvePoints, errorsByRound, predictAt, treeValue } from "./boosting";
import { bestRound, gradientBoost, gradientOf, GRID, HUBER, leafOf, lossOf, median, stopRound, wildPoints } from "./gradient";

describe("losses and their gradients", () => {
  test("the squared gradient is the residual, the absolute one its sign, the Huber one the residual clipped at delta", () => {
    expect(gradientOf("squared", 2.5)).toBe(2.5);
    expect(gradientOf("absolute", 2.5)).toBe(1);
    expect(gradientOf("absolute", -0.1)).toBe(-1);
    expect(gradientOf("absolute", 0)).toBe(0);
    expect(gradientOf("huber", 0.2)).toBe(0.2);
    expect(gradientOf("huber", 3)).toBe(HUBER);
    expect(gradientOf("huber", -3)).toBe(-HUBER);
  });
  test("each gradient is minus the slope of its loss", () => {
    const h = 1e-6;
    for (const loss of ["squared", "absolute", "huber"] as const) {
      for (const r of [-2, -0.3, 0.2, 1.7]) {
        const slope = (lossOf(loss, r + h) - lossOf(loss, r - h)) / (2 * h);
        expect(gradientOf(loss, r), `${loss} ${r}`).toBeCloseTo(slope, 4);
      }
    }
  });
  test("the best constant is the mean for the square, the median for the absolute loss", () => {
    const r = [0, 0.1, 0.2, 0.3, 10];
    expect(leafOf("squared", r)).toBeCloseTo(2.12, 10);
    expect(leafOf("absolute", r)).toBe(0.2);
    expect(median([3, 1, 2, 10])).toBe(2.5);
    // Huber: the median plus the mean of the residuals clipped around it.
    expect(leafOf("huber", r)).toBeCloseTo(0.2 + (-0.2 + -0.1 + 0 + 0.1 + HUBER) / 5, 10);
    expect(leafOf("huber", [])).toBe(0);
  });
});

describe("gradient boosting", () => {
  const train = curvePoints(3, 80);
  test("with the squared loss and no subsampling, it is the boosting of the Boosting fiche", () => {
    const a = gradientBoost(train, { loss: "squared", depth: 2, eta: 0.3, trees: 10, subsample: 1 });
    const b = boost(train, { depth: 2, eta: 0.3, lambda: 0, gamma: 0, trees: 10 });
    expect(a.base).toBeCloseTo(b.base, 12);
    for (const x of [0.05, 0.3, 0.52, 0.8, 0.97]) expect(predictAt(a, x)).toBeCloseTo(predictAt(b, x), 10);
  });
  test("it is deterministic, and a subsample changes the trees but not the base", () => {
    const options = { loss: "squared" as const, depth: 2, eta: 0.3, trees: 5, subsample: 0.5 };
    expect(gradientBoost(train, options)).toEqual(gradientBoost(train, options));
    const whole = gradientBoost(train, { ...options, subsample: 1 });
    expect(predictAt(gradientBoost(train, options), 0.4)).not.toBeCloseTo(predictAt(whole, 0.4), 6);
  });
  test("the absolute loss starts from the median and keeps a leaf at the median of its residuals", () => {
    const m = gradientBoost(train, { loss: "absolute", depth: 1, eta: 1, trees: 1, subsample: 1 });
    const ys = train.map((p) => p.y);
    expect(m.base).toBe(median(ys));
    const t = m.trees[0];
    const left = train.filter((p) => p.x <= t.split!.threshold).map((p) => p.y - m.base);
    expect(t.split!.left.value).toBeCloseTo(median(left), 12);
    expect(treeValue(t, 0)).toBeCloseTo(median(left), 12);
  });
  test("the error falls with the first trees, for each loss, on clean points", () => {
    for (const loss of ["squared", "absolute", "huber"] as const) {
      const m = gradientBoost(train, { loss, depth: 2, eta: 0.1, trees: 40, subsample: 1 });
      const e = errorsByRound(m, train, GRID).map((x) => x.test);
      expect(e[40], loss).toBeLessThan(0.5 * e[0]);
    }
  });
});

describe("wild points", () => {
  test("a share of the points is pushed by 3, mostly upwards, and the clean version has the same x and noise", () => {
    const wild = wildPoints(3, 80, 0.08);
    const clean = wildPoints(3, 80, 0);
    const moved = wild.map((p, i) => p.y - clean[i].y).filter((d) => Math.abs(d) > 1);
    expect(moved.length).toBeGreaterThanOrEqual(3);
    expect(moved.length).toBeLessThanOrEqual(12);
    expect(moved.every((d) => Math.abs(Math.abs(d) - 3) < 1e-9)).toBe(true);
    expect(moved.filter((d) => d > 0).length).toBeGreaterThan(moved.filter((d) => d < 0).length);
    expect(wild.map((p) => p.x)).toEqual(clean.map((p) => p.x));
  });
  test("the squared loss is dragged away by them, the absolute loss hardly", () => {
    const train = wildPoints(3, 80, 0.08);
    const distance = (loss: "squared" | "absolute") => errorsByRound(gradientBoost(train, { loss, depth: 2, eta: 0.1, trees: 100, subsample: 1 }), train, GRID)[100].test;
    expect(distance("squared")).toBeGreaterThan(0.3);
    expect(distance("absolute")).toBeLessThan(0.1);
  });
});

describe("stopping", () => {
  const curve = [5, 4, 3, 2.5, 2.4, 2.45, 2.5, 2.3, 2.6, 2.7, 2.8, 3];
  test("no patience keeps every tree; a patience stops after that many rounds without progress", () => {
    expect(stopRound(curve, 0)).toBe(11);
    expect(stopRound(curve, 2)).toBe(6);
    // The dip at round 7 is not seen with a patience of 2, but a patience of 4 waits for it.
    expect(stopRound(curve, 4)).toBe(11);
    expect(stopRound([3, 2, 1], 5)).toBe(2);
  });
  test("the best round is the first lowest one", () => {
    expect(bestRound(curve)).toBe(7);
    expect(bestRound([2, 1, 1, 3])).toBe(1);
  });
});

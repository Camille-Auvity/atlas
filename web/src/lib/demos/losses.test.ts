import { describe, expect, test } from "vitest";
import type { Point } from "./penalized";
import {
  fitBoundary, fitRobust, follow, marginLoss, marginPush, probabilityLoss, probabilitySlope, residualLoss, residualPull, totalLoss, wrongSide,
  type RegressionLoss,
} from "./losses";

const LOSSES: RegressionLoss[] = ["squared", "absolute", "huber"];
/** Five points exactly on y = 1 + 2x. */
const STRAIGHT: Point[] = [-1, -0.5, 0, 0.5, 1].map((x) => ({ x, y: 1 + 2 * x }));
const NOISY: Point[] = [
  { x: -0.9, y: -0.62 }, { x: -0.6, y: -0.21 }, { x: -0.4, y: -0.18 }, { x: -0.1, y: 0.2 },
  { x: 0.1, y: 0.18 }, { x: 0.35, y: 0.55 }, { x: 0.6, y: 0.62 }, { x: 0.9, y: -1.4 },
];

describe("the losses of a miss", () => {
  test("squared, absolute and Huber on a small and on a large miss", () => {
    expect(residualLoss("squared", 0.5, 1)).toBe(0.25);
    expect(residualLoss("squared", -3, 1)).toBe(9);
    expect(residualLoss("absolute", -3, 1)).toBe(3);
    // Huber squares up to its threshold, then goes on in a straight line.
    expect(residualLoss("huber", 0.5, 1)).toBe(0.25);
    expect(residualLoss("huber", -3, 1)).toBe(5);
    expect(residualLoss("huber", 1.000001, 1)).toBeCloseTo(residualLoss("huber", 0.999999, 1), 5);
  });

  test("the pull of a point grows without end with the square, never with the two others", () => {
    expect(residualPull("squared", 3, 1)).toBe(6);
    expect(residualPull("squared", 30, 1)).toBe(60);
    expect(residualPull("absolute", 30, 1)).toBe(1);
    expect(residualPull("absolute", -0.1, 1)).toBe(-1);
    expect(residualPull("huber", 30, 1)).toBe(2);
    expect(residualPull("huber", -0.5, 1)).toBe(-1);
    expect(residualPull("absolute", 0, 1)).toBe(0);
  });
});

describe("the line each loss chooses", () => {
  test("on points exactly on a line, all three find it", () => {
    for (const loss of LOSSES) {
      const line = fitRobust(STRAIGHT, loss, 0.2);
      expect(line.a, loss).toBeCloseTo(1, 8);
      expect(line.b, loss).toBeCloseTo(2, 8);
    }
  });

  test("no line near the one found does better under the same loss", () => {
    for (const loss of LOSSES) {
      const line = fitRobust(NOISY, loss, 0.2);
      const least = totalLoss(NOISY, line, loss, 0.2);
      for (const [da, db] of [[0.01, 0], [-0.01, 0], [0, 0.01], [0, -0.01], [0.01, -0.01], [-0.01, 0.01]]) {
        expect(totalLoss(NOISY, { a: line.a + da, b: line.b + db }, loss, 0.2), `${loss} ${da} ${db}`).toBeGreaterThanOrEqual(least - 1e-9);
      }
    }
  });

  test("the absolute line passes through two of the points", () => {
    const line = fitRobust(NOISY, "absolute", 0.2);
    expect(NOISY.filter((p) => Math.abs(p.y - line.a - line.b * p.x) < 1e-9).length).toBeGreaterThanOrEqual(2);
  });

  test("one wrong answer moves the squared line far more than the two others", () => {
    const without = NOISY.slice(0, -1);
    const moved = (loss: RegressionLoss) => Math.abs(fitRobust(NOISY, loss, 0.2).b - fitRobust(without, loss, 0.2).b);
    expect(moved("squared")).toBeGreaterThan(0.5);
    expect(moved("absolute")).toBeLessThan(0.1);
    expect(moved("huber")).toBeLessThan(0.2);
  });

  test("a wide Huber threshold gives least squares, a narrow one nearly the absolute line", () => {
    expect(fitRobust(NOISY, "huber", 50).b).toBeCloseTo(fitRobust(NOISY, "squared", 50).b, 8);
    expect(Math.abs(fitRobust(NOISY, "huber", 0.01).b - fitRobust(NOISY, "absolute", 0.01).b)).toBeLessThan(0.05);
  });

  test("none of the three is safe from a point alone far away along x", () => {
    const data = [...NOISY.slice(0, -1), { x: 12, y: -6 }];
    for (const loss of LOSSES) expect(fitRobust(data, loss, 0.2).b, loss).toBeLessThan(0);
  });
});

describe("the losses of a margin", () => {
  test("wrong, barely right, well right", () => {
    expect([-1, 0.5, 2].map((m) => marginLoss("zeroOne", m))).toEqual([1, 0, 0]);
    expect([-1, 0.5, 2].map((m) => marginLoss("hinge", m))).toEqual([2, 0.5, 0]);
    expect([-1, 0.5, 2].map((m) => marginLoss("squared", m))).toEqual([4, 0.25, 1]);
    expect(marginLoss("logistic", 0)).toBeCloseTo(Math.LN2, 12);
    expect(marginLoss("logistic", -1)).toBeCloseTo(1.3133, 4);
    expect(marginLoss("zeroOne", 0)).toBe(1);
    expect(marginLoss("logistic", -800)).toBeCloseTo(800, 6);
  });

  test("the push is minus the slope: the square pulls back a point that is more than right", () => {
    expect(marginPush("zeroOne", -1)).toBe(0);
    expect(marginPush("hinge", 0.5)).toBe(1);
    expect(marginPush("hinge", 2)).toBe(0);
    expect(marginPush("squared", 3)).toBe(-4);
    expect(marginPush("logistic", 0)).toBeCloseTo(0.5, 12);
    for (const loss of ["logistic", "squared"] as const) {
      expect(marginPush(loss, 0.3)).toBeCloseTo(-(marginLoss(loss, 0.3001) - marginLoss(loss, 0.2999)) / 0.0002, 6);
    }
  });
});

describe("a probability for an answer that is yes", () => {
  test("at an even chance, ln 2 and a quarter", () => {
    expect(probabilityLoss("cross", 0)).toBeCloseTo(Math.LN2, 12);
    expect(probabilityLoss("squared", 0)).toBeCloseTo(0.25, 12);
  });

  test("the slopes are those of the losses", () => {
    for (const loss of ["cross", "squared"] as const) {
      for (const z of [-3, 0, 1.5]) {
        expect(probabilitySlope(loss, z)).toBeCloseTo((probabilityLoss(loss, z + 1e-5) - probabilityLoss(loss, z - 1e-5)) / 2e-5, 6);
      }
    }
  });

  test("sure and wrong, the cross-entropy still pushes fully, the square hardly at all", () => {
    expect(probabilitySlope("cross", -8)).toBeCloseTo(-1, 3);
    expect(Math.abs(probabilitySlope("squared", -8))).toBeLessThan(0.001);
  });

  test("each step goes down the slope", () => {
    const path = follow("cross", -3, 0.5, 4);
    expect(path).toHaveLength(5);
    expect(path[0]).toBe(-3);
    expect(path[1]).toBeCloseTo(-3 - 0.5 * probabilitySlope("cross", -3), 12);
    for (let i = 1; i < path.length; i++) expect(path[i]).toBeGreaterThan(path[i - 1]);
  });
});

describe("a boundary on one variable", () => {
  // Two classes that overlap a little around zero.
  const MIXED: Point[] = [
    ...[-1.4, -1.1, -0.8, -0.6, -0.3, 0.2].map((x) => ({ x, y: -1 })),
    ...[-0.2, 0.3, 0.6, 0.8, 1.1, 1.4].map((x) => ({ x, y: 1 })),
  ];
  const KINDS = ["squared", "logistic", "hinge"] as const;

  test("on two mirrored classes, every loss cuts in the middle", () => {
    for (const loss of KINDS) {
      const { a, b } = fitBoundary(MIXED, loss);
      expect(b, loss).toBeGreaterThan(0);
      expect(-a / b, loss).toBeCloseTo(0, 2);
    }
  });

  test("the logistic scores are those of the maximum of likelihood: no slope is left", () => {
    const { a, b } = fitBoundary(MIXED, "logistic");
    const slope = (weight: (p: Point) => number) => MIXED.reduce((t, p) => t - marginPush("logistic", p.y * (a + b * p.x)) * p.y * weight(p), 0);
    expect(slope(() => 1)).toBeCloseTo(0, 8);
    expect(slope((p) => p.x)).toBeCloseTo(0, 8);
  });

  test("the hinge line is a minimum of the hinge itself, with no penalty added", () => {
    const LOPSIDED: Point[] = [
      ...[-1.25, -0.8, -0.42, -0.2, 0.02].map((x) => ({ x, y: -1 })),
      ...[-0.12, -0.01, 0.17, 0.6, 1.2, 4].map((x) => ({ x, y: 1 })),
    ];
    for (const data of [MIXED, LOPSIDED]) {
      const line = fitBoundary(data, "hinge");
      const spent = (a: number, b: number) => data.reduce((t, p) => t + marginLoss("hinge", p.y * (a + b * p.x)), 0);
      const least = spent(line.a, line.b);
      for (const [da, db] of [[0.01, 0], [-0.01, 0], [0, 0.01], [0, -0.01], [0.01, 0.1], [-0.01, -0.1], [0.5, 4], [-0.5, -4]]) {
        expect(spent(line.a + da, line.b + db), `${da} ${db}`).toBeGreaterThanOrEqual(least - 1e-9);
      }
    }
  });

  test("the points on the wrong side of the score are counted", () => {
    expect(wrongSide(MIXED, { a: 0, b: 1 })).toEqual([5, 6]);
    expect(wrongSide(MIXED, { a: -10, b: 1 })).toHaveLength(6);
  });
});

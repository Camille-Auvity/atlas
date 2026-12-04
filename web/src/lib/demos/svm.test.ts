import { describe, expect, test } from "vitest";
import { sampleRows, type Row } from "./cart";
import { clouds, decision, fitSvm, marginWidth, svmError, type Kernel } from "./svm";

const linear: Kernel = { kind: "linear" };
const pair: Row[] = [{ x: [0, 0], y: 0 }, { x: [1, 0], y: 1 }];

describe("the support vector machine", () => {
  test("two points get the line halfway between them, with a margin as wide as their gap", () => {
    const model = fitSvm(pair, linear, 100);
    expect(model.w![0]).toBeCloseTo(2, 2);
    expect(model.w![1]).toBeCloseTo(0, 6);
    expect(model.b).toBeCloseTo(-1, 2);
    expect(marginWidth(model)).toBeCloseTo(1, 2);
    expect(model.support.map((s) => s.index)).toEqual([0, 1]);
  });

  test("a point far from the margin changes nothing, one inside it moves the line", () => {
    const far = fitSvm([...pair, { x: [3, 0], y: 1 }], linear, 100);
    expect(far.b).toBeCloseTo(-1, 2);
    expect(far.support.map((s) => s.index)).toEqual([0, 1]);
    const close = fitSvm([...pair, { x: [0.6, 0], y: 1 }], linear, 100);
    expect(marginWidth(close)).toBeCloseTo(0.6, 2);
    expect(close.support.map((s) => s.index)).toContain(2);
  });

  test("the solution meets the optimality conditions of the soft margin", () => {
    const rows = clouds(3, 80, 0.16, 0);
    const C = 1;
    const model = fitSvm(rows, linear, C);
    const alpha = new Map(model.support.map((s) => [s.index, s.alpha]));
    let balance = 0;
    rows.forEach((row, i) => {
      const sign = row.y === 1 ? 1 : -1;
      const a = alpha.get(i) ?? 0;
      const reached = sign * decision(model, row.x);
      balance += sign * a;
      if (a === 0) expect(reached).toBeGreaterThan(1 - 0.01);
      else if (a < C - 1e-8) expect(reached).toBeCloseTo(1, 1);
      else expect(reached).toBeLessThan(1 + 0.01);
    });
    expect(balance).toBeCloseTo(0, 8);
  });

  test("a straight boundary scores w·x + b", () => {
    const model = fitSvm(clouds(3, 60, 0.16, 0), linear, 1);
    expect(decision(model, [0.3, 0.8])).toBeCloseTo(model.w![0] * 0.3 + model.w![1] * 0.8 + model.b, 8);
  });

  test("a small C buys a wide margin and leans on many points", () => {
    const rows = clouds(3, 120, 0.16, 0);
    const supple = fitSvm(rows, linear, 0.05);
    const stiff = fitSvm(rows, linear, 50);
    expect(marginWidth(supple)).toBeGreaterThan(marginWidth(stiff));
    expect(supple.support.length).toBeGreaterThan(stiff.support.length);
  });

  test("clouds with a gap can be separated without a mistake", () => {
    const rows = clouds(1, 40, 0.1, 0.06);
    expect(rows.filter((r) => r.y === 1)).toHaveLength(20);
    for (const r of rows) {
      const across = (r.x[0] + r.x[1] - 1) / Math.SQRT2;
      expect(r.y === 1 ? across : -across).toBeGreaterThan(0.06);
      for (const v of r.x) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
    expect(svmError(fitSvm(rows, linear, 1000), rows)).toBe(0);
  });

  test("a straight line cannot cut out a disk, the two kernels can", () => {
    const train = sampleRows("disk", 5, 200).map((r) => ({ y: r.y, x: r.x.map((v) => (v - 0.5) / 0.29) }));
    const test_ = sampleRows("disk", 905, 600).map((r) => ({ y: r.y, x: r.x.map((v) => (v - 0.5) / 0.29) }));
    const error = (kernel: Kernel) => svmError(fitSvm(train, kernel, 1), test_);
    expect(error(linear)).toBeGreaterThan(0.25);
    expect(error({ kind: "poly" })).toBeLessThan(0.2);
    expect(error({ kind: "rbf", gamma: 0.5 })).toBeLessThan(0.2);
  });

  test("weighing the defaults more heavily makes the machine flag more clients", () => {
    const rows = [...clouds(7, 300, 0.16, 0).filter((r, i) => r.y === 0 || i % 8 === 1)];
    const flagged = (weight: number) => {
      const model = fitSvm(rows, linear, 0.1, weight);
      return rows.filter((r) => decision(model, r.x) > 0).length;
    };
    expect(flagged(10)).toBeGreaterThan(flagged(1));
  });
});

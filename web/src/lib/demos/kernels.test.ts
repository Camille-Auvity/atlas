import { describe, expect, test } from "vitest";
import { gram, KERNEL_DATA, kernelName, kernelValue, lift, liftedColumns, sampleShape, SHAPES, standardise } from "./kernels";
import { fitShape } from "./kernels";

describe("the lifted space of a polynomial kernel", () => {
  const a = [0.3, 0.8];
  const b = [0.6, 0.1];
  test("the dot product of two lifted points is exactly the kernel", () => {
    for (const degree of [1, 2, 3, 5]) {
      const la = lift(a, degree);
      const lb = lift(b, degree);
      const dot = la.reduce((t, c, i) => t + c.value * lb[i].value, 0);
      expect(dot, `degree ${degree}`).toBeCloseTo(kernelValue({ kind: "poly", degree }, a, b), 10);
    }
  });
  test("the number of columns is C(d + p, p): 6 for degree 2 on 2 columns, 21 for degree 5, 3003 for degree 5 on 10", () => {
    expect(liftedColumns(2, 2)).toBe(6);
    expect(liftedColumns(3, 2)).toBe(10);
    expect(liftedColumns(5, 2)).toBe(21);
    expect(liftedColumns(5, 10)).toBe(3003);
    expect(lift(a, 3)).toHaveLength(10);
    expect(lift(a, 5)).toHaveLength(21);
  });
  test("the columns are named by their product", () => {
    expect(lift(a, 2).map((c) => c.name)).toEqual(["1", "x₁", "x₂", "x₁²", "x₁x₂", "x₂²"]);
  });
});

describe("kernels", () => {
  test("the Gaussian kernel depends only on the distance, the linear one on where the points are", () => {
    const rbf = { kind: "rbf" as const, gamma: 3 };
    expect(kernelValue(rbf, [0.1, 0.1], [0.3, 0.1])).toBeCloseTo(kernelValue(rbf, [0.7, 0.8], [0.9, 0.8]), 12);
    expect(kernelValue(rbf, [0.2, 0.2], [0.2, 0.2])).toBe(1);
    const lin = { kind: "linear" as const };
    expect(kernelValue(lin, [0.1, 0.1], [0.3, 0.1])).toBeLessThan(kernelValue(lin, [0.7, 0.8], [0.9, 0.8]));
  });
  test("the Gram matrix is symmetric, and the Gaussian one has ones on the diagonal", () => {
    const pts = [[0, 0], [0.5, 0.2], [0.9, 0.9]];
    const g = gram({ kind: "rbf", gamma: 2 }, pts);
    for (let i = 0; i < 3; i++) {
      expect(g[i][i]).toBe(1);
      for (let j = 0; j < 3; j++) expect(g[i][j]).toBeCloseTo(g[j][i], 12);
    }
  });
  test("a polynomial kernel of degree 2 is the default", () => {
    expect(kernelValue({ kind: "poly" }, [1, 2], [3, 4])).toBe(Math.pow(1 + 11, 2));
    expect(kernelName({ kind: "poly", degree: 5 })).toBe("poly5");
  });
});

describe("the shapes", () => {
  test("each has equal classes, stays in the unit square, and is the same every time", () => {
    for (const shape of SHAPES) {
      const rows = sampleShape(shape, KERNEL_DATA.seed, KERNEL_DATA.n);
      expect(rows).toHaveLength(KERNEL_DATA.n);
      expect(rows.filter((r) => r.y === 1)).toHaveLength(KERNEL_DATA.n / 2);
      expect(rows.every((r) => r.x.every((v) => v > 0 && v < 1))).toBe(true);
      expect(sampleShape(shape, KERNEL_DATA.seed, KERNEL_DATA.n)).toEqual(rows);
    }
  });
  test("no straight line separates the crossed corners, a Gaussian kernel does", () => {
    const train = sampleShape("xor", KERNEL_DATA.seed, KERNEL_DATA.n);
    const test_ = sampleShape("xor", 900, 1000);
    expect(fitShape(train, test_, { kind: "linear" }, 10).test).toBeGreaterThan(0.2);
    expect(fitShape(train, test_, { kind: "poly", degree: 2 }, 10).test).toBeLessThan(0.05);
    expect(fitShape(train, test_, { kind: "rbf", gamma: 3 }, 10).test).toBeLessThan(0.02);
  });
  test("a Gaussian kernel too wide leaves a ring almost straight", () => {
    const train = sampleShape("ring", KERNEL_DATA.seed, KERNEL_DATA.n);
    const test_ = sampleShape("ring", 900, 1000);
    expect(fitShape(train, test_, { kind: "rbf", gamma: 0.1 }, 10).test).toBeGreaterThan(0.2);
    expect(fitShape(train, test_, { kind: "rbf", gamma: 3 }, 10).test).toBeLessThan(0.02);
  });
});

describe("standardising", () => {
  test("each column gets a mean of 0 and a spread of 1, as the rows measure them", () => {
    const rows = sampleShape("moons", 1, 60).map((r) => ({ ...r, x: [r.x[0], r.x[1] * 100] }));
    const to = standardise(rows);
    const z = rows.map((r) => to(r.x));
    for (const j of [0, 1]) {
      const mean = z.reduce((t, p) => t + p[j], 0) / z.length;
      const spread = Math.sqrt(z.reduce((t, p) => t + (p[j] - mean) ** 2, 0) / z.length);
      expect(mean).toBeCloseTo(0, 10);
      expect(spread).toBeCloseTo(1, 10);
    }
  });
});

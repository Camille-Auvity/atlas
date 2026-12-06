import { describe, expect, test } from "vitest";
import { BASELINE, batch, borrowers, column, EXTREMES, fitWriting, methods, nearestError, quantile, TEST, TRAIN, WRITINGS } from "./scaling";

const column0 = (rows: { x: number[] }[]) => rows.map((r) => r.x[0]);
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const sd = (v: number[]) => Math.sqrt(mean(v.map((x) => (x - mean(v)) ** 2)));

describe("writing a column anew", () => {
  test("quantiles fall between the two nearest values", () => {
    expect(quantile([3, 1, 2, 4], 0.5)).toBe(2.5);
    expect(quantile([1, 2, 3], 0)).toBe(1);
    expect(quantile([1, 2, 3], 1)).toBe(3);
  });

  test("300 simulated clients learn from, 2 000 others test: an income in euros and a debt ratio", () => {
    expect([TRAIN.length, TEST.length]).toEqual([300, 2000]);
    expect(borrowers(3, 300)).toEqual(TRAIN);
    for (const r of TRAIN) {
      expect(r.x[0] % 100).toBe(0);
      expect(r.x[1]).toBeGreaterThanOrEqual(0.02);
      expect(r.x[1]).toBeLessThanOrEqual(0.9);
    }
    expect(BASELINE).toBeCloseTo(0.2835, 4);
  });

  test("standardised columns have mean 0 and spread 1; min-max ones run from 0 to 1; raw ones are untouched", () => {
    const z = column0(fitWriting(TRAIN, "zscore").write(TRAIN));
    expect(mean(z)).toBeCloseTo(0, 10);
    expect(sd(z)).toBeCloseTo(1, 10);
    const m = column0(fitWriting(TRAIN, "minmax").write(TRAIN));
    expect([Math.min(...m), Math.max(...m)]).toEqual([0, 1]);
    expect(fitWriting(TRAIN, "raw").write(TRAIN)).toEqual(TRAIN);
  });

  test("clipping cuts at the 1 % and 99 % marks of the training rows, then standardises what is left", () => {
    const found = fitWriting(TRAIN, "clipped");
    const [{ floor, ceiling }] = found.columns;
    expect(floor).toBe(quantile(column0(TRAIN), 0.01));
    expect(ceiling).toBe(quantile(column0(TRAIN), 0.99));
    const far = found.write([{ x: [10_000_000, 0.4], y: 0 }])[0].x[0];
    expect(far).toBe(found.write([{ x: [ceiling, 0.4], y: 0 }])[0].x[0]);
  });

  test("the numbers of the training rows are applied to new rows as they are", () => {
    const found = fitWriting(TRAIN, "minmax");
    const top = Math.max(...column0(TRAIN));
    expect(found.write([{ x: [2 * top, 0.4], y: 0 }])[0].x[0]).toBeGreaterThan(1);
  });

  test("the three straight rewritings draw the same picture; only clipping changes it", () => {
    for (const extreme of EXTREMES) {
      const shares = (["raw", "zscore", "minmax"] as const).map((w) => column(w, extreme).share);
      expect(shares[1]).toBeCloseTo(shares[0], 10);
      expect(shares[2]).toBeCloseTo(shares[0], 10);
    }
    expect(column("zscore", 10_000_000).share).toBeLessThan(0.01);
    expect(column("clipped", 10_000_000).share).toBeGreaterThan(0.6);
  });

  test("one client far from all the others takes the axis", () => {
    const without = column("minmax", 0);
    expect(without.values).toHaveLength(300);
    expect(without.far).toBeNull();
    const far = column("minmax", 10_000_000);
    expect(far.values).toHaveLength(301);
    expect(far.far).toBe(1);
    expect(far.high).toBe(1);
    expect(far.typical).toBeLessThan(0.01);
  });

  test("the nearest neighbours, both columns written alike, pay for it unless the columns are clipped", () => {
    expect(WRITINGS.map((w) => nearestError(w, 0))).toEqual([0.2845, 0.17, 0.1665, 0.166]);
    expect(WRITINGS.map((w) => nearestError(w, 10_000_000))).toEqual([0.2845, 0.215, 0.225, 0.1685]);
  });
});

describe("who minds the unit", () => {
  test("neighbours and ridge do; the unpenalised line and the tree do not", () => {
    const euros = methods(1, false);
    expect(euros.errors).toEqual({ knn: 0.2845, ridge: 0.262, ols: 0.1615, tree: 0.1815 });
    expect(methods(1000, false).errors).toEqual(euros.errors);
    expect(methods(1_000_000, false).errors).toEqual({ knn: 0.169, ridge: 0.2835, ols: 0.1615, tree: 0.1815 });
    for (const unit of [1, 1000, 1_000_000] as const) expect(methods(unit, true).errors).toEqual({ knn: 0.17, ridge: 0.164, ols: 0.1615, tree: 0.1815 });
  });

  test("the weights are told per 10 000 euros and per 10 points of debt, whatever the unit", () => {
    const [income, debt] = methods(1, true).ols;
    expect(income).toBeCloseTo(-0.0927, 4);
    expect(debt).toBeCloseTo(0.2321, 4);
    for (const unit of [1000, 1_000_000] as const) {
      expect(methods(unit, false).ols[0]).toBeCloseTo(income, 8);
      expect(methods(unit, false).ols[1]).toBeCloseTo(debt, 8);
    }
    // In euros the penalty crushes the debt ratio; in millions it crushes the income too.
    expect(methods(1, false).ridge[0]).toBeCloseTo(-0.0908, 4);
    expect(methods(1, false).ridge[1]).toBeCloseTo(0.0529, 4);
    expect(methods(1_000_000, false).ridge[0]).toBeCloseTo(-0.0007, 4);
    expect(methods(1, true).ridge[1]).toBeCloseTo(0.2245, 4);
  });
});

describe("new clients, written with whose numbers", () => {
  const found = (rise: number, n: number, source: "train" | "own" | "both") => batch(rise, n, source);

  test("with the training numbers the announced defaults follow the true risk", () => {
    const f = found(0.1, 500, "train");
    expect(f.announced).toBeCloseTo(0.55, 3);
    expect(f.real).toBeCloseTo(0.538, 3);
    expect(f.observed).toBeCloseTo(0.518, 3);
  });

  test("with their own numbers the rise vanishes; mixed with the training rows, part of it does", () => {
    expect(found(0.1, 500, "own").announced).toBeCloseTo(0.276, 3);
    expect(found(0, 500, "own").announced).toBeCloseTo(0.276, 3);
    expect(found(0.1, 500, "both").announced).toBeCloseTo(0.358, 3);
    const seen = found(0.1, 500, "own").seen;
    expect(mean(seen)).toBeCloseTo(0, 10);
  });

  test("a client alone, written with their own numbers, becomes the average client", () => {
    const alone = found(0.1, 1, "own");
    expect(alone.seen).toEqual([0]);
    expect(alone.announced).toBeCloseTo(0.108, 3);
    expect(found(0.2, 1, "own").announced).toBe(alone.announced);
    expect(alone.real).toBeCloseTo(0.885, 3);
  });
});

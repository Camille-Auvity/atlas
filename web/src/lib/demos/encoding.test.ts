import { describe, expect, test } from "vitest";
import {
  CATEGORIES, columnsOf, communes, fit, MEANS, NOISE, ORDERS, rareEstimates, rowsOf, SCHEMES, shifted, targetEncoded, TEST_ROWS, TRAIN_COUNTS, TRAIN_ROWS, trial, UNSEEN, unseenTrial,
  type Scheme,
} from "./encoding";

const near = (a: number, b: number, digits = 6) => expect(a).toBeCloseTo(b, digits);
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

describe("the simulated sales", () => {
  test("six neighbourhoods, each with a true mean price, and a noise no model can remove", () => {
    expect(CATEGORIES).toHaveLength(6);
    expect(MEANS).toHaveLength(6);
    expect(NOISE).toBeGreaterThan(0);
  });

  test("a sample has the number of sales asked in each neighbourhood, and the same seed gives the same sample", () => {
    expect(TRAIN_ROWS).toHaveLength(TRAIN_COUNTS.reduce((a, b) => a + b, 0));
    for (const [k, n] of TRAIN_COUNTS.entries()) expect(TRAIN_ROWS.filter((r) => r.cat === k)).toHaveLength(n);
    expect(rowsOf(5, [3, 2, 1, 0, 0, 4])).toEqual(rowsOf(5, [3, 2, 1, 0, 0, 4]));
    expect(rowsOf(5, [3, 2, 1, 0, 0, 4])).not.toEqual(rowsOf(6, [3, 2, 1, 0, 0, 4]));
  });

  test("the prices in a neighbourhood centre on its true mean", () => {
    for (const k of CATEGORIES.keys()) near(mean(TEST_ROWS.filter((r) => r.cat === k).map((r) => r.price)), MEANS[k], -1);
  });
});

describe("the least-squares fit", () => {
  test("finds the line through points that lie on it, with full rank", () => {
    const f = fit([[1, 0], [1, 1], [1, 2], [1, 3]], [1, 3, 5, 7]);
    near(f.beta[0], 1);
    near(f.beta[1], 2);
    expect(f.rank).toBe(2);
  });

  test("a column that repeats the others leaves a rank short, and the predictions stay right", () => {
    const X = [[1, 1, 0], [1, 1, 0], [1, 0, 1], [1, 0, 1]];
    const y = [10, 12, 20, 22];
    const f = fit(X, y);
    expect(f.rank).toBe(2);
    X.forEach((row, i) => near(row.reduce((t, v, j) => t + v * f.beta[j], 0), [11, 11, 21, 21][i], 6));
  });
});

describe("the ways of writing a neighbourhood", () => {
  test("codes: one column of integers, in the order chosen, and the constant", () => {
    const cols = columnsOf("codes", "alphabetical");
    expect(cols.names).toEqual(["constante", "code du quartier"]);
    expect(cols.row(3)).toEqual([1, 3]);
    expect(columnsOf("codes", "price").row(2)[1]).toBe([...CATEGORIES.keys()].sort((a, b) => MEANS[a] - MEANS[b]).indexOf(2));
  });

  test("the orders are permutations of the codes", () => {
    for (const order of ORDERS) expect([...CATEGORIES.keys()].map((k) => columnsOf("codes", order).row(k)[1]).sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });

  test("one column per neighbourhood: one 1 in each row, no constant", () => {
    const cols = columnsOf("onehot");
    expect(cols.names).toHaveLength(6);
    expect(cols.row(2)).toEqual([0, 0, 1, 0, 0, 0]);
  });

  test("one column fewer plus a constant: the first neighbourhood is the reference", () => {
    const cols = columnsOf("drop");
    expect(cols.names).toHaveLength(6);
    expect(cols.row(0)).toEqual([1, 0, 0, 0, 0, 0]);
    expect(cols.row(3)).toEqual([1, 0, 0, 1, 0, 0]);
  });

  test("every column and a constant: the rows add up to the constant, the dummy variable trap", () => {
    const cols = columnsOf("trap");
    expect(cols.names).toHaveLength(7);
    expect(cols.row(4)).toEqual([1, 0, 0, 0, 0, 1, 0]);
    for (const k of CATEGORIES.keys()) expect(cols.row(k).slice(1).reduce((a, b) => a + b, 0)).toBe(1);
  });
});

describe("a trial: write the neighbourhood, fit, then judge on 600 new sales", () => {
  test("a model that sees the neighbourhood as a number cannot follow prices that do not rise with it", () => {
    const codes = trial("codes", "alphabetical");
    const hot = trial("onehot");
    expect(codes.test).toBeGreaterThan(hot.test * 2);
    // One column per neighbourhood is close to the best any model can do: the noise.
    expect(hot.test).toBeLessThan(NOISE * 1.2);
    expect(hot.test).toBeGreaterThan(NOISE * 0.9);
  });

  test("the three ways of writing the same neighbourhoods as columns make the same predictions", () => {
    const a = trial("onehot");
    for (const s of ["drop", "trap"] as Scheme[]) {
      const b = trial(s);
      near(b.test, a.test, 6);
      b.predicted.forEach((p, k) => near(p, a.predicted[k], 5));
    }
  });

  test("the trap: the coefficients can be moved at will, and the predictions do not change", () => {
    const trap = trial("trap");
    const moved = shifted(trap.beta, 80);
    const cols = columnsOf("trap");
    for (const k of CATEGORIES.keys()) near(cols.row(k).reduce((t, v, j) => t + v * moved[j], 0), trap.predicted[k], 6);
  });

  test("the trap loses a column of rank", () => {
    expect(trial("onehot").rank).toBe(6);
    expect(trial("drop").rank).toBe(6);
    expect(trial("trap").rank).toBe(6);
    expect(trial("codes").rank).toBe(2);
    expect(trial("trap").columns).toBe(7);
    expect(trial("drop").columns).toBe(6);
    expect(SCHEMES).toEqual(["codes", "onehot", "drop", "trap"]);
  });

  test("ordering the codes by price helps, because the order then carries the prices", () => {
    expect(trial("codes", "price").test).toBeLessThan(trial("codes", "alphabetical").test);
    expect(trial("codes", "price").test).toBeGreaterThan(trial("onehot").test);
  });

  test("the prediction for each neighbourhood is its mean price in the training sales, with one column each", () => {
    const hot = trial("onehot");
    for (const k of CATEGORIES.keys()) near(hot.predicted[k], mean(TRAIN_ROWS.filter((r) => r.cat === k).map((r) => r.price)), 6);
  });
});

describe("a neighbourhood nobody has sold in yet", () => {
  test("zeros everywhere predict a price of nothing, the reference neighbourhood predicts its own, the shared mean predicts the average", () => {
    const zeros = unseenTrial("zeros");
    const reference = unseenTrial("reference");
    const overall = unseenTrial("overall");
    expect(zeros.said).toBeCloseTo(0, 6);
    expect(reference.said).toBeGreaterThan(zeros.said);
    near(overall.said, mean(TRAIN_ROWS.filter((r) => r.cat !== UNSEEN).map((r) => r.price)), 6);
    // Only the last is a guess one can defend; the first is nonsense.
    expect(overall.error).toBeLessThan(zeros.error);
    near(zeros.truth, MEANS[UNSEEN], -1);
  });
});

describe("a neighbourhood with a few sales", () => {
  test("its estimate is noisy when it has few sales, and settles when it has many", () => {
    expect(rareEstimates(2, 0).spread).toBeGreaterThan(rareEstimates(40, 0).spread * 2);
    expect(rareEstimates(2, 0).estimates).toHaveLength(30);
  });

  test("pulling it toward the average calms it, at the price of a bias", () => {
    const raw = rareEstimates(3, 0);
    const pulled = rareEstimates(3, 6);
    expect(pulled.spread).toBeLessThan(raw.spread);
    expect(Math.abs(pulled.bias)).toBeGreaterThan(Math.abs(raw.bias));
  });

  test("with many sales the pull is a mild bias and no gain", () => {
    expect(rareEstimates(40, 0).rmse).toBeLessThan(rareEstimates(40, 40).rmse);
  });
});

describe("a name that is nearly unique: the communes", () => {
  test("many communes, few sales in each, and a small true difference between them", () => {
    const { train, test } = communes();
    expect(new Set(train.map((r) => r.cat)).size).toBeGreaterThan(80);
    expect(train.length).toBeLessThan(test.length);
  });

  test("the mean price of the commune, taken with the sale itself, looks like a perfect feature and is not", () => {
    const naive = targetEncoded("naive", 0);
    expect(naive.train).toBeLessThan(naive.baseline * 0.7);
    // Nearly all of what the feature seems to explain was the sale's own price.
    expect(naive.test).toBeGreaterThan(naive.baseline * 0.95);
    expect(naive.test).toBeGreaterThan(naive.train * 1.5);
  });

  test("taking the mean from the other folds gives an honest feature: no worse than the constant", () => {
    const folds = targetEncoded("folds", 0);
    expect(folds.test).toBeLessThan(folds.baseline * 0.95);
    expect(folds.train).toBeGreaterThan(targetEncoded("naive", 0).train);
  });

  test("a mean pulled toward the average does better than the naive one", () => {
    expect(targetEncoded("smooth", 3).test).toBeLessThan(targetEncoded("naive", 0).test);
  });
});

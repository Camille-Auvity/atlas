import { afterEach, expect, test, vi } from "vitest";
import {
  BASES, bagged, blockDraw, blockSpread, correlation, distinct, drawTimes, FRESH, FULL, GRID, MONTHS, NOISE, error, fit, resample, sample, series,
  SETS, SLIDE_DRAWS, spread, TRAIN, trueSpread, truth, unseen,
} from "./bagging";

afterEach(() => vi.restoreAllMocks());

test("a bootstrap draw takes as many clients as the sample holds, with replacement", () => {
  const times = drawTimes(100, 0);
  expect(times).toHaveLength(100);
  expect(times.reduce((a, b) => a + b, 0)).toBe(100);
  expect(Math.max(...times)).toBeGreaterThan(1);
  expect(drawTimes(100, 0)).toEqual(times);
  expect(drawTimes(100, 1)).not.toEqual(times);
});

test("the spread of the bootstrap estimates comes close to the formula of a share", () => {
  const found = resample(500, 1000);
  expect(found.observed).toBeCloseTo(0.22, 3);
  expect(found.formula).toBeCloseTo(Math.sqrt((0.22 * 0.78) / 500), 10);
  expect(found.estimates).toHaveLength(1000);
  expect(Math.abs(found.spread / found.formula - 1)).toBeLessThan(0.1);
  // The estimate of one draw is the share of defaults among the clients drawn.
  expect(resample(20, 10).estimates[3]).toBeCloseTo(drawTimes(20, 3).reduce((s, k, i) => s + k * resample(20, 10).sample[i], 0) / 20, 12);
});

test("a draw misses a little more than a third of the sample", () => {
  expect(unseen(6)).toBeCloseTo((5 / 6) ** 6, 12);
  expect(unseen(2000)).toBeCloseTo(0.3678, 3);
});

test("the four draws of the slides leave out the houses the slides name", () => {
  expect(SLIDE_DRAWS.map((d) => [d.drawn, d.missed])).toEqual([
    ["A, A, C, D, F, F", "B, E"], ["B, C, C, D, E, E", "A, F"], ["A, B, B, D, E, F", "C"], ["A, C, D, D, E, F", "B"],
  ]);
});

test("the points follow the curve with noise, the same at every visit", () => {
  expect(TRAIN).toHaveLength(60);
  expect(FRESH).toHaveLength(1000);
  expect(sample(1, 60)).toEqual(TRAIN);
  expect(error(truth)).toBeGreaterThan(0.8 * NOISE * NOISE);
  expect(error(truth)).toBeLessThan(1.2 * NOISE * NOISE);
});

test("averaging deep trees lowers the error on new points, averaging lines changes nothing", () => {
  const deep = error(fit(TRAIN, FULL));
  expect(deep).toBeCloseTo(0.19, 3);
  expect(error(bagged(FULL, 100).value)).toBeCloseTo(0.133, 3);
  const line = error(fit(TRAIN, "line"));
  expect(Math.abs(error(bagged("line", 100).value) / line - 1)).toBeLessThan(0.02);
  expect(BASES).toEqual(["line", 1, 3, 6, FULL]);
  // The first trees of a larger bag are those of a smaller one.
  expect(bagged(FULL, 5).models).toEqual(bagged(FULL, 100).models.slice(0, 5));
});

test("drawn without replacement, the whole sample gives the same tree every time", () => {
  const copies = bagged(FULL, 100, { replace: false, share: 1 });
  expect(distinct(copies.models)).toBe(1);
  expect(error(copies.value)).toBeCloseTo(error(fit(TRAIN, FULL)), 10);
  expect(correlation(copies.models)).toBeCloseTo(1, 6);
  const halves = bagged(FULL, 100, { replace: false, share: 0.5 });
  expect(distinct(halves.models)).toBe(100);
  expect(correlation(halves.models)).toBeLessThan(0.9);
  expect(error(halves.value)).toBeLessThan(0.8 * error(fit(TRAIN, FULL)));
});

test("over many samples, bagging deep trees removes variance and leaves bias small", () => {
  const one = spread(FULL, 1);
  const many = spread(FULL, 50);
  expect(SETS).toBe(200);
  expect(one.curves).toHaveLength(SETS);
  expect(one.curves[0]).toHaveLength(GRID.length);
  expect(many.variance).toBeLessThan(0.6 * one.variance);
  // The mean of the curves still carries some of their chance, which is taken off:
  // without that, a deep tree would show 0,0012 of squared bias instead of about 0,0006.
  const raw = GRID.reduce((s, x, k) => s + (one.centre[k] - truth(x)) * (one.centre[k] - truth(x)), 0) / GRID.length;
  expect(one.bias2).toBeCloseTo(raw - one.variance / (SETS - 1), 12);
  expect(one.bias2).toBeLessThan(0.001);
  // Averaging raises the squared bias of a deep tree a little: it stays tiny.
  expect(many.bias2).toBeGreaterThan(one.bias2);
  expect(many.bias2).toBeLessThan(0.003);
  // A stump is biased, and stays so once averaged.
  expect(spread(1, 50).bias2).toBeGreaterThan(0.04);
  expect(spread(1, 50).bias2).toBeGreaterThan(0.8 * spread(1, 1).bias2);
  expect(spread("line", 50).variance).toBeGreaterThan(0.9 * spread("line", 1).variance);
});

test("drawn one by one, months with a memory announce far too small a spread", () => {
  const xs = series();
  expect(xs).toHaveLength(MONTHS);
  expect(trueSpread()).toBeCloseTo(0.1528, 3);
  expect(blockSpread(1) / trueSpread()).toBeLessThan(0.5);
  expect(blockSpread(12) / trueSpread()).toBeGreaterThan(0.8);
  // A draw by blocks is made of runs of neighbouring months.
  const drawn = blockDraw(12, 0);
  expect(drawn).toHaveLength(MONTHS);
  expect(drawn.slice(1, 12).every((at, i) => at === drawn[i] + 1)).toBe(true);
});

test("nothing here rests on a function whose last bit differs from one browser to another", () => {
  const kept = [error(bagged(3, 10).value), blockSpread(6), spread(1, 1).variance, series()[200], TRAIN[5].y];
  for (const name of ["exp", "log", "cos", "tanh", "pow"] as const) {
    const here = Math[name];
    vi.spyOn(Math, name).mockImplementation((v: number, w?: number) => (here as (a: number, b?: number) => number)(v, w) * (1 + Number.EPSILON));
  }
  vi.resetModules();
  return import("./bagging").then((fresh) => {
    expect([fresh.error(fresh.bagged(3, 10).value), fresh.blockSpread(6), fresh.spread(1, 1).variance, fresh.series()[200], fresh.TRAIN[5].y]).toEqual(kept);
  });
});

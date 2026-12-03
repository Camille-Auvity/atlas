import { describe, expect, test } from "vitest";
import {
  accuracy, backtest, COURSE, duration, fatTails, filter, fit, longRun, memoryless, realTime, sharpe, simulate, smooth, step, switches,
} from "./regimes";

const data = simulate(COURSE, 957, 1);
const estimate = fit(data.returns).params;

describe("two regimes", () => {
  test("the course's durations and long-run share", () => {
    expect(Math.round(duration(COURSE.stay[0]))).toBe(24);
    expect(Math.round(duration(COURSE.stay[1]))).toBe(12);
    expect(longRun(COURSE)[0]).toBeCloseTo(0.664, 3);
  });

  test("one month of Bayes' rule", () => {
    const s = step(-8, 0.1, COURSE);
    expect(s.predicted).toBeCloseTo(0.9 * 0.042 + 0.1 * 0.917, 10);
    expect(s.filtered).toBeCloseTo(s.turbulent / (s.calm + s.turbulent), 10);
    expect(s.filtered).toBeGreaterThan(s.predicted);
  });

  test("the smoother agrees with the filter on the last month and with brute force on a short series", () => {
    const r = [1, -9, 4, 0.5];
    const weights = Array.from({ length: 16 }, (_, code) => {
      const states = r.map((_, t) => (code >> t) & 1);
      let w = longRun(COURSE)[states[0]];
      states.forEach((s, t) => {
        if (t) w *= s === states[t - 1] ? COURSE.stay[s] : 1 - COURSE.stay[states[t - 1]];
        w *= Math.exp(-(((r[t] - COURSE.mu[s]) / COURSE.sigma[s]) ** 2) / 2) / COURSE.sigma[s];
      });
      return { states, w };
    });
    const total = weights.reduce((t, x) => t + x.w, 0);
    const smoothed = smooth(r, COURSE);
    r.forEach((_, t) => expect(smoothed[t]).toBeCloseTo(weights.reduce((a, x) => a + (x.states[t] ? x.w : 0), 0) / total, 10));
    expect(smoothed[3]).toBeCloseTo(filter(r, COURSE).filtered[3], 10);
  });

  test("maximum likelihood finds parameters near the ones that made the data", () => {
    expect(fit(data.returns).loglik).toBeGreaterThanOrEqual(filter(data.returns, COURSE).loglik);
    expect(estimate.sigma[0]).toBeCloseTo(COURSE.sigma[0], 0);
    expect(estimate.sigma[1]).toBeCloseTo(COURSE.sigma[1], 0);
    expect(estimate.stay[0]).toBeGreaterThan(0.92);
    expect(estimate.stay[1]).toBeGreaterThan(0.85);
  });

  test("using the future identifies regimes better and flatters the backtest", () => {
    const filtered = filter(data.returns, estimate).filtered;
    const smoothed = smooth(data.returns, estimate);
    expect(accuracy(smoothed, data.states)).toBeGreaterThan(accuracy(filtered, data.states));
    expect(backtest(data.returns, smoothed, 240).sharpe).toBeGreaterThan(backtest(data.returns, filtered, 240).sharpe + 0.2);
  });

  test("real-time probabilities never use later returns", () => {
    const short = realTime(data.returns.slice(0, 300));
    const long = realTime(data.returns.slice(0, 360));
    for (let t = 239; t < 300; t++) expect(long[t]).toBeCloseTo(short[t], 10);
  });

  test("the backtest invests on last month's probability", () => {
    const out = backtest([5, -10, 10], [0.9, 0.1, 0.5], 1);
    expect(out.invested).toBe(0.5);
    expect(out.wealth[2]).toBeCloseTo(1.1, 10);
    expect(sharpe([1, 1, 1])).toBe(0);
  });

  test("without memory the regimes flicker", () => {
    expect(switches(filter(data.returns, memoryless(estimate)).filtered)).toBeGreaterThan(1.5 * switches(filter(data.returns, estimate).filtered));
  });

  test("fat tails alone are mistaken for a second, short-lived regime", () => {
    const found = fit(fatTails(957, 1)).params;
    expect(found.sigma[1]).toBeGreaterThan(1.6 * found.sigma[0]);
    expect(duration(found.stay[1])).toBeLessThan(5);
  });
});

import { describe, expect, test } from "vitest";
import type { Challenge } from "../challenge";
import { BEYOND, CURVE_CHALLENGES, curveRun, GOOD, STRAY } from "./splines";
import { wave } from "../demos/splines";

const judged = <K>(list: readonly Challenge<K>[], id: string, change: Partial<K> = {}) => {
  const challenge = list.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("polynomial and spline challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of CURVE_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });

  test("a polynomial of 18 coefficients fits its points and fails on new ones; fewer coefficients, or a spline, repair it", () => {
    const run = curveRun("polynomial", 18);
    expect(run.train).toBeLessThan(0.01);
    expect(run.fresh).toBeGreaterThan(10 * GOOD);
    expect(judged(CURVE_CHALLENGES, "blowup", { size: 6 }).repaired).toBe(true);
    expect(judged(CURVE_CHALLENGES, "blowup", { kind: "natural" }).repaired).toBe(true);
    expect(judged(CURVE_CHALLENGES, "blowup", { kind: "cubic", size: 8 }).repaired).toBe(true);
    expect(judged(CURVE_CHALLENGES, "blowup", { size: 16 }).repaired).toBe(false);
  });

  test("beyond the data a polynomial strays and a natural spline stays near the true curve", () => {
    const run = curveRun("polynomial", 8);
    expect(run.beyond).toBeGreaterThan(STRAY);
    expect(run.beyond).toBeCloseTo(Math.abs(run.fit.f(BEYOND) - wave(BEYOND)), 12);
    expect(judged(CURVE_CHALLENGES, "beyond", { kind: "natural" }).repaired).toBe(true);
    expect(judged(CURVE_CHALLENGES, "beyond", { kind: "cubic" }).repaired).toBe(false);
  });

  test("with as many coefficients as points the curve is exact on them; more points, or fewer coefficients, repair it", () => {
    const run = curveRun("polynomial", 14, 14);
    expect(run.train).toBeLessThan(1e-9);
    expect(run.fresh).toBeGreaterThan(10 * GOOD);
    expect(judged(CURVE_CHALLENGES, "exact", { points: 60 }).repaired).toBe(true);
    expect(judged(CURVE_CHALLENGES, "exact", { size: 6 }).repaired).toBe(true);
    expect(judged(CURVE_CHALLENGES, "exact", { size: 12 }).repaired).toBe(false);
  });

  test("asking for more coefficients than there are points uses as many as there are points", () => {
    expect(curveRun("natural", 22, 14).size).toBe(14);
  });
});

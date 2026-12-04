import { describe, expect, test } from "vitest";
import type { Challenge } from "../challenge";
import { PRECISION_CHALLENGES, precisionRun } from "./precision";

const judged = <K>(list: readonly Challenge<K>[], id: string, change: Partial<K> = {}) => {
  const challenge = list.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("precision, recall and F1 challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of PRECISION_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });
  test("a reassuring accuracy hides an F1 near zero; a lower threshold repairs it", () => {
    expect(judged(PRECISION_CHALLENGES, "accuracy", { threshold: 0.9 }).measure[1]).toBe("0,005");
    expect(judged(PRECISION_CHALLENGES, "accuracy", { threshold: 0.26 }).repaired).toBe(true);
    expect(judged(PRECISION_CHALLENGES, "accuracy", { threshold: 0.05 }).repaired).toBe(false);
  });
  test("a required recall is met only in a band of thresholds, without giving up too much precision", () => {
    expect(judged(PRECISION_CHALLENGES, "floor", { threshold: 0.5 }).status).toMatch(/trop de défauts/);
    expect(judged(PRECISION_CHALLENGES, "floor", { threshold: 0.13 }).repaired).toBe(true);
    expect(judged(PRECISION_CHALLENGES, "floor", { threshold: 0.05 }).status).toMatch(/refus à tort/);
  });
  test("precision measured on a balanced test set is not the one of the portfolio", () => {
    const balanced = judged(PRECISION_CHALLENGES, "balanced", { balanced: true });
    const real = judged(PRECISION_CHALLENGES, "balanced", { balanced: false });
    expect(real.repaired).toBe(true);
    const value = (v: string) => Number(v.replace(",", ".").replace(" %", ""));
    expect(value(balanced.measure[1])).toBeGreaterThan(5 * value(real.measure[1]));
  });
  test("each challenge draws the test set and the threshold it judges", () => {
    const [, floor, balanced] = PRECISION_CHALLENGES;
    expect(precisionRun("floor", { ...floor.broken, threshold: 0.13 }).threshold).toBe(0.13);
    const share = (b: boolean) => precisionRun("balanced", { ...balanced.broken, balanced: b }).sample.filter((c) => c.y === 1).length;
    expect(share(true)).toBeGreaterThan(10 * share(false));
  });
});

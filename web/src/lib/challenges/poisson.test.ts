import { describe, expect, test } from "vitest";
import type { Challenge } from "../challenge";
import { COUNT_CHALLENGES } from "./poisson";

const judged = <K>(list: readonly Challenge<K>[], id: string, change: Partial<K> = {}) => {
  const challenge = list.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("count model challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of COUNT_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });

  test("a straight line predicts a negative count; a Poisson regression never does", () => {
    expect(Number(judged(COUNT_CHALLENGES, "negative").measure[1].replace(",", ".").replace("−", "-"))).toBeLessThan(0);
    const fixed = judged(COUNT_CHALLENGES, "negative", { model: "poisson" });
    expect(fixed.repaired).toBe(true);
    expect(Number(fixed.measure[1].replace(",", "."))).toBeGreaterThan(0);
  });

  test("on overdispersed counts the classic interval fails, the scaled one holds", () => {
    expect(judged(COUNT_CHALLENGES, "overdispersed").repaired).toBe(false);
    expect(judged(COUNT_CHALLENGES, "overdispersed", { scaled: true }).repaired).toBe(true);
  });

  test("ignoring the observation time inflates the slope; an offset repairs it", () => {
    const broken = judged(COUNT_CHALLENGES, "exposure");
    expect(Number(broken.figures[0][1].replace(",", "."))).toBeGreaterThan(1.6);
    expect(judged(COUNT_CHALLENGES, "exposure", { offset: true }).repaired).toBe(true);
  });
});

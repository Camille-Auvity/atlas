import { describe, expect, test } from "vitest";
import type { Challenge } from "../challenge";
import { LOGIT_CHALLENGES } from "./logistic";

const judged = <K>(list: readonly Challenge<K>[], id: string, change: Partial<K> = {}) => {
  const challenge = list.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("logistic regression challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of LOGIT_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });
  test("a probability needs the S, not a straight line", () => {
    expect(judged(LOGIT_CHALLENGES, "straight", { curve: true }).repaired).toBe(true);
  });
  test("perfect separation settles only once the slope is penalised", () => {
    expect(judged(LOGIT_CHALLENGES, "separable", { lambda: 0 }).repaired).toBe(false);
    expect(judged(LOGIT_CHALLENGES, "separable", { lambda: 0.5 }).repaired).toBe(true);
  });
  test("a rare event is caught only by an alarm threshold far below one half", () => {
    expect(judged(LOGIT_CHALLENGES, "rare", { threshold: 0.2 }).repaired).toBe(false);
    expect(judged(LOGIT_CHALLENGES, "rare", { threshold: 0.12 }).repaired).toBe(true);
    expect(judged(LOGIT_CHALLENGES, "rare", { threshold: 0.05 }).repaired).toBe(false);
  });
});

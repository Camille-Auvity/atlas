import { describe, expect, test } from "vitest";
import type { Challenge } from "../challenge";
import { LINE_CHALLENGES } from "./regression";

const judged = <K>(list: readonly Challenge<K>[], id: string, change: Partial<K> = {}) => {
  const challenge = list.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("linear regression challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of LINE_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });
  test("an outlier is repaired by removing it, or by finding it was a wrong measure", () => {
    expect(judged(LINE_CHALLENGES, "outlier", { drop: true }).repaired).toBe(true);
    expect(judged(LINE_CHALLENGES, "outlier", { height: 1 }).repaired).toBe(true);
    expect(judged(LINE_CHALLENGES, "outlier", { height: -1 }).repaired).toBe(false);
  });
  test("a bell shape is repaired by regressing on x squared", () => {
    expect(judged(LINE_CHALLENGES, "bell", { square: true }).repaired).toBe(true);
  });
  test("two random walks look related in levels and unrelated in changes", () => {
    expect(judged(LINE_CHALLENGES, "walk", { changes: true }).repaired).toBe(true);
  });
  test("growing noise is repaired by robust standard errors", () => {
    expect(judged(LINE_CHALLENGES, "funnel", { robust: true }).repaired).toBe(true);
    expect(judged(LINE_CHALLENGES, "funnel", { robust: false }).measure[1]).not.toBe(judged(LINE_CHALLENGES, "funnel", { robust: true }).measure[1]);
  });
});

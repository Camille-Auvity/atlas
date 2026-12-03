import { describe, expect, test } from "vitest";
import { REGIME_CHALLENGES } from "./regimes";

const judged = (id: string, change = {}) => {
  const challenge = REGIME_CHALLENGES.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("regime detection challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of REGIME_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  }, 60000);
  test("without memory the regimes flicker, with it they do not", () => {
    expect(judged("memory", { memory: true }).repaired).toBe(true);
  });
  test("looking ahead flatters the strategy, filtered probabilities do not", () => {
    expect(judged("future", { signal: "filtered" }).repaired).toBe(true);
    expect(judged("future", { signal: "live" }).repaired).toBe(true);
  }, 60000);
  test("ten years is too short to estimate the regimes, fifteen are enough", () => {
    expect(judged("short").measure[1]).toBe("0,439");
    expect(judged("short", { months: 240 }).repaired).toBe(true);
  });
  test("an isolated crash installs turbulence only if the model thinks it lasts", () => {
    expect(judged("crash").measure[1]).toBe("5");
    expect(judged("crash", { stay: 0.6 }).repaired).toBe(true);
    expect(judged("crash", { stay: 0.8 }).repaired).toBe(false);
  });
});

import { describe, expect, test } from "vitest";
import { NET_CHALLENGES } from "./net";

const judged = (id: string, change = {}) => {
  const challenge = NET_CHALLENGES.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("neural network challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of NET_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  }, 60000);
  test("a linear network is repaired by an activation", () => {
    expect(judged("flat", { activation: "relu" }).repaired).toBe(true);
  });
  test("equal starting weights leave one neuron, random ones four", () => {
    expect(judged("equal").measure[1]).toBe("1 / 4");
    expect(judged("equal", { equal: false }).repaired).toBe(true);
  });
  test("unscaled inputs are repaired by scaling them, not by a smaller step alone", () => {
    expect(judged("raw", { raw: false }).repaired).toBe(true);
    expect(judged("raw", { eta: 0.003 }).repaired).toBe(false);
  });
  test("training too long is repaired by stopping earlier or by a small penalty", () => {
    expect(judged("long", { epochs: 100 }).repaired).toBe(true);
    expect(judged("long", { decay: 0.005 }).repaired).toBe(true);
    expect(judged("long", { epochs: 300 }).repaired).toBe(false);
  }, 60000);
  test("a network is only right where it has seen data", () => {
    expect(judged("outside", { range: 4 }).repaired).toBe(false);
    expect(judged("outside", { range: 6 }).repaired).toBe(true);
  });
  test("averaging the ten networks does not do worse than the winner of the validation", () => {
    expect(judged("best", { pick: "mean" }).repaired).toBe(true);
  }, 60000);
});

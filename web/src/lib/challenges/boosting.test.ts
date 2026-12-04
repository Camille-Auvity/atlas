import { describe, expect, test } from "vitest";
import type { Challenge } from "../challenge";
import { BOOST_CHALLENGES, boostRun, ROUNDS } from "./boosting";

const judged = <K>(list: readonly Challenge<K>[], id: string, change: Partial<K> = {}) => {
  const challenge = list.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("boosting challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of BOOST_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });
  test("too many trees are repaired by stopping earlier, not by stopping at once", () => {
    expect(judged(BOOST_CHALLENGES, "many", { trees: 10 }).repaired).toBe(true);
    expect(judged(BOOST_CHALLENGES, "many", { trees: 1 }).repaired).toBe(false);
    expect(judged(BOOST_CHALLENGES, "many", { trees: 100 }).repaired).toBe(false);
  });
  test("gamma takes back the cuts that only learnt noise, but too much of it takes back useful ones", () => {
    expect(judged(BOOST_CHALLENGES, "cuts", { gamma: 0.1 }).repaired).toBe(true);
    expect(judged(BOOST_CHALLENGES, "cuts", { gamma: 2 }).repaired).toBe(false);
    expect(judged(BOOST_CHALLENGES, "cuts", { lambda: 5 }).repaired).toBe(false);
  });
  test("AdaBoost on wrong labels is repaired by fewer rounds", () => {
    expect(judged(BOOST_CHALLENGES, "labels", { rounds: 30 }).repaired).toBe(true);
    expect(judged(BOOST_CHALLENGES, "labels", { rounds: 1 }).repaired).toBe(false);
  });
  test("a training error close to nothing is said in words, not in powers of ten", () => {
    const [many] = BOOST_CHALLENGES;
    const verdict = many.judge(many.broken);
    expect([many.story(), ...verdict.figures.map((f) => String(f[1]))].join(" ")).not.toMatch(/\de-\d/);
    expect(many.story()).toMatch(/moins de 0,001/);
  });
  test("a model is only fitted once for one setting", () => {
    const [many] = BOOST_CHALLENGES;
    expect(boostRun("many", many.broken)).toBe(boostRun("many", many.broken));
    expect(ROUNDS.max).toBeGreaterThanOrEqual(many.broken.trees);
  });
});

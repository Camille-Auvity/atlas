import { describe, expect, test } from "vitest";
import type { Challenge } from "../challenge";
import { penaltyChallenges, type PenaltyKind, type PenaltyKnobs } from "./penalty";

const SETUPS: [PenaltyKind, [number, number], number][] = [
  ["ridge", [-5, 3], 45],
  ["lasso", [-4, 0.5], 50],
  ["elastic", [-4, 0.5], 50],
];
const judged = (list: readonly Challenge<PenaltyKnobs>[], id: string, change: Partial<PenaltyKnobs> = {}) => {
  const challenge = list.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe.each(SETUPS)("%s challenges", (kind, exponents, start) => {
  const list = penaltyChallenges(kind, exponents, start);
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of list) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });
  test("no penalty and a crushing one are both repaired by a middle penalty", () => {
    expect(judged(list, "none", { t: 55 }).repaired).toBe(true);
    expect(judged(list, "max", { t: 55 }).repaired).toBe(true);
  });
  test("an outlier is repaired by removing it, not by the penalty alone", () => {
    expect(judged(list, "outlier", { t: 55 }).repaired).toBe(false);
    expect(judged(list, "outlier", { drop: true }).repaired).toBe(true);
  });
});

describe("the choice of variables", () => {
  const list = penaltyChallenges("lasso", [-4, 0.5], 50);
  test("only the L1 methods are asked to keep the same variables", () => {
    expect(list.map((c) => c.id)).toContain("selection");
    expect(penaltyChallenges("ridge", [-5, 3], 45).map((c) => c.id)).not.toContain("selection");
  });
  test("a stronger penalty keeps the same variables on both samples", () => {
    expect(judged(list, "selection", { t: 75 }).repaired).toBe(true);
  });
});

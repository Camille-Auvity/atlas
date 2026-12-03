import { describe, expect, test } from "vitest";
import type { Challenge } from "../challenge";
import { FOREST_CHALLENGES, TREE_CHALLENGES } from "./trees";

const judged = <K>(list: readonly Challenge<K>[], id: string, change: Partial<K> = {}) => {
  const challenge = list.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("decision tree challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of TREE_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });
  test("a tree grown to the end is repaired by stopping it earlier or by pruning it", () => {
    expect(judged(TREE_CHALLENGES, "deep", { depth: 3, minLeaf: 3 }).repaired).toBe(true);
    expect(judged(TREE_CHALLENGES, "deep", { alpha: 0.03 }).repaired).toBe(true);
    expect(judged(TREE_CHALLENGES, "deep", { depth: 5, minLeaf: 3 }).repaired).toBe(false);
  });
  test("the first question steadies with more observations", () => {
    expect(judged(TREE_CHALLENGES, "sample", { n: 320 }).repaired).toBe(true);
  });
  test("a diagonal border is repaired by a model that can draw a diagonal", () => {
    expect(judged(TREE_CHALLENGES, "diagonal", { logistic: true }).repaired).toBe(true);
    expect(judged(TREE_CHALLENGES, "diagonal", { depth: 15 }).repaired).toBe(false);
  });
});

describe("random forest challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of FOREST_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });
  test("a single tree is repaired by averaging many", () => {
    expect(judged(FOREST_CHALLENGES, "one", { size: 50 }).repaired).toBe(true);
    expect(judged(FOREST_CHALLENGES, "one", { size: 5 }).repaired).toBe(false);
  });
  test("a score measured on the training points is repaired by the out-of-bag score", () => {
    expect(judged(FOREST_CHALLENGES, "train", { score: "oob" }).repaired).toBe(true);
  });
  test("bagging is repaired by drawing the variables at random", () => {
    expect(judged(FOREST_CHALLENGES, "bagging", { tries: 1 }).repaired).toBe(true);
  });
  test("impurity importance is repaired by permutation importance", () => {
    expect(judged(FOREST_CHALLENGES, "importance", { importance: "permutation" }).repaired).toBe(true);
  });
});

import { describe, expect, test } from "vitest";
import type { Challenge } from "../challenge";
import { EXTRA, EXTRA_CHALLENGES, extraRun } from "./extra";

const judged = <K>(list: readonly Challenge<K>[], id: string, change: Partial<K> = {}) => {
  const challenge = list.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("the forest of extra-trees, as the setups leave it", () => {
  test("a setup is grown once, and an extra-trees forest compares about ten times fewer cuts than a random forest", () => {
    const a = extraRun({ recipe: "extra", tries: 1, minLeaf: 1, noise: false });
    expect(extraRun({ recipe: "extra", tries: 1, minLeaf: 1, noise: false })).toBe(a);
    const b = extraRun({ recipe: "forest", tries: 1, minLeaf: 1, noise: false });
    expect(b.cuts / a.cuts).toBeGreaterThan(8);
    expect(a.history).toHaveLength(EXTRA.size);
  });

  test("random cuts make deeper trees than a search", () => {
    expect(extraRun({ recipe: "extra", tries: 1, minLeaf: 1, noise: false }).leaves).toBeGreaterThan(2 * extraRun({ recipe: "forest", tries: 1, minLeaf: 1, noise: false }).leaves);
  });
});

describe("extra-trees challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of EXTRA_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });

  test("leaves of one observation overfit; at least three repair it, at least twelve are too short", () => {
    expect(judged(EXTRA_CHALLENGES, "leaf").measure[1]).toMatch(/^22/);
    expect(judged(EXTRA_CHALLENGES, "leaf", { minLeaf: 3 }).repaired).toBe(true);
    expect(judged(EXTRA_CHALLENGES, "leaf", { minLeaf: 12 }).repaired).toBe(false);
  });

  test("with two columns of chance, only drawing all four features at each node repairs it", () => {
    expect(judged(EXTRA_CHALLENGES, "noise", { tries: 2 }).repaired).toBe(false);
    expect(judged(EXTRA_CHALLENGES, "noise", { tries: 4 }).repaired).toBe(true);
  });

  test("the search of every cut is over budget; random cuts repair it, with one or two features drawn", () => {
    expect(judged(EXTRA_CHALLENGES, "cost").measure[1]).toMatch(/^71/);
    expect(judged(EXTRA_CHALLENGES, "cost", { tries: 2 }).repaired).toBe(false);
    expect(judged(EXTRA_CHALLENGES, "cost", { recipe: "extra" }).repaired).toBe(true);
    expect(judged(EXTRA_CHALLENGES, "cost", { recipe: "extra", tries: 2 }).repaired).toBe(true);
  });
});

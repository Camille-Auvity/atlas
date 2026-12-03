import { describe, expect, test } from "vitest";
import { KMEANS_CHALLENGES } from "./kmeans";

const judged = (id: string, change = {}) => {
  const challenge = KMEANS_CHALLENGES.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("k-means challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of KMEANS_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });
  test("a trapped start is repaired by the best of many starts", () => {
    expect(judged("trap", { start: "best" }).repaired).toBe(true);
  });
  test("a finer unit for x₂ misleads the groups until both variables are on the same scale", () => {
    expect(judged("scale").measure[1]).toBe("78 %");
    expect(judged("scale", { stretched: false }).repaired).toBe(true);
  });
  test("the families are found at k = 6 and only there", () => {
    expect(judged("most", { k: 6 }).repaired).toBe(true);
    expect(judged("most", { k: 12 }).repaired).toBe(false);
    expect(judged("most", { k: 3 }).repaired).toBe(false);
  });
  test("one start ends above the best of a hundred", () => {
    expect(judged("once", { starts: "best" }).repaired).toBe(true);
  });
});

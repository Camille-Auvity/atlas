import { describe, expect, test } from "vitest";
import { PCA_CHALLENGES } from "./pca";

const judged = (id: string, change = {}) => {
  const challenge = PCA_CHALLENGES.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("principal components challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of PCA_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });
  test("mixed units lay PC1 on the larger numbers; standardizing, or the same unit, repairs it", () => {
    expect(judged("units").measure[1]).toBe("90°");
    expect(judged("units", { standard: true }).repaired).toBe(true);
    expect(judged("units", { mixed: false }).repaired).toBe(true);
  });
  test("one crisis month lowers PC1, and leaving it out repairs it", () => {
    expect(judged("crisis").measure[1]).toBe("71,1 %");
    expect(judged("crisis", { crisis: false }).repaired).toBe(true);
  });
  test("three components keep the variance, two do not", () => {
    expect(judged("single", { kept: 3 }).repaired).toBe(true);
    expect(judged("single", { kept: 2 }).repaired).toBe(false);
  });
  test("levels follow the date, changes do not", () => {
    expect(judged("levels").measure[1]).toBe("−0,91");
    expect(judged("levels", { data: "changes" }).repaired).toBe(true);
  });
  test("weights from another era miss, re-estimated ones do not", () => {
    expect(judged("era", { weights: "own" }).repaired).toBe(true);
  });
});

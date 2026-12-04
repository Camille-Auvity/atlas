import { describe, expect, test } from "vitest";
import type { Challenge } from "../challenge";
import { ROC_CHALLENGES, rocRun, testSamples } from "./roc";

const judged = <K>(list: readonly Challenge<K>[], id: string, change: Partial<K> = {}) => {
  const challenge = list.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("ROC challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of ROC_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });
  test("the threshold of the habit loses to a threshold read from the costs", () => {
    expect(judged(ROC_CHALLENGES, "default", { threshold: 0.5 }).repaired).toBe(false);
    expect(judged(ROC_CHALLENGES, "default", { threshold: 1 / 6 }).repaired).toBe(true);
    expect(judged(ROC_CHALLENGES, "default", { threshold: 0.05 }).repaired).toBe(false);
  });
  test("a threshold that is too high and one that is too low are told apart", () => {
    expect(judged(ROC_CHALLENGES, "default", { threshold: 0.4 }).status).toContain("trop haut");
    expect(judged(ROC_CHALLENGES, "default", { threshold: 0.05 }).status).toContain("trop bas");
  });
  test("an AUC near 1 comes from the leaked column, not from the model", () => {
    expect(judged(ROC_CHALLENGES, "leak", { leak: true }).measure[1]).toBe("1,000");
    expect(judged(ROC_CHALLENGES, "leak", { leak: false }).repaired).toBe(true);
  });
  test("the AUC settles only on a large enough test sample", () => {
    expect(judged(ROC_CHALLENGES, "small", { testSize: 100 }).repaired).toBe(false);
    expect(judged(ROC_CHALLENGES, "small", { testSize: 800 }).repaired).toBe(true);
  });
  test("test samples of one size do not overlap", () => {
    const [first, second] = testSamples(400);
    expect(first).toHaveLength(400);
    expect(first[0]).not.toBe(second[0]);
  });
  test("each challenge draws the curve of what it judges", () => {
    expect(rocRun("default", { ...ROC_CHALLENGES[0].broken, threshold: 0.2 }).dot).not.toBeNull();
    const leaked = rocRun("leak", { ...ROC_CHALLENGES[1].broken, leak: true }).main;
    const honest = rocRun("leak", { ...ROC_CHALLENGES[1].broken, leak: false }).main;
    expect(leaked.find((p) => p.tpr > 0.99)!.fpr).toBeLessThan(honest.find((p) => p.tpr > 0.99)!.fpr);
    expect(rocRun("small", { ...ROC_CHALLENGES[2].broken, testSize: 400 }).others).toHaveLength(10);
  });
});

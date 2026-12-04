import { describe, expect, test } from "vitest";
import type { Challenge } from "../challenge";
import { GAMMAS, kernelRun, marginRun, PRICES, softRun, SVM_CHALLENGES, svmRun, WEIGHTS } from "./svm";

const judged = <K>(list: readonly Challenge<K>[], id: string, change: Partial<K> = {}) => {
  const challenge = list.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("support vector machine challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of SVM_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });
  test("the settings a challenge starts from can all be reached on its slider", () => {
    const broken = Object.fromEntries(SVM_CHALLENGES.map((c) => [c.id, c.broken]));
    expect(PRICES).toContain(broken.mislabel.C);
    expect(GAMMAS).toContain(broken.gamma.gamma);
    expect(broken.rare.weight).toBe(WEIGHTS.min);
  });
  test("one wrong label stops mattering once an intrusion is cheap enough, unless it is nearly free", () => {
    expect(judged(SVM_CHALLENGES, "mislabel", { C: 10 }).repaired).toBe(true);
    expect(judged(SVM_CHALLENGES, "mislabel", { C: 100 }).repaired).toBe(false);
    expect(judged(SVM_CHALLENGES, "mislabel", { C: 0.1 }).status).toMatch(/trop bas/);
  });
  test("an island per client is repaired by a wider kernel, not by an endless one", () => {
    expect(judged(SVM_CHALLENGES, "gamma", { gamma: 0.3 }).repaired).toBe(true);
    expect(judged(SVM_CHALLENGES, "gamma", { gamma: 100 }).measure[1]).toMatch(/%$/);
    expect(judged(SVM_CHALLENGES, "gamma", { gamma: 0.01 }).status).toMatch(/trop large/);
  });
  test("the rare defaults are caught by weighing them more, up to a point", () => {
    expect(judged(SVM_CHALLENGES, "rare").measure[1]).toBe("0 %");
    expect(judged(SVM_CHALLENGES, "rare", { weight: 6 }).repaired).toBe(true);
    expect(judged(SVM_CHALLENGES, "rare", { weight: 3 }).repaired).toBe(false);
    expect(judged(SVM_CHALLENGES, "rare", { weight: 25 }).status).toMatch(/bons clients/);
  });
  test("each setting is computed once", () => {
    expect(softRun(1)).toBe(softRun(1));
    expect(kernelRun({ kind: "poly" })).toBe(kernelRun({ kind: "poly" }));
    const knobs = { C: 10, gamma: 100, weight: 1 };
    expect(svmRun("mislabel", knobs)).toBe(svmRun("mislabel", knobs));
  });
});

describe("the three machines of the fiche", () => {
  test("a client far from the strip leaves the boundary alone, one inside it takes part", () => {
    const far = marginRun([0.85, 0.85], 1);
    expect(far.own).toBe(false);
    expect(far.width).toBeCloseTo(far.without, 3);
    const close = marginRun([0.53, 0.53], 1);
    expect(close.own).toBe(true);
    expect(close.wrong).toBe(false);
    expect(close.width).toBeLessThan(close.without);
    expect(marginRun([0.15, 0.15], 1).wrong).toBe(true);
  });
  test("a higher price of intrusion narrows the strip and leaves fewer clients holding it", () => {
    expect(softRun(0.1).width).toBeGreaterThan(softRun(100).width);
    expect(softRun(0.1).model.support.length).toBeGreaterThan(softRun(100).model.support.length);
    expect(softRun(1).intruders).toBeGreaterThan(0);
  });
  test("on the disk, the two kernels beat the straight line", () => {
    const straight = kernelRun({ kind: "linear" });
    expect(kernelRun({ kind: "poly" }).test).toBeLessThan(straight.test - 0.15);
    expect(kernelRun({ kind: "rbf", gamma: 0.3 }).test).toBeLessThan(straight.test - 0.15);
  });
});

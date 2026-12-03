import { describe, expect, test } from "vitest";
import { BIAS_CHALLENGES, FOLD_CHALLENGES, SPLIT_CHALLENGES } from "./foundations";
import type { Challenge } from "../challenge";

const judged = <K>(list: readonly Challenge<K>[], id: string, change: Partial<K> = {}) => {
  const challenge = list.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};
const startsBroken = <K>(list: readonly Challenge<K>[]) => {
  for (const challenge of list) {
    const verdict = challenge.judge(challenge.broken);
    expect(verdict.repaired, challenge.id).toBe(false);
    expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
    expect(challenge.story(), challenge.id).toMatch(/\.$/);
  }
};

describe("train / test challenges", () => {
  test("every challenge starts broken", () => startsBroken(SPLIT_CHALLENGES));
  test("an honest score needs points the model has not seen", () => {
    expect(judged(SPLIT_CHALLENGES, "leak", { leak: false }).repaired).toBe(true);
  });
  test("two test points make a noisy score; eight or more steady it", () => {
    expect(judged(SPLIT_CHALLENGES, "tiny", { held: 4 }).repaired).toBe(false);
    expect(judged(SPLIT_CHALLENGES, "tiny", { held: 10 }).repaired).toBe(true);
  });
  test("degree 12 is repaired by a modest degree", () => {
    expect(judged(SPLIT_CHALLENGES, "complex", { degree: 8 }).repaired).toBe(false);
    expect(judged(SPLIT_CHALLENGES, "complex", { degree: 3 }).repaired).toBe(true);
  });
  test("a series is repaired by testing on what comes after", () => {
    const honest = judged(SPLIT_CHALLENGES, "time", { mode: "chrono" });
    expect(honest.repaired).toBe(true);
    expect(honest.status).toMatch(/après l’entraînement/);
  });
});

describe("bias and variance challenges", () => {
  test("every challenge starts broken", () => startsBroken(BIAS_CHALLENGES));
  test("a rigid model is repaired by more flexibility", () => {
    expect(judged(BIAS_CHALLENGES, "rigid", { degree: 3 }).repaired).toBe(true);
    expect(judged(BIAS_CHALLENGES, "rigid", { degree: 10 }).repaired).toBe(false);
  });
  test("a flexible model is repaired by a lower degree, or by more data", () => {
    expect(judged(BIAS_CHALLENGES, "flexible", { degree: 4 }).repaired).toBe(true);
    expect(judged(BIAS_CHALLENGES, "flexible", { n: 30 }).repaired).toBe(false);
    expect(judged(BIAS_CHALLENGES, "flexible", { n: 60 }).repaired).toBe(true);
  });
  test("with twelve points no degree is enough: only more data", () => {
    for (let degree = 1; degree <= 10; degree++) expect(judged(BIAS_CHALLENGES, "few", { degree }).repaired).toBe(false);
    expect(judged(BIAS_CHALLENGES, "few", { n: 40 }).repaired).toBe(true);
  });
});

describe("cross-validation challenges", () => {
  test("every challenge starts broken", () => startsBroken(FOLD_CHALLENGES));
  test("the training error is replaced by the one standard error rule", () => {
    expect(judged(FOLD_CHALLENGES, "training", { degree: 5 }).repaired).toBe(false);
    expect(judged(FOLD_CHALLENGES, "training", { degree: 3 }).repaired).toBe(true);
  });
  test("two blocks give an unsteady score", () => {
    expect(judged(FOLD_CHALLENGES, "two", { k: 3 }).repaired).toBe(false);
    expect(judged(FOLD_CHALLENGES, "two", { k: 5 }).repaired).toBe(true);
  });
  test("on a series, only a growing window avoids the future, and only a stiff model survives it", () => {
    expect(judged(FOLD_CHALLENGES, "time", { mode: "blocked" }).status).toMatch(/viennent après/);
    const honest = judged(FOLD_CHALLENGES, "time", { mode: "expanding" });
    expect(honest.repaired).toBe(false);
    expect(honest.status).toMatch(/ne voit plus le futur/);
    expect(judged(FOLD_CHALLENGES, "time", { mode: "expanding", degree: 1 }).repaired).toBe(true);
  });
});

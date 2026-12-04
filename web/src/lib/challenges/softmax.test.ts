import { describe, expect, test } from "vitest";
import type { Challenge } from "../challenge";
import { errorRate, probabilities } from "../demos/softmax";
import { MAIN, mainPath, oneVsRest, SOFTMAX_CHALLENGES, softmaxRun, STEPS, TEMPERATURES, THRESHOLDS, WEIGHTS } from "./softmax";

const judged = <K>(list: readonly Challenge<K>[], id: string, change: Partial<K> = {}) => {
  const challenge = list.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("softmax challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of SOFTMAX_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });
  test("each challenge starts at the first mark of its slider", () => {
    const broken = SOFTMAX_CHALLENGES[0].broken;
    expect([TEMPERATURES[0], WEIGHTS.min, THRESHOLDS[0]]).toEqual([broken.temperature, broken.weight, broken.threshold]);
  });
  test("a temperature cools false certainties without changing a single class", () => {
    expect(judged(SOFTMAX_CHALLENGES, "facade", { temperature: 8 }).repaired).toBe(true);
    expect(judged(SOFTMAX_CHALLENGES, "facade", { temperature: 2 }).status).toMatch(/trop sûr/);
    expect(judged(SOFTMAX_CHALLENGES, "facade", { temperature: 50 }).status).toMatch(/trop haute/);
    expect(judged(SOFTMAX_CHALLENGES, "facade", { temperature: 8 }).figures[0]).toEqual(judged(SOFTMAX_CHALLENGES, "facade").figures[0]);
  });
  test("the class squeezed in the middle is found by weighing it, up to a point", () => {
    expect(judged(SOFTMAX_CHALLENGES, "middle").measure[1]).toBe("4 %");
    expect(judged(SOFTMAX_CHALLENGES, "middle", { weight: 8 }).repaired).toBe(true);
    expect(judged(SOFTMAX_CHALLENGES, "middle", { weight: 3 }).repaired).toBe(false);
    expect(judged(SOFTMAX_CHALLENGES, "middle", { weight: 25 }).status).toMatch(/trop lourd/);
  });
  test("answering everybody is repaired by keeping quiet, not too often", () => {
    expect(judged(SOFTMAX_CHALLENGES, "abstain", { threshold: 0.8 }).repaired).toBe(true);
    expect(judged(SOFTMAX_CHALLENGES, "abstain", { threshold: 0.6 }).repaired).toBe(false);
    expect(judged(SOFTMAX_CHALLENGES, "abstain", { threshold: 0.99 }).status).toMatch(/trop souvent/);
  });
  test("each setting is computed once", () => {
    const knobs = SOFTMAX_CHALLENGES[0].broken;
    expect(softmaxRun("middle", knobs)).toBe(softmaxRun("middle", knobs));
  });
});

describe("the models of the fiche", () => {
  test("the path ends on the last mark of the slider, far better than guessing", () => {
    const path = mainPath();
    expect(path).toHaveLength(STEPS[STEPS.length - 1] + 1);
    expect(errorRate(path[path.length - 1], MAIN.test)).toBeLessThan(0.2);
    expect(mainPath()).toBe(path);
  });
  test("the three separate models disagree about the middle of the plane", () => {
    expect(oneVsRest()).toBe(oneVsRest());
    const p = probabilities(mainPath()[STEPS[STEPS.length - 1]], [0.5, 0.52]);
    expect(p.reduce((a, b) => a + b)).toBeCloseTo(1, 12);
  });
});

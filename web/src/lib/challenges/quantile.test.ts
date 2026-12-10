import { describe, expect, test } from "vitest";
import type { Challenge } from "../challenge";
import { QUANTILE_CHALLENGES } from "./quantile";

const judged = <K>(list: readonly Challenge<K>[], id: string, change: Partial<K> = {}) => {
  const challenge = list.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("quantile regression challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of QUANTILE_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });

  test("three low points tilt the least squares slope; the median and a nearby quantile hold, an extreme quantile does not", () => {
    expect(judged(QUANTILE_CHALLENGES, "outlier", { method: "quantile", tau: 0.5 }).repaired).toBe(true);
    expect(judged(QUANTILE_CHALLENGES, "outlier", { method: "quantile", tau: 0.7 }).repaired).toBe(true);
    expect(judged(QUANTILE_CHALLENGES, "outlier", { method: "quantile", tau: 0.9 }).repaired).toBe(false);
    expect(judged(QUANTILE_CHALLENGES, "outlier", { method: "mean", tau: 0.5 }).repaired).toBe(false);
  });

  test("a band of constant width holds too much on the left and too little on the right; two quantile lines fix it", () => {
    const broken = judged(QUANTILE_CHALLENGES, "band");
    expect(broken.figures[0][1]).toBe("98 %");
    expect(broken.figures[1][1]).toBe("65 %");
    expect(judged(QUANTILE_CHALLENGES, "band", { method: "quantile" }).repaired).toBe(true);
  });

  test("with 20 points the 10 % and 90 % lines cross; more points keep them apart", () => {
    expect(Number(judged(QUANTILE_CHALLENGES, "cross").measure[1].replace(",", ".").replace("−", "-"))).toBeLessThan(0);
    expect(judged(QUANTILE_CHALLENGES, "cross", { n: 40 }).repaired).toBe(true);
    expect(judged(QUANTILE_CHALLENGES, "cross", { n: 60, tau: 0.1 }).repaired).toBe(true);
    expect(judged(QUANTILE_CHALLENGES, "cross", { n: 20, tau: 0.3 }).repaired).toBe(false);
  });
});

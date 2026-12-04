import { describe, expect, test } from "vitest";
import type { Challenge } from "../challenge";
import { BAYES_CHALLENGES, bayesRun, HEADLINE, repeated, TRAINING } from "./bayes";
import { fitWords, VOCABULARY } from "../demos/bayes";

const judged = <K>(list: readonly Challenge<K>[], id: string, change: Partial<K> = {}) => {
  const challenge = list.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("naive Bayes challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of BAYES_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });
  test("the headline holds a word the bad news never used, and every other word of it was seen in both classes", () => {
    const model = fitWords(TRAINING, 0);
    const [unseen, ...others] = [...HEADLINE].reverse();
    expect(VOCABULARY[unseen]).toBe("record");
    expect(model.counts.bad[unseen]).toBe(0);
    for (const w of others) expect(Math.min(model.counts.bad[w], model.counts.good[w]), VOCABULARY[w]).toBeGreaterThan(0);
  });
  test("a word never seen is repaired by a little smoothing, not by drowning the counts", () => {
    expect(judged(BAYES_CHALLENGES, "unseen").measure[1]).toBe("0 %");
    expect(judged(BAYES_CHALLENGES, "unseen", { alpha: 1 }).repaired).toBe(true);
    expect(judged(BAYES_CHALLENGES, "unseen", { alpha: 50 }).repaired).toBe(false);
  });
  test("twelve ratios saying the same thing are repaired only by keeping one", () => {
    expect(judged(BAYES_CHALLENGES, "copies", { columns: 1 }).repaired).toBe(true);
    expect(judged(BAYES_CHALLENGES, "copies", { columns: 3 }).repaired).toBe(false);
  });
  test("balanced training classes are repaired by giving the real share of defaults", () => {
    expect(judged(BAYES_CHALLENGES, "prior", { prior: 0.05 }).repaired).toBe(true);
    expect(judged(BAYES_CHALLENGES, "prior", { prior: 0.2 }).repaired).toBe(false);
    expect(judged(BAYES_CHALLENGES, "prior", { prior: 0.01 }).status).toMatch(/trop bas/);
  });
  test("with the ratios repeated, most clients are announced as all but certain", () => {
    expect(repeated(1).sure).toBeLessThan(0.1);
    expect(repeated(12).sure).toBeGreaterThan(0.7);
    expect(repeated(12)).toBe(repeated(12));
  });
  test("what is drawn for announced probabilities counts every new client once", () => {
    const run = bayesRun("prior", { alpha: 0, columns: 1, prior: 0.5 });
    if (run.kind !== "reliability") throw new Error("announced probabilities");
    expect(run.bins.reduce((t, b) => t + b.n, 0)).toBe(8000);
  });
});

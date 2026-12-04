import { describe, expect, test } from "vitest";
import type { Challenge } from "../challenge";
import { KNN_CHALLENGES, knnRun } from "./knn";

const judged = <K>(list: readonly Challenge<K>[], id: string, change: Partial<K> = {}) => {
  const challenge = list.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("nearest-neighbour challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of KNN_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });
  test("one neighbour is repaired by asking more, not by asking everybody", () => {
    expect(judged(KNN_CHALLENGES, "one", { k: 15 }).repaired).toBe(true);
    expect(judged(KNN_CHALLENGES, "one", { k: 99 }).repaired).toBe(false);
  });
  test("columns in different units are repaired by standardising", () => {
    expect(judged(KNN_CHALLENGES, "units", { standard: true }).repaired).toBe(true);
    expect(judged(KNN_CHALLENGES, "units", { k: 31 }).repaired).toBe(false);
  });
  test("a shuffled history flatters; only the chronological split counts, and it is far worse", () => {
    const flattering = judged(KNN_CHALLENGES, "time");
    const honest = judged(KNN_CHALLENGES, "time", { split: "time" });
    expect(flattering.measure[1]).toMatch(/^0,99/);
    expect(honest.repaired).toBe(true);
    expect(honest.measure[1]).toMatch(/^−/);
  });
  test("what is drawn for a history is a prediction for each test month only", () => {
    const run = knnRun("time", { k: 5, standard: true, split: "time" });
    if (run.kind !== "time") throw new Error("a history");
    expect(run.predicted.slice(0, 360).every((v) => v === null)).toBe(true);
    expect(run.predicted.slice(360).every((v) => v !== null)).toBe(true);
  });
});

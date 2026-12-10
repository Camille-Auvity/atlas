import { describe, expect, test } from "vitest";
import type { Challenge } from "../challenge";
import { DISC_CHALLENGES } from "./discriminant";

const judged = <K>(list: readonly Challenge<K>[], id: string, change: Partial<K> = {}) => {
  const challenge = list.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("discriminant analysis challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of DISC_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });

  test("a straight boundary cannot separate a small round cloud from the large one around it; QDA can", () => {
    expect(judged(DISC_CHALLENGES, "shape").measure[1]).toMatch(/^3\d %$/);
    expect(judged(DISC_CHALLENGES, "shape", { kind: "qda" }).repaired).toBe(true);
  });

  test("with 6 points per class QDA is lost; LDA, or more points for QDA, repair it", () => {
    expect(judged(DISC_CHALLENGES, "few").repaired).toBe(false);
    expect(judged(DISC_CHALLENGES, "few", { kind: "lda" }).repaired).toBe(true);
    expect(judged(DISC_CHALLENGES, "few", { n: 20 }).repaired).toBe(true);
    expect(judged(DISC_CHALLENGES, "few", { n: 12, kind: "qda" }).repaired).toBe(true);
  });

  test("equal priors on 90 / 10 data do worse than always answering the large class; estimated priors do better", () => {
    expect(Number(judged(DISC_CHALLENGES, "skew").measure[1].replace(" %", ""))).toBeGreaterThan(10);
    expect(judged(DISC_CHALLENGES, "skew", { priors: "estimated" }).repaired).toBe(true);
  });
});

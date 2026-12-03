import { describe, expect, test } from "vitest";
import { CHALLENGES, judge, story, type ChallengeId, type Knobs } from "./descentChallenges";

const of = (id: ChallengeId) => CHALLENGES.find((c) => c.id === id)!;
const after = (id: ChallengeId, change: Partial<Knobs> = {}) => judge(id, { ...of(id).broken, ...change });

describe("the descent challenges", () => {
  test("every challenge starts broken, with a story drawn from the computation", () => {
    for (const challenge of CHALLENGES) {
      expect(after(challenge.id).repaired, challenge.id).toBe(false);
      expect(after(challenge.id).status).toMatch(/^Pas encore/);
      expect(story(challenge.id)).toMatch(/\.$/);
    }
  });

  test("a step too large or too small is repaired by a reasonable step", () => {
    expect(after("big").status).toMatch(/ne se rapproche jamais/);
    expect(after("big", { eta: 0.95 }).repaired).toBe(false);
    expect(after("big", { eta: 0.4 }).repaired).toBe(true);
    expect(after("small").status).toMatch(/après 30 pas b est encore à/);
    expect(after("small", { eta: 0.1 }).repaired).toBe(true);
  });

  test("in a narrow valley no step is enough; lowering the correlation is", () => {
    expect(after("valley").status).toMatch(/aucun pas ne descend sous 135/);
    expect(after("valley", { eta: 0.5 }).repaired).toBe(false);
    expect(after("valley", { rho: 0.5 }).repaired).toBe(true);
  });

  test("a badly scaled variable needs standardizing, and then a larger step", () => {
    expect(after("scale").status).toMatch(/aucun pas ne descend sous 97/);
    const standardized = after("scale", { scale: 1 });
    expect(standardized.repaired).toBe(false);
    expect(standardized.status).toMatch(/vallée est ronde.*pas/);
    expect(after("scale", { scale: 1, eta: 0.436 }).repaired).toBe(true);
  });

  test("a constant step on one observation is repaired by shrinking it or by larger batches", () => {
    expect(after("constant", { decay: true }).repaired).toBe(true);
    expect(after("constant", { batch: 32 }).repaired).toBe(true);
    expect(after("constant", { batch: 400 }).repaired).toBe(false);
  });

  test("sorted observations are repaired by shuffling them", () => {
    expect(after("sorted", { decay: true }).repaired).toBe(false);
    expect(after("sorted", { sorted: false }).repaired).toBe(true);
  });

  test("a step that blows the descent up is said so", () => {
    expect(after("valley", { eta: 1.2 }).status).toMatch(/diverge/);
  });
});

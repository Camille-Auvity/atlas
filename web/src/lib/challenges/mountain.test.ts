import { describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { MOUNTAIN_CHALLENGES, type MountainKnobs } from "./mountain";

const [valley, big, small] = MOUNTAIN_CHALLENGES;
const judge = (c: typeof valley, change: Partial<MountainKnobs> = {}) => c.judge({ ...c.broken, ...change });

describe("the challenges of the mountain", () => {
  test("all three start broken, the first one open", () => {
    for (const c of MOUNTAIN_CHALLENGES) expect(judge(c).repaired).toBe(false);
    expect(untouched(MOUNTAIN_CHALLENGES).open).toBe("valley");
    expect(MOUNTAIN_CHALLENGES.map((c) => c.id)).toEqual(["valley", "big", "small"]);
  });

  test("a wrong valley: only the starting point repairs it, on the other side of the ridge", () => {
    expect(judge(valley).status).toMatch(/autre creux/);
    expect(judge(valley, { start: [0.7, 0.45] }).repaired).toBe(true);
    expect(judge(valley, { start: [0.7, 0.45] }).status).toMatch(/^Réparé : d’ici/);
    // The step is not the problem: from the left, no step reaches the deep valley.
    for (const eta of [0.005, 0.01, 0.02, 0.04]) expect(judge(valley, { eta }).repaired).toBe(false);
    expect(valley.story()).toMatch(/creux de gauche, à l’altitude −0,61, alors que le creux le plus profond du relief est à −0,92/);
  });

  test("a step too large for a narrow valley: it leaves the valley, and a small step stays", () => {
    expect(judge(big).measure[1]).toBe("−0,02");
    expect(judge(big).status).toMatch(/repartie sur le plat/);
    for (const eta of [0.002, 0.004, 0.005]) expect(judge(big, { eta }).repaired).toBe(true);
    for (const eta of [0.01, 0.02, 0.03]) expect(judge(big, { eta }).repaired).toBe(false);
    expect(judge(big, { eta: 0.007 }).status).toMatch(/saute encore d’un bord à l’autre/);
  });

  test("a step too small for a wide valley: a larger one arrives, a far too large one does not", () => {
    expect(judge(small).status).toMatch(/trop petit/);
    for (const eta of [0.05, 0.1, 0.2]) expect(judge(small, { eta }).repaired).toBe(true);
    expect(judge(small, { eta: 0.01 }).repaired).toBe(false);
    expect(judge(small, { eta: 0.3 }).repaired).toBe(false);
    expect(judge(small, { eta: 0.3 }).status).toMatch(/dépasse le fond/);
  });

  test("every judgement shows where the walk ends, the floor and the step", () => {
    for (const c of MOUNTAIN_CHALLENGES) {
      const j = judge(c);
      expect(j.measure[0]).toBe("Altitude à l’arrivée");
      expect(j.figures.map(([label]) => label)).toEqual(["Le fond du creux le plus profond", "Pente à l’arrivée", "Pas de descente η"]);
      expect(c.story()).not.toBe("");
      expect(c.offers.length).toBeGreaterThan(0);
    }
  });
});

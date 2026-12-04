import { describe, expect, test } from "vitest";
import type { Challenge } from "../challenge";
import { cutAt, cutInto, found } from "../demos/hierarchy";
import { DAYS, HIERARCHY_CHALLENGES, MERGING, SECTORS, shapeRun, shortRun } from "./hierarchy";

const judged = <K>(list: readonly Challenge<K>[], id: string, change: Partial<K> = {}) => {
  const challenge = list.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("hierarchical clustering challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of HIERARCHY_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });
  test("a trail of points fools the single linkage and no other", () => {
    expect(judged(HIERARCHY_CHALLENGES, "chain").measure[1]).toBe("51 %");
    for (const linkage of ["complete", "average", "ward"] as const) expect(judged(HIERARCHY_CHALLENGES, "chain", { linkage }).repaired, linkage).toBe(true);
  });
  test("a short history gives other sectors the next time, a long one the same", () => {
    expect(DAYS).toContain(HIERARCHY_CHALLENGES[1].broken.days);
    expect(judged(HIERARCHY_CHALLENGES, "short", { days: 125 }).repaired).toBe(false);
    for (const days of [250, 500, 1000]) expect(judged(HIERARCHY_CHALLENGES, "short", { days }).repaired, `${days}`).toBe(true);
    expect(judged(HIERARCHY_CHALLENGES, "short", { days: 250 }).measure[1]).toBe("12 sur 12");
  });
  test("isolated points need groups of their own, but not too many", () => {
    for (const [groups, met] of [[3, false], [4, false], [5, true], [6, true], [7, false], [10, false]] as const) {
      expect(judged(HIERARCHY_CHALLENGES, "stray", { groups }).repaired, `${groups}`).toBe(met);
    }
    expect(judged(HIERARCHY_CHALLENGES, "stray", { groups: 4 }).status).toMatch(/points isolés/);
    expect(judged(HIERARCHY_CHALLENGES, "stray", { groups: 8 }).status).toMatch(/trop bas/);
  });
  test("each setting is computed once", () => {
    expect(shortRun(60)).toBe(shortRun(60));
    expect(shapeRun("long", "single")).toBe(shapeRun("long", "single"));
  });
});

describe("the data of the three parts", () => {
  test("the points merged one by one end up in three clear groups before the two last merges", () => {
    const { points, names, merges } = MERGING;
    expect(names).toHaveLength(points.length);
    const [before, after] = [merges[points.length - 4].height, merges[points.length - 3].height];
    expect(after).toBeGreaterThan(2 * before);
  });
  test("each shape of cloud is best served by another linkage", () => {
    expect(shapeRun("long", "single").found).toBe(1);
    expect(shapeRun("long", "ward").found).toBeLessThan(0.7);
    expect(shapeRun("unequal", "average").found).toBeGreaterThan(0.95);
    expect(shapeRun("unequal", "ward").found).toBeLessThan(0.8);
    expect(shapeRun("round", "ward").found).toBe(1);
  });
  test("two years of returns are enough to draw the four sectors", () => {
    const { merges, returns } = SECTORS;
    expect(found(cutInto(merges, 4), returns.sector)).toBe(1);
    expect(cutAt(merges, 1)).toBe(4);
  });
});

import { describe, expect, test } from "vitest";
import { cloudOf, cutRun, FIRST_NEIGHBOURS, graphRun, groupsIn, knobsOf, NEIGHBOURS, SHAPES, SPECTRAL_CHALLENGES } from "./spectral";

describe("the clouds and the runs", () => {
  test("a cloud is drawn once, and the groups are counted", () => {
    expect(cloudOf("rings")).toBe(cloudOf("rings"));
    expect(SHAPES.map(groupsIn)).toEqual([2, 2, 3]);
  });

  test("the graph of the rings: in crumbs with 3 neighbours, in two pieces with 10, linked across with 40", () => {
    expect(graphRun("rings", 3).pieces).toBe(12);
    expect(graphRun("rings", 10).pieces).toBe(2);
    expect(graphRun("rings", 10).cross).toBe(0);
    expect(graphRun("rings", 40).cross).toBeGreaterThan(0.04);
    expect(graphRun("rings", 10)).toBe(graphRun("rings", 10));
  });

  test("the first eigenvalues: three null ones for three round groups, whose jump is found", () => {
    const g = graphRun("blobs", FIRST_NEIGHBOURS);
    expect(g.values.slice(0, 3).every((v) => v < 1e-9)).toBe(true);
    expect(g.values[3]).toBeGreaterThan(0.05);
    expect(g.suggested).toBe(3);
    expect(g.values).toHaveLength(10);
  });

  test("spectral clustering finds both curved shapes where k-means does not, and no worse on balls", () => {
    for (const shape of ["crescents", "rings"] as const) {
      const c = cutRun(shape, 10, 2);
      expect(c.right).toBe(1);
      expect(c.plain).toBeLessThan(0.7);
      expect(c.cut).toBeLessThan(c.plainCut);
    }
    const balls = cutRun("blobs", 10, 3);
    expect(balls.right).toBe(1);
    expect(balls.plain).toBe(1);
  });

  test("the scores along the neighbours of the rings", () => {
    expect(NEIGHBOURS.map((n) => Math.round(100 * cutRun("rings", n, 2).right))).toEqual([59, 66, 100, 100, 100, 79, 58]);
  });
});

describe("the broken settings", () => {
  const [few, many, count] = SPECTRAL_CHALLENGES;
  const right = (c: (typeof SPECTRAL_CHALLENGES)[number], neighbours: number, groups = 2) => c.judge(knobsOf(c, { neighbours, groups })).repaired;

  test("each starts broken, and says what is wrong in figures", () => {
    expect(SPECTRAL_CHALLENGES.map((c) => c.judge(c.broken).repaired)).toEqual([false, false, false]);
    expect(few.story()).toMatch(/3 voisins.*12 morceaux/);
    expect(many.story()).toMatch(/40 voisins.*4,4 % du poids relie les deux groupes.*58 %/);
    expect(count.story()).toMatch(/3 morceaux.*2 groupes.*67 %/);
  });

  test("the crumbs are repaired by 8 to 15 neighbours, and neither 5 nor 25 do", () => {
    expect([3, 5, 8, 10, 15, 25].map((n) => right(few, n))).toEqual([false, false, true, true, true, false]);
  });

  test("the linked graph is repaired by fewer neighbours", () => {
    expect([40, 25, 15, 10, 8].map((n) => right(many, n))).toEqual([false, false, true, true, true]);
  });

  test("the count is repaired by asking for 3 groups, not 2, 4 or 5", () => {
    expect([2, 3, 4, 5].map((k) => right(count, FIRST_NEIGHBOURS, k))).toEqual([false, true, false, false]);
    expect(count.judge({ neighbours: 10, groups: 3 }).figures[1]).toEqual(["Groupes suggérés par les valeurs propres", "3"]);
  });

  test("a challenge reads only its own control", () => {
    expect(knobsOf(count, { neighbours: 40, groups: 3 })).toEqual({ neighbours: 10, groups: 3 });
    expect(knobsOf(few, { neighbours: 8, groups: 4 })).toEqual({ neighbours: 8, groups: 2 });
    expect(few.judge({ neighbours: 10, groups: 5 }).measure[1]).toBe("100 %");
  });
});

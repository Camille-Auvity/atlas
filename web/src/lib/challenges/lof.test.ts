import { describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { aucCurve, fieldOf, flagsOf, KS, LOF_CHALLENGES, lofRun, RULES, setupOf, spotRow, SPOTS, worldOf, type LofChallenge, type LofKnobs } from "./lof";

const byId = (id: string) => LOF_CHALLENGES.find((c) => c.id === id) as LofChallenge;
const set = (c: LofChallenge, patch: Partial<LofKnobs>) => c.judge({ ...c.broken, ...patch });

describe("local outlier factor: a run", () => {
  test("it is cached, and the curves cover k = 1 to 50", () => {
    const setup = { world: "densities" as const, k: 10, method: "lof" as const };
    expect(lofRun(setup)).toBe(lofRun(setup));
    expect(lofRun(setup).planted).toBe(10);
    expect(aucCurve("densities", "lof")).toHaveLength(50);
    expect(aucCurve("densities", "lof")[9]).toBeCloseTo(lofRun(setup).auc, 10);
  });
  test("the field has a shade for every cell, dark in the tight cloud and light far from the data, and the distance field marks the loose cloud", () => {
    const field = fieldOf("densities", 10);
    expect(field.lof).toHaveLength(1040);
    expect(field.lof.every((v) => v >= 0 && v <= 1)).toBe(true);
    // Cell at (0.27, 0.5): column 10 (0.275), line 13.
    const at = (x: number, y: number) => Math.floor(y * 26) * 40 + Math.floor(x * 40);
    expect(field.lof[at(0.27, 0.5)]).toBeLessThan(0.1);
    expect(field.lof[at(0.55, 0.9)]).toBeGreaterThan(0.5);
    // The loose cloud is ordinary for the factor and far for the distance.
    expect(field.lof[at(0.7, 0.5)]).toBeLessThan(0.15);
    expect(field.distance[at(0.7, 0.5)]).toBeGreaterThan(field.lof[at(0.7, 0.5)] + 0.3);
  });
  test("the three spots of the densities world are a tight point, a loose-edge point and a planted anomaly", () => {
    const { rows } = worldOf("densities");
    expect(SPOTS.map((s) => rows[spotRow(s)].y)).toEqual([0, 0, 1]);
    expect(rows[spotRow("tight")].x[0]).toBeLessThan(0.4);
    expect(rows[spotRow("loose")].x[0]).toBeGreaterThan(0.4);
  });
});

describe("local outlier factor: the broken fits", () => {
  test("every challenge starts broken and says so", () => {
    for (const c of LOF_CHALLENGES) {
      const j = c.judge(c.broken);
      expect(j.repaired, c.id).toBe(false);
      expect(j.status, c.id).toMatch(/^Pas encore/);
      expect(c.story().length, c.id).toBeGreaterThan(40);
    }
    expect(Object.keys(untouched(LOF_CHALLENGES).knobs)).toEqual(["loose", "group", "threshold"]);
  });

  test("the distance to the 10th neighbour accuses the loose cloud; the local factor repairs it", () => {
    const loose = byId("loose");
    expect(set(loose, { method: "distance" }).measure[1]).toBe("0 / 10");
    expect(set(loose, { method: "lof" }).repaired).toBe(true);
    expect(set(loose, { method: "lof" }).measure[1]).toBe("9 / 10");
  });

  test("a small group hides for small k: 15 neighbours and more repair it", () => {
    const group = byId("group");
    expect(KS.filter((k) => set(group, { k }).repaired)).toEqual([15, 20, 50]);
    expect(set(group, { k: 5 }).measure[1]).toBe("4 / 10");
    expect(set(group, { k: 5 }).status).toMatch(/il se juge lui-même/);
    expect(set(group, { k: 10 }).status).toMatch(/pas encore assez grand/);
  });

  test("a threshold at 1 flags most of the points; 2 and the highest 5 % repair it", () => {
    const threshold = byId("threshold");
    expect(RULES.filter((rule) => set(threshold, { rule }).repaired)).toEqual(["above2", "top5"]);
    const run = lofRun(setupOf("threshold", threshold.broken));
    expect(flagsOf("above1", run.scores).filter(Boolean).length).toBeGreaterThan(0.6 * run.rows.length);
    expect(set(threshold, { rule: "above1" }).status).toMatch(/alertes, dont 6 % seulement sont justes/);
  });
});

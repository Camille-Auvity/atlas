import { describe, expect, test } from "vitest";
import type { Challenge } from "../challenge";
import { DBSCAN_CHALLENGES, HANDFUL, LOOKED, shapeRun, trialRun } from "./dbscan";

const judged = <K>(list: readonly Challenge<K>[], id: string, change: Partial<K> = {}) => {
  const challenge = list.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("DBSCAN challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of DBSCAN_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });
  test("the crescents appear with a radius neither too short nor too long", () => {
    for (const eps of [0.05, 0.06, 0.07]) expect(judged(DBSCAN_CHALLENGES, "short", { eps }).repaired, `${eps}`).toBe(true);
    expect(judged(DBSCAN_CHALLENGES, "short", { eps: 0.04 }).status).toMatch(/trop court/);
    expect(judged(DBSCAN_CHALLENGES, "short", { eps: 0.1 }).status).toMatch(/trop long/);
  });
  test("asking for more neighbours stops stray points from joining two clouds, up to a point", () => {
    for (const minPts of [4, 10, 30]) expect(judged(DBSCAN_CHALLENGES, "bridge", { minPts }).repaired, `${minPts}`).toBe(true);
    expect(judged(DBSCAN_CHALLENGES, "bridge", { minPts: 3 }).status).toMatch(/relais/);
    expect(judged(DBSCAN_CHALLENGES, "bridge", { minPts: 60 }).status).toMatch(/trop exigeant/);
  });
  test("the odd days are flagged by a shorter radius, without raising the alarm everywhere", () => {
    expect(judged(DBSCAN_CHALLENGES, "odd").measure[1]).toBe("1 sur 10");
    for (const eps of [0.08, 0.12, 0.18]) expect(judged(DBSCAN_CHALLENGES, "odd", { eps }).repaired, `${eps}`).toBe(true);
    expect(judged(DBSCAN_CHALLENGES, "odd", { eps: 0.2 }).status).toMatch(/passent/);
    expect(judged(DBSCAN_CHALLENGES, "odd", { eps: 0.04 }).status).toMatch(/fausses alertes/);
  });
  test("each setting is computed once", () => {
    const knobs = DBSCAN_CHALLENGES[0].broken;
    expect(trialRun("short", knobs)).toBe(trialRun("short", knobs));
    expect(shapeRun("rings", 0.07)).toBe(shapeRun("rings", 0.07));
  });
});

describe("the data of the three parts", () => {
  test("the point looked at first is at the core, among points of all three kinds", () => {
    const { run } = HANDFUL;
    expect(run.kinds[LOOKED]).toBe("core");
    for (const kind of ["core", "border", "noise"]) expect(run.kinds).toContain(kind);
  });
  test("one radius finds the rings and the crescents, none the groups of unequal density", () => {
    expect(shapeRun("crescents", 0.06).found).toBe(1);
    expect(shapeRun("rings", 0.1).found).toBe(1);
    expect(shapeRun("rings", 0.1).kmeans).toBeLessThan(0.8);
    for (let eps = 0.01; eps <= 0.2; eps += 0.005) expect(shapeRun("densities", Math.round(eps * 1000) / 1000).found).toBeLessThan(0.75);
  });
});

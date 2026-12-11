import { describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { ETAS, GRADIENT_CHALLENGES, lossRun, MOST_TREES, PATIENCES, stepRun, stopped, type GradientChallenge, type GradientKnobs } from "./gradient";

const byId = (id: string) => GRADIENT_CHALLENGES.find((c) => c.id === id) as GradientChallenge;
const set = (c: GradientChallenge, patch: Partial<GradientKnobs>) => c.judge({ ...c.broken, ...patch });

describe("gradient boosting: the runs", () => {
  test("they are cached, and a model has all its trees", () => {
    expect(lossRun("absolute", true)).toBe(lossRun("absolute", true));
    expect(stepRun(0.1)).toBe(stepRun(0.1));
    expect(stepRun(0.1).model.trees).toHaveLength(MOST_TREES);
    expect(stepRun(0.1).valid).toHaveLength(MOST_TREES + 1);
  });
  test("a smaller step needs many more trees to reach its best point", () => {
    const best = ETAS.map((eta) => stepRun(eta).best);
    expect(best[0]).toBeGreaterThan(8 * best[2]);
    expect([...best].sort((a, b) => b - a)).toEqual(best);
  });
  test("stopping early keeps the trees added while waiting", () => {
    const run = stepRun(0.1);
    expect(stopped(0.1, 0).kept).toBe(MOST_TREES);
    const s = stopped(0.1, 20);
    expect(s.kept).toBeGreaterThan(run.best);
    expect(s.kept).toBeLessThan(run.best + 21);
    expect(s.test).toBe(run.test[s.kept]);
  });
});

describe("gradient boosting: the broken fits", () => {
  test("every challenge starts broken and says so", () => {
    for (const c of GRADIENT_CHALLENGES) {
      const j = c.judge(c.broken);
      expect(j.repaired, c.id).toBe(false);
      expect(j.status, c.id).toMatch(/^Pas encore/);
      expect(c.story().length, c.id).toBeGreaterThan(60);
    }
    expect(Object.keys(untouched(GRADIENT_CHALLENGES).knobs)).toEqual(["outliers", "step", "stop"]);
  });

  test("wild points: only the absolute loss brings the curve back; Huber is better but not enough", () => {
    const c = byId("outliers");
    const d = (loss: "squared" | "absolute" | "huber") => Number(set(c, { loss }).measure[1].replace(",", "."));
    expect(set(c, { loss: "absolute" }).repaired).toBe(true);
    expect(set(c, { loss: "huber" }).repaired).toBe(false);
    expect(d("huber")).toBeLessThan(d("squared"));
    expect(d("absolute")).toBeLessThan(0.1);
    expect(set(c, { loss: "huber" }).status).toMatch(/Huber garde un tirage/);
  });

  test("a small step: between about 60 and 250 trees repair it, as does a step of 0.1 at 30 trees", () => {
    const c = byId("step");
    const ok = (patch: Partial<GradientKnobs>) => set(c, patch).repaired;
    expect(ok({ trees: 30 })).toBe(false);
    expect(set(c, { trees: 30 }).status).toMatch(/il manque des arbres/);
    expect(ok({ trees: 100 })).toBe(true);
    expect(ok({ trees: 300 })).toBe(false);
    expect(set(c, { trees: 300 }).status).toMatch(/a dépassé son meilleur point/);
    expect(ok({ eta: 0.1 })).toBe(true);
    expect(ok({ eta: 1 })).toBe(false);
  });

  test("no brake: a patience of 5 or 20 repairs it, 60 waits too long", () => {
    const c = byId("stop");
    expect(PATIENCES.filter((patience) => set(c, { patience }).repaired)).toEqual([5, 20]);
    expect(set(c, { patience: 0 }).status).toMatch(/jusqu’au bout/);
    expect(set(c, { patience: 60 }).status).toMatch(/60 de trop/);
  });
});

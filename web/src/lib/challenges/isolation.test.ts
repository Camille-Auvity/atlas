import { describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { alertQuality } from "../demos/isolation";
import { flagsOf, ISO_CHALLENGES, isoRun, RULES, setupOf, SUBSAMPLES, TREE_COUNTS, type IsoChallenge, type IsoKnobs } from "./isolation";

const byId = (id: string) => ISO_CHALLENGES.find((c) => c.id === id) as IsoChallenge;
const set = (c: IsoChallenge, patch: Partial<IsoKnobs>) => c.judge({ ...c.broken, ...patch });

describe("isolation forest: a run", () => {
  test("it is cached, deterministic, and its history ends at the AUC of the whole forest", () => {
    const setup = { world: "round" as const, trees: 30, subsample: 32 };
    expect(isoRun(setup)).toBe(isoRun(setup));
    expect(isoRun(setup).history).toHaveLength(30);
    expect(isoRun(setup).history[29]).toBeCloseTo(isoRun(setup).auc, 10);
    expect(isoRun(setup).planted).toBe(15);
  });
});

describe("isolation forest: the broken fits", () => {
  test("every challenge starts broken and says so", () => {
    for (const c of ISO_CHALLENGES) {
      const j = c.judge(c.broken);
      expect(j.repaired, c.id).toBe(false);
      expect(j.status, c.id).toMatch(/^Pas encore/);
      expect(c.story().length, c.id).toBeGreaterThan(40);
    }
    expect(Object.keys(untouched(ISO_CHALLENGES).knobs)).toEqual(["mask", "few", "alerts"]);
  });

  test("a group of anomalies is hidden by a large subsample: 32 points or fewer repair it, 64 do not", () => {
    const mask = byId("mask");
    const repairs = SUBSAMPLES.filter((subsample) => set(mask, { subsample }).repaired);
    expect(repairs).toEqual([8, 16, 32]);
    expect(set(mask, { subsample: 256 }).measure[1]).toBe("16 / 40");
    expect(set(mask, { subsample: 16 }).measure[1]).toBe("40 / 40");
  });

  test("a few trees are too noisy: 30 and 100 repair it", () => {
    const few = byId("few");
    expect(TREE_COUNTS.filter((trees) => set(few, { trees }).repaired)).toEqual([30, 100]);
    expect(set(few, { trees: 3 }).measure[1]).toBe("6 / 15");
  });

  test("a threshold at 0.5 gives too many alerts; 0.6 and the highest 5 % repair it, the others do not", () => {
    const alerts = byId("alerts");
    expect(RULES.filter((rule) => set(alerts, { rule }).repaired)).toEqual(["above60", "top5"]);
    const run = isoRun(setupOf("alerts", alerts.broken));
    expect(alertQuality(flagsOf("above50", run.scores), run.anomalies).alerts).toBeGreaterThan(30);
    expect(set(alerts, { rule: "above70" }).status).toMatch(/seulement des anomalies sont retrouvées/);
    expect(set(alerts, { rule: "above50" }).status).toMatch(/alertes, dont 36 % seulement sont justes/);
  });

  test("the knobs a challenge does not offer do not change its verdict", () => {
    const mask = byId("mask");
    expect(set(mask, { subsample: 16, trees: 1, rule: "top20" }).repaired).toBe(true);
    const few = byId("few");
    expect(set(few, { trees: 100, subsample: 256, rule: "top20" }).repaired).toBe(true);
  });
});

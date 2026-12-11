import { describe, expect, test } from "vitest";
import { data, elbow, errorCurve, FIRST_RANK, fit, knobsOf, NMF_CHALLENGES, pcaRun, ROUNDS, SEEDS, SHOWN } from "./nmf";

describe("the runs", () => {
  test("the images are drawn once, and a run is cached", () => {
    expect(data()).toBe(data());
    expect(fit(4, 50)).toBe(fit(4, 50));
  });
  test("four components read four bars", () => {
    const r = fit(4, 300);
    expect(r.readable).toBe(1);
    expect(r.recovered).toBe(1);
    expect(r.parts).toHaveLength(4);
    expect(r.rebuilt).toHaveLength(SHOWN);
    expect(r.nearest.map((n) => n.part).sort()).toEqual([0, 1, 2, 3]);
  });
  test("the rounds: blotches at first, the bars from 20 updates on", () => {
    expect(ROUNDS.map((n) => fit(4, n).readable)).toEqual([0, 0, 0, 0.5, 1, 1, 1]);
    expect(ROUNDS.map((n) => Math.round(1000 * fit(4, n).error))).toEqual([875, 532, 489, 317, 142, 65, 62]);
  });
  test("every start finds them", () => {
    expect(SEEDS.map((s) => fit(4, 300, s).readable)).toEqual([1, 1, 1, 1, 1, 1]);
  });
  test("PCA beside it: a hair lower error, no part, a third of its weight negative", () => {
    const p = pcaRun(4);
    expect(p.error).toBeLessThan(fit(4, 300).error);
    expect(p.negative).toBeGreaterThan(0.3);
    expect(p.components).toHaveLength(4);
  });
  test("the error curve falls to 4 components and then hardly moves", () => {
    const c = errorCurve();
    expect(c.nmf.map((e) => Math.round(100 * e))).toEqual([53, 42, 28, 6, 6, 6, 6, 6]);
    expect(c.pca.every((e, i) => e <= c.nmf[i] + 1e-9)).toBe(true);
    expect(elbow()).toBe(4);
  });
});

describe("the broken settings", () => {
  const [few, many, early] = NMF_CHALLENGES;
  const met = (c: (typeof NMF_CHALLENGES)[number], k: { rank?: number; rounds?: number }) => c.judge(knobsOf(c, { rank: FIRST_RANK, rounds: 300, ...k })).repaired;

  test("each starts broken, and says what is wrong in figures", () => {
    expect(NMF_CHALLENGES.map((c) => c.judge(c.broken).repaired)).toEqual([false, false, false]);
    expect(few.story()).toMatch(/2 composantes pour 4 barres.*0 % des barres.*0,42/);
    expect(many.story()).toMatch(/8 composantes pour 4 barres.*50 % seulement sont lisibles.*0,003/);
    expect(early.story()).toMatch(/2 mises à jour.*0 % sont lisibles.*0,53.*0,06/);
  });
  test("too few components: every count from 4 reads all the bars", () => {
    expect([1, 2, 3, 4, 5, 8].map((rank) => met(few, { rank }))).toEqual([false, false, false, true, true, true]);
  });
  test("too many: only 4 components are all readable", () => {
    expect([3, 4, 5, 6, 8].map((rank) => met(many, { rank }))).toEqual([false, true, false, false, false]);
  });
  test("stopped too early: 20 updates repair it, 10 do not", () => {
    expect([0, 2, 5, 10, 20, 50].map((rounds) => met(early, { rounds }))).toEqual([false, false, false, false, true, true]);
  });
  test("a challenge reads only its own control", () => {
    expect(knobsOf(early, { rank: 8, rounds: 20 })).toEqual({ rank: 4, rounds: 20 });
    expect(knobsOf(few, { rank: 5, rounds: 2 })).toEqual({ rank: 5, rounds: 300 });
  });
});

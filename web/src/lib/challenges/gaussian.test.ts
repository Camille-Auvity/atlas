import { describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { AMPLITUDES, evidenceGrid, FIRST, GP_CHALLENGES, LENGTHS, NEW_X, NEW_Y, NOISES, ORDER, PROBES, POINTS, run, SEEN, truth, type GpChallenge, type GpKnobs } from "./gaussian";

const byId = (id: string) => GP_CHALLENGES.find((c) => c.id === id) as GpChallenge;
const set = (c: GpChallenge, patch: Partial<GpKnobs>) => c.judge({ ...c.broken, ...patch });

describe("gaussian process: the points and the runs", () => {
  test("sixteen points, a gap in the middle and nothing past 4.4, each near the true curve", () => {
    expect(POINTS).toHaveLength(16);
    expect(POINTS.filter((p) => p.x < 2.2)).toHaveLength(9);
    expect(POINTS.filter((p) => p.x > 3.4)).toHaveLength(7);
    expect(POINTS.some((p) => p.x > 2.2 && p.x < 3.4)).toBe(false);
    expect(Math.max(...POINTS.map((p) => p.x))).toBeLessThan(4.4);
    expect(Math.max(...POINTS.map((p) => Math.abs(p.y - truth(p.x))))).toBeLessThan(0.7);
    expect(NEW_X).toHaveLength(NEW_Y.length);
  });
  test("the order of observation is a permutation of the points", () => {
    expect([...ORDER].sort((a, b) => a - b)).toEqual(POINTS.map((_, i) => i));
    expect(SEEN[SEEN.length - 1]).toBe(POINTS.length);
  });
  test("runs are cached, and at the settings the fiche opens on the band holds about 95 % of new points", () => {
    expect(run(FIRST)).toBe(run(FIRST));
    expect(run(FIRST).rmse).toBeLessThan(0.2);
    expect(run(FIRST).coverage).toBeGreaterThan(0.92);
    expect(run(FIRST).coverage).toBeLessThan(0.99);
  });
  test("the spread falls on a point seen, is half of the prior's in the gap, and is back at it past the data", () => {
    const { at } = run(FIRST);
    expect(at.seen).toBeLessThan(0.3 * at.prior);
    expect(at.gap).toBeGreaterThan(0.35 * at.prior);
    expect(at.gap).toBeLessThan(0.65 * at.prior);
    expect(at.beyond).toBeGreaterThan(0.85 * at.prior);
    expect(PROBES.gap).toBeGreaterThan(2.2);
  });
  test("with no point seen the spread is the prior's everywhere, and each point seen lowers the average spread", () => {
    const none = run(FIRST, 0);
    expect(none.rmse).toBeGreaterThan(0.5);
    expect(none.at.seen).toBeCloseTo(none.at.prior, 6);
    const average = (s: number) => run(FIRST, s).spread.reduce((t, v) => t + v, 0) / run(FIRST, s).spread.length;
    for (let i = 1; i < SEEN.length; i++) expect(average(SEEN[i])).toBeLessThan(average(SEEN[i - 1]));
  });
  test("curves can be drawn from a run, four of them", () => {
    expect(run(FIRST, 16, 4).curves).toHaveLength(4);
    expect(run(FIRST, 16, 4).curves[0]).toHaveLength(81);
  });
});

describe("gaussian process: the evidence grid", () => {
  test("it covers every reach and noise; the evidence picks the setting that generated the points, which is not the lowest error", () => {
    const { cells, chosen, sharpest } = evidenceGrid();
    expect(cells).toHaveLength(LENGTHS.length * NOISES.length);
    expect(chosen.length).toBe(0.8);
    expect(chosen.noise).toBe(0.2);
    expect(chosen.coverage).toBeGreaterThan(0.9);
    expect(sharpest.rmse).toBeLessThan(chosen.rmse);
    expect(sharpest.coverage).toBeLessThan(0.85);
  });
});

describe("gaussian process: the broken settings", () => {
  test("every challenge starts broken and says so", () => {
    for (const c of GP_CHALLENGES) {
      const j = c.judge(c.broken);
      expect(j.repaired, c.id).toBe(false);
      expect(j.status, c.id).toMatch(/^Pas encore/);
      expect(c.story().length, c.id).toBeGreaterThan(60);
    }
    expect(Object.keys(untouched(GP_CHALLENGES).knobs)).toEqual(["short", "sure", "faint"]);
  });
  test("a reach too short: 0.8 and 1.6 repair it, 3.2 is too flat", () => {
    const c = byId("short");
    expect(LENGTHS.filter((length) => set(c, { length }).repaired)).toEqual([0.8, 1.6]);
  });
  test("a noise assumed null: 0.2 and above repair it, 0.1 and below do not", () => {
    const c = byId("sure");
    expect(NOISES.filter((noise) => set(c, { noise }).repaired)).toEqual([0.2, 0.4, 0.8]);
  });
  test("an amplitude too weak: 0.5 and above repair it", () => {
    const c = byId("faint");
    expect(AMPLITUDES.filter((amplitude) => set(c, { amplitude }).repaired)).toEqual([0.5, 1, 2]);
  });
});

import { describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { ANCHORS, CHOICES, GRID_C, GRID_GAMMA, gridRun, KERNEL_CHALLENGES, normalised, scaleRun, shapeRun, similarityField, WIDE_GAMMAS, type KernelChallenge, type KernelKnobs } from "./kernels";

const byId = (id: string) => KERNEL_CHALLENGES.find((c) => c.id === id) as KernelChallenge;
const set = (c: KernelChallenge, patch: Partial<KernelKnobs>) => c.judge({ ...c.broken, ...patch });

describe("kernels: the runs", () => {
  test("they are cached", () => {
    expect(shapeRun("moons", { kind: "rbf", gamma: 3 })).toBe(shapeRun("moons", { kind: "rbf", gamma: 3 }));
    expect(scaleRun(true)).toBe(scaleRun(true));
    expect(gridRun()).toBe(gridRun());
  });
  test("the similarity of a point to itself is 1, and the Gaussian one falls with the distance only", () => {
    const rbf = { kind: "rbf" as const, gamma: 3 };
    expect(normalised(rbf, [0.2, 0.2], [0.2, 0.2])).toBe(1);
    const d = (a: number[]) => normalised(rbf, a, [a[0] + 0.2, a[1]]);
    expect(d([0.1, 0.1])).toBeCloseTo(d([0.7, 0.7]), 12);
    expect(d([0.1, 0.1])).toBeCloseTo(Math.exp(-3 * 0.04), 10);
    const lin = { kind: "linear" as const };
    expect(normalised(lin, [0.1, 0.1], [0.3, 0.1])).toBeLessThan(normalised(lin, [0.7, 0.8], [0.9, 0.8]));
  });
  test("the similarity field has a cell for every point of the plane, scaled to 1", () => {
    const field = similarityField({ kind: "rbf", gamma: 3 }, "middle");
    expect(field).toHaveLength(1040);
    expect(Math.max(...field)).toBeCloseTo(1, 12);
    expect(Math.min(...field)).toBeGreaterThanOrEqual(0);
    expect(ANCHORS.corner[0]).toBeLessThan(ANCHORS.far[0]);
  });
  test("the grid covers every pair, keeps the first lowest on validation, and the best on new points is another", () => {
    const { cells, chosen, best } = gridRun();
    expect(cells).toHaveLength(GRID_C.length * GRID_GAMMA.length);
    expect(Math.min(...cells.map((c) => c.valid))).toBe(chosen.valid);
    expect(cells.find((c) => c.valid === chosen.valid)).toBe(chosen);
    expect(best.test).toBeLessThanOrEqual(chosen.test);
    expect(chosen.test).toBeLessThan(1.5 * best.test);
  });
});

describe("kernels: the broken machines", () => {
  test("every challenge starts broken and says so", () => {
    for (const c of KERNEL_CHALLENGES) {
      const j = c.judge(c.broken);
      expect(j.repaired, c.id).toBe(false);
      expect(j.status, c.id).toMatch(/^Pas encore/);
      expect(c.story().length, c.id).toBeGreaterThan(60);
    }
    expect(Object.keys(untouched(KERNEL_CHALLENGES).knobs)).toEqual(["xor", "wide", "units"]);
  });
  test("crossed corners: every kernel but the linear one repairs it", () => {
    const c = byId("xor");
    expect(CHOICES.filter((kernel) => set(c, { kernel }).repaired)).toEqual(["poly2", "poly5", "rbf"]);
    expect(set(c, { kernel: "linear" }).measure[1]).toMatch(/^2\d,\d %$/);
  });
  test("a ring: a Gaussian kernel of reach 0.1 or 0.3 is too wide, 1 and more repair it", () => {
    const c = byId("wide");
    expect(WIDE_GAMMAS.filter((gamma) => set(c, { gamma }).repaired)).toEqual([1, 3, 10]);
    expect(set(c, { gamma: 0.3 }).status).toMatch(/encore trop large/);
  });
  test("a column in big units: scaling the columns repairs it", () => {
    const c = byId("units");
    expect(set(c, { scaled: false }).repaired).toBe(false);
    expect(set(c, { scaled: true }).repaired).toBe(true);
    expect(set(c, { scaled: false }).status).toMatch(/une colonne écrase l’autre/);
  });
});

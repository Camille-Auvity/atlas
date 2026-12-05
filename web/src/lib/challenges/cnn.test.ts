import { describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { chainRun, CNN_CHALLENGES, fieldRun, learnt, trialRun, type CnnKnobs } from "./cnn";

const by = (id: string) => CNN_CHALLENGES.find((c) => c.id === id)!;
const knobs = (id: string, set: Partial<CnnKnobs>) => ({ ...by(id).broken, ...set });
const judge = (id: string, set: Partial<CnnKnobs>) => by(id).judge(knobs(id, set));
const score = (id: "once" | "place" | "field", set: Partial<CnnKnobs>) => trialRun(id, knobs(id, set)).fresh;

describe("the data of the three parts", () => {
  test("the network of the first part names a clean bar wherever it is put", () => {
    for (const shape of [0, 1, 2]) {
      for (const [row, column] of [[0, 0], [3, 5], [7, 7]]) expect(chainRun(shape, row, column).answer).toBe(shape);
    }
  });

  test("its filters are learnt pass after pass, from a start that names little", () => {
    const run = learnt();
    expect(run.steps).toHaveLength(run.accuracy.length);
    expect(run.accuracy[0]).toBeLessThan(0.6);
    expect(run.accuracy[run.accuracy.length - 1]).toBeGreaterThan(0.9);
  });

  test("what one cell sees grows with the layers, faster with a pooling, and the weights with them", () => {
    expect(fieldRun(1, false)).toEqual({ view: 3, weights: 40 });
    expect(fieldRun(2, false)).toEqual({ view: 5, weights: 188 });
    expect(fieldRun(2, true).view).toBe(10);
    expect(fieldRun(2, true).weights).toBe(188);
  });
});

describe("the three broken networks", () => {
  test("each one starts broken, and says what goes wrong", () => {
    const state = untouched(CNN_CHALLENGES);
    expect(CNN_CHALLENGES.map((c) => c.id)).toEqual(["once", "place", "field"]);
    for (const c of CNN_CHALLENGES) {
      const verdict = c.judge(state.knobs[c.id]);
      expect(verdict.repaired).toBe(false);
      expect(verdict.status).toMatch(/^Pas encore : .*\.$/);
      expect(c.story().endsWith(".")).toBe(true);
    }
  });

  test("shown one corner only, a layer linked to every pixel is lost elsewhere; filters that slide are not", () => {
    for (const once of ["none", "wider", "longer"] as const) {
      expect(trialRun("once", knobs("once", { once })).seen).toBe(1);
      expect(score("once", { once })).toBeLessThan(0.55);
    }
    expect(judge("once", { once: "conv" }).repaired).toBe(true);
  });

  test("one maximum per map forgets where: neither filters nor passes bring it back, two halves do", () => {
    for (const place of ["none", "more", "longer"] as const) expect(score("place", { place })).toBeLessThan(0.6);
    expect(judge("place", { place: "halves" })).toMatchObject({ repaired: true, measure: ["Justesse sur de nouvelles images", "100 %"] });
  });

  test("two bars too far apart for a cell to see both: a larger filter or a second layer joins them", () => {
    for (const field of ["none", "more"] as const) {
      expect(score("field", { field })).toBeLessThan(0.6);
      expect(trialRun("field", knobs("field", { field })).view).toBe(3);
    }
    for (const field of ["wide", "deeper"] as const) expect(judge("field", { field }).repaired).toBe(true);
    expect(trialRun("field", knobs("field", { field: "deeper" })).view).toBe(8);
  });
});

test("each trial shows a few of the examples learnt, those of the first one all in the same corner", () => {
  const { taught } = trialRun("once", CNN_CHALLENGES[0].broken);
  expect(taught).toHaveLength(3);
  for (const image of taught) image.forEach((row, r) => row.forEach((v, c) => { if (v > 0.6) expect(Math.max(r, c)).toBeLessThan(5); }));
});

import { describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { CONV_CHALLENGES, filterRun, sizeRun, slideRun, trialRun, type ConvKnobs } from "./convolution";

const by = (id: string) => CONV_CHALLENGES.find((c) => c.id === id)!;
const knobs = (id: string, set: Partial<ConvKnobs>) => ({ ...by(id).broken, ...set });
const judge = (id: string, set: Partial<ConvKnobs>) => by(id).judge(knobs(id, set));

describe("the data of the three parts", () => {
  test("step after step the window moves along a row, then down", () => {
    expect(slideRun("vertical", 1)).toMatchObject({ row: 0, column: 0 });
    expect(slideRun("vertical", 7)).toMatchObject({ row: 1, column: 0 });
    expect(slideRun("vertical", 14)).toMatchObject({ row: 2, column: 1, value: 3 });
    expect(slideRun("horizontal", 14).value).toBe(0);
  });

  test("each filter has its own strongest answer on the drawing", () => {
    expect(filterRun("vertical").strongest).toBe(3);
    expect(filterRun("blur").strongest).toBeCloseTo(1, 12);
    expect(filterRun("sharpen").strongest).toBe(5);
  });

  test("the margin keeps the side, the stride divides it, and the weights stay those of the filter", () => {
    expect(sizeRun(3, 1, 0)).toEqual({ side: 26, weights: 10, dense: 530660, unread: 0 });
    expect(sizeRun(3, 1, 1).side).toBe(28);
    expect(sizeRun(3, 4, 0)).toMatchObject({ side: 7, weights: 10, unread: 1 });
  });
});

describe("the three broken filters", () => {
  test("each one starts broken, and says what goes wrong", () => {
    const state = untouched(CONV_CHALLENGES);
    expect(CONV_CHALLENGES.map((c) => c.id)).toEqual(["bright", "stride", "turned"]);
    for (const c of CONV_CHALLENGES) {
      const verdict = c.judge(state.knobs[c.id]);
      expect(verdict.repaired).toBe(false);
      expect(verdict.status).toMatch(/^Pas encore : .*\.$/);
      expect(c.story().endsWith(".")).toBe(true);
    }
  });

  test("a bright area fools a filter of ones; neither threshold nor stronger weights change it, weights summing to nothing do", () => {
    for (const bright of ["none", "threshold", "double"] as const) expect(judge("bright", { bright }).measure[1]).toBe("4");
    expect(judge("bright", { bright: "centre" })).toMatchObject({ repaired: true, measure: ["Fausses alarmes", "0"] });
    expect(trialRun("bright", knobs("bright", { bright: "centre" })).found).toBe(1);
  });

  test("a filter that skips places misses the cross there, whatever the threshold", () => {
    const found = (stride: ConvKnobs["stride"]) => judge("stride", { stride }).measure[1];
    expect(found("none")).toBe("9 sur 81");
    expect(found("low")).toBe("9 sur 81");
    expect(found("two")).toBe("25 sur 81");
    expect(found("one")).toBe("81 sur 81");
    expect(judge("stride", { stride: "one" }).repaired).toBe(true);
    expect(judge("stride", { stride: "two" }).repaired).toBe(false);
  });

  test("one filter sees one direction; a lower threshold brings false alarms, four filters find the four shapes", () => {
    const run = (turned: ConvKnobs["turned"]) => trialRun("turned", knobs("turned", { turned }));
    expect(run("none")).toMatchObject({ found: 1, wrong: [] });
    expect(run("double").found).toBe(1);
    expect(run("low").found).toBeLessThan(4);
    expect(run("low").wrong.length).toBeGreaterThan(0);
    expect(run("four")).toMatchObject({ found: 4, wrong: [] });
    expect(judge("turned", { turned: "four" }).repaired).toBe(true);
  });
});

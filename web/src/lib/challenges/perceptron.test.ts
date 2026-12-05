import { describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { corrections, gapRun, mingleRun, MINGLE_PASSES, PERCEPTRON_CHALLENGES, trialRun, type PerceptronKnobs } from "./perceptron";

const by = (id: string) => PERCEPTRON_CHALLENGES.find((c) => c.id === id)!;
const judge = (id: string, knobs: Partial<PerceptronKnobs>) => by(id).judge({ ...by(id).broken, ...knobs });

describe("the data of the three parts", () => {
  test("each correction is told with the line before it, the line after and what is left wrong", () => {
    const steps = corrections(6);
    expect(steps).toHaveLength(12);
    expect(steps[0].before).toEqual({ w: [0, 0], b: 0 });
    steps.slice(1).forEach((s, i) => expect(s.before).toEqual(steps[i].after));
    expect(steps[11].left).toBe(0);
  });

  test("a narrower corridor asks for more corrections, under a higher ceiling", () => {
    const wide = gapRun(0.6);
    const narrow = gapRun(0.1);
    expect(narrow.corrections).toBeGreaterThan(wide.corrections);
    expect(narrow.ceiling).toBeGreaterThan(wide.ceiling);
    for (let g = 1; g <= 16; g++) {
      const run = gapRun(g / 20);
      expect(run.corrections).toBeLessThanOrEqual(run.ceiling);
    }
  });

  test("on mingled classes the line of the moment goes up and down while the one in the pocket only improves", () => {
    const runs = Array.from({ length: MINGLE_PASSES }, (_, i) => mingleRun(i + 1));
    expect(runs.some((r, i) => i > 0 && r.errors > runs[i - 1].errors)).toBe(true);
    runs.forEach((r, i) => {
      expect(r.best).toBeLessThanOrEqual(r.errors);
      if (i > 0) expect(r.best).toBeLessThanOrEqual(runs[i - 1].best);
    });
  });
});

describe("the three broken perceptrons", () => {
  test("each one starts broken, and says what goes wrong", () => {
    const state = untouched(PERCEPTRON_CHALLENGES);
    expect(PERCEPTRON_CHALLENGES.map((c) => c.id)).toEqual(["last", "xor", "tight"]);
    for (const c of PERCEPTRON_CHALLENGES) {
      const verdict = c.judge(state.knobs[c.id]);
      expect(verdict.repaired).toBe(false);
      expect(verdict.status).toMatch(/^Pas encore : .*\.$/);
      expect(c.story().endsWith(".")).toBe(true);
    }
  });

  test("the last line depends on when one stops; the one in the pocket or the mean line does not so much", () => {
    for (const keep of ["pocket", "average"] as const) expect(judge("last", { keep }).repaired).toBe(true);
  });

  test("no line separates the exclusive or: only the product of the two variables opens a way", () => {
    for (const extra of ["x1sq", "x2sq"] as const) expect(judge("xor", { extra }).repaired).toBe(false);
    expect(judge("xor", { extra: "product" }).repaired).toBe(true);
    expect(trialRun("xor", { ...by("xor").broken, extra: "product" }).wrong).toEqual([]);
  });

  test("a line that stops among the points errs on new ones; asked for room it settles in the middle", () => {
    expect(judge("tight", { room: 1 }).repaired).toBe(false);
    for (const room of [2, 5, 10]) expect(judge("tight", { room }).repaired).toBe(true);
  });
});

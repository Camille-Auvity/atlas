import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { beforeAll, describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { course, parseDigits, type Course } from "../demos/digits";
import { digitChallenges, digitTrial, type DigitChallenge, type DigitKnobs, type FewFix, type InvertFix, type ShiftFix } from "./digits";

let learnt: Course;
let challenges: readonly DigitChallenge[];

beforeAll(() => {
  learnt = course(parseDigits(gunzipSync(readFileSync("public/data/mnist.bin"))));
  learnt.finish();
  challenges = digitChallenges(learnt);
}, 60000);

const by = (id: string) => challenges.find((c) => c.id === id)!;
const judge = (id: string, set: Partial<DigitKnobs>) => by(id).judge({ ...by(id).broken, ...set });
const share = (id: DigitChallenge["id"], set: Partial<DigitKnobs>) => digitTrial(learnt, id, { ...by(id).broken, ...set }).share;

describe("the three broken readings", () => {
  test("each one starts broken, and says what goes wrong", () => {
    expect(challenges.map((c) => c.id)).toEqual(["shift", "invert", "few"]);
    const state = untouched(challenges);
    for (const c of challenges) {
      const verdict = c.judge(state.knobs[c.id]);
      expect(verdict.repaired).toBe(false);
      expect(verdict.status).toMatch(/^Pas encore : .*\.$/);
      expect(c.story().endsWith(".")).toBe(true);
    }
  });

  test("the same challenges are handed back for the same network", () => {
    expect(digitChallenges(learnt)).toBe(challenges);
  });

  test("a digit pushed into a corner is only read again once put back in the middle", () => {
    for (const shift of ["none", "contrast", "thick"] as ShiftFix[]) expect(share("shift", { shift })).toBeLessThan(0.4);
    expect(share("shift", { shift: "centre" })).toBeGreaterThan(0.9);
    expect(judge("shift", { shift: "centre" }).repaired).toBe(true);
  });

  test("black ink on white paper is only read once the colours are swapped", () => {
    for (const invert of ["none", "contrast", "centre"] as InvertFix[]) expect(share("invert", { invert })).toBeLessThan(0.3);
    expect(share("invert", { invert: "invert" })).toBeGreaterThan(0.9);
    expect(judge("invert", { invert: "invert" }).repaired).toBe(true);
  });

  test("a hundred images are learnt by heart, and only more images teach the rest", () => {
    for (const few of ["none", "longer", "wider"] as FewFix[]) {
      const trial = digitTrial(learnt, "few", { ...by("few").broken, few });
      expect(trial.learntShare).toBeGreaterThan(0.98);
      expect(trial.share).toBeLessThan(0.88);
    }
    expect(share("few", { few: "more" })).toBeGreaterThan(0.9);
    expect(judge("few", { few: "more" }).repaired).toBe(true);
  }, 60000);

  test("six images are shown as the network receives them, with its answers", () => {
    const trial = digitTrial(learnt, "invert", by("invert").broken);
    expect(trial.shown).toHaveLength(6);
    expect(trial.shown[0].image[0][0]).toBe(1);
    expect(digitTrial(learnt, "invert", { ...by("invert").broken, invert: "invert" }).shown[0].image[0][0]).toBe(0);
  });
});

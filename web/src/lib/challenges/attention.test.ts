import { describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import {
  answerRun, ANSWER_EPOCHS, ATTENTION_CHALLENGES, HAND_SENTENCES, senseRun, trialRun, wordsRun, type AttentionKnobs,
} from "./attention";

const by = (id: string) => ATTENTION_CHALLENGES.find((c) => c.id === id)!;
const judge = (id: string, set: Partial<AttentionKnobs>) => by(id).judge({ ...by(id).broken, ...set });

describe("the question, the keys and the values set by hand", () => {
  test("a question that does not insist looks at every word alike", () => {
    const run = senseRun(0, 0);
    run.weights.forEach((w) => expect(w).toBeCloseTo(1 / run.weights.length, 12));
    expect(run.top).toBeNull();
  });

  test("the more it insists, the more the clue decides what « avocat » means", () => {
    expect(HAND_SENTENCES.map((s) => s.join(" "))).toEqual([
      "l’ avocat plaide au tribunal", "ajoute l’ avocat à la salade", "l’ avocat mange au tribunal",
    ]);
    expect(senseRun(0, 2)).toMatchObject({ sense: "juriste", top: "tribunal" });
    expect(senseRun(1, 2)).toMatchObject({ sense: "fruit", top: "salade" });
    expect(senseRun(2, 0).sense).toBe("indécis");
    expect(senseRun(2, 3)).toMatchObject({ sense: "juriste", top: "tribunal" });
  });
});

describe("the weights that are learnt", () => {
  test("after the passes, the question decides which person is looked at, in either order", () => {
    for (const phrase of [0, 1]) {
      const who = answerRun(phrase, "agit", ANSWER_EPOCHS);
      const whom = answerRun(phrase, "subit", ANSWER_EPOCHS);
      expect(who.answer).toBe(who.sentence[1]);
      expect(who.looked).toBe(1);
      expect(whom.answer).toBe(whom.sentence[4]);
      expect(whom.looked).toBe(4);
      expect(who.weights[1]).toBeGreaterThan(0.9);
      expect(whom.weights[4]).toBeGreaterThan(0.9);
    }
    expect(answerRun(0, "agit", 0).solved).toBeLessThan(4);
    expect(answerRun(0, "agit", ANSWER_EPOCHS).solved).toBe(12);
  });

  test("the next word is read from the words already read, never from those to come", () => {
    const early = wordsRun(0, 1);
    expect(early.words).toHaveLength(1);
    expect(early.matrix).toEqual([[1]]);
    const all = wordsRun(0, 6);
    expect(all.matrix.map((row) => row.length)).toEqual([6, 6, 6, 6, 6, 6]);
    all.matrix.forEach((row, i) => row.slice(i + 1).forEach((w) => expect(w).toBe(0)));
    expect(all.next[0].word).toBe(all.follows);
    expect(all.next[0].p).toBeGreaterThan(0.9);
    // After an article, any of four persons may come.
    expect(early.next.slice(0, 4).every((n) => n.p > 0.15 && n.p < 0.4)).toBe(true);
  });
});

describe("the three broken heads", () => {
  test("each one starts broken, and says what goes wrong", () => {
    const state = untouched(ATTENTION_CHALLENGES);
    expect(ATTENTION_CHALLENGES.map((c) => c.id)).toEqual(["order", "future", "root"]);
    for (const c of ATTENTION_CHALLENGES) {
      const verdict = c.judge(state.knobs[c.id]);
      expect(verdict.repaired).toBe(false);
      expect(verdict.status).toMatch(/^Pas encore : .*\.$/);
      expect(c.story().endsWith(".")).toBe(true);
    }
  });

  test("without positions the two persons cannot be told apart, however long or wide", () => {
    for (const order of ["none", "wider", "longer"] as const) {
      const trial = trialRun("order", { ...by("order").broken, order });
      expect(trial.rows).toHaveLength(12);
      expect(trial.right).toBeLessThanOrEqual(6);
    }
    expect(trialRun("order", { ...by("order").broken, order: "positions" }).right).toBe(12);
    expect(judge("order", { order: "positions" }).repaired).toBe(true);
  });

  test("a head that saw the next word in training cannot write without it", () => {
    const right = (future: "none" | "more" | "longer" | "mask") => trialRun("future", { ...by("future").broken, future }).right;
    expect(right("none")).toBeLessThan(20);
    expect(right("longer")).toBeLessThan(20);
    // With twice the sentences, the count swings with the last digit of the engine's arithmetic
    // (from 0 to 78 out of 100 seen from one machine to another): what holds is that it never repairs.
    for (const future of ["none", "more", "longer"] as const) expect(judge("future", { future }).repaired).toBe(false);
    expect(right("mask")).toBeGreaterThanOrEqual(90);
    expect(judge("future", { future: "mask" }).repaired).toBe(true);
  }, 60000);

  test("only dividing by the root keeps the weight shared", () => {
    for (const root of ["none", "words", "shorter"] as const) expect(judge("root", { root }).repaired).toBe(false);
    expect(judge("root", { root: "root" }).repaired).toBe(true);
  });
});

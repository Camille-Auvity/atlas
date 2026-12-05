import { describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { analogyRun, ANALOGIES, countRun, EMBEDDING_CHALLENGES, EPOCHS, trialRun, viewRun, type EmbeddingKnobs } from "./embeddings";

const by = (id: string) => EMBEDDING_CHALLENGES.find((c) => c.id === id)!;
const knobs = (id: string, set: Partial<EmbeddingKnobs>) => ({ ...by(id).broken, ...set });
const judge = (id: string, set: Partial<EmbeddingKnobs>) => by(id).judge(knobs(id, set));

describe("the three parts", () => {
  test("a word is described by what stands near it, and its nearest word follows", () => {
    const narrow = countRun("reine", 1, "ppmi");
    expect(narrow.contexts.length).toBeGreaterThan(3);
    expect(narrow.contexts[0].value).toBeGreaterThanOrEqual(narrow.contexts[1].value);
    expect(narrow.nearest[0].word).toBe("roi");
    expect(countRun("reine", 2, "ppmi").nearest[0].word).toBe("princesse");
    expect(countRun("chat", 2, "raw").nearest[0].word).toBe("chien");
  });

  test("pass after pass, the words find their family, seen in a plane fixed on the final vectors", () => {
    const start = viewRun(0);
    const end = viewRun(EPOCHS);
    expect(start.points).toHaveLength(16);
    expect(start.mates).toBeLessThan(6);
    expect(end.mates).toBe(16);
    expect(end.loss).toBeLessThan(start.loss);
    const at = (word: string) => end.points.find((p) => p.word === word)!;
    expect(Math.hypot(at("roi").x - at("prince").x, at("roi").y - at("prince").y)).toBeLessThan(Math.hypot(at("roi").x - at("chat").x, at("roi").y - at("chat").y));
  });

  test("eight coordinates solve the eight analogies, two do not", () => {
    expect(ANALOGIES).toHaveLength(8);
    const full = analogyRun(0, 8);
    expect(full.found).toBe("reine");
    expect(full.solved).toBe(8);
    expect(full.top).toHaveLength(4);
    expect(full.rows.map((r) => r.name)).toEqual(["roi", "homme", "femme", "le calcul", "reine"]);
    for (const row of full.rows) expect(row.values).toHaveLength(8);
    expect(analogyRun(0, 2).solved).toBeLessThan(5);
  });
});

describe("the three broken sets of vectors", () => {
  test("each one starts broken, and says what goes wrong", () => {
    const state = untouched(EMBEDDING_CHALLENGES);
    expect(EMBEDDING_CHALLENGES.map((c) => c.id)).toEqual(["window", "length", "room"]);
    for (const c of EMBEDDING_CHALLENGES) {
      const verdict = c.judge(state.knobs[c.id]);
      expect(verdict.repaired).toBe(false);
      expect(verdict.status).toMatch(/^Pas encore : .*\.$/);
      expect(c.story().endsWith(".")).toBe(true);
    }
  });

  test("a window that spills over the sentences is repaired by a narrow one only", () => {
    for (const window of ["wider", "more", "ppmi"] as const) expect(judge("window", { window }).repaired).toBe(false);
    expect(judge("window", { window: "narrow" }).repaired).toBe(true);
  });

  test("rare words are told apart by the angle, not by the distance", () => {
    for (const length of ["more", "window"] as const) expect(judge("length", { length }).repaired).toBe(false);
    expect(judge("length", { length: "cosine" }).repaired).toBe(true);
    expect(trialRun("length", by("length").broken).rows.map((r) => r.asked)).toEqual(["prince", "chèvre", "citron"]);
  });

  test("two coordinates cannot hold what tells the words apart", () => {
    for (const room of ["more", "longer"] as const) expect(judge("room", { room }).repaired).toBe(false);
    expect(judge("room", { room: "eight" }).repaired).toBe(true);
    expect(trialRun("room", by("room").broken).rows[0].asked).toBe("roi − homme + femme");
  });
});

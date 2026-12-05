import { describe, expect, test } from "vitest";
import { analogy, cooccurrence, corpus, cosine, distance, FAMILIES, familyOf, ppmi, ranked, skipgram, vectorsOf, WORDS } from "./embeddings";

describe("counting who stands near whom", () => {
  test("a window of one sees the neighbours, a window of two one word further", () => {
    const sentences = [["le", "chat", "dort"]];
    const near = cooccurrence(sentences, 1);
    const far = cooccurrence(sentences, 2);
    const at = (c: typeof near, a: string, b: string) => c.counts[c.words.indexOf(a)][c.words.indexOf(b)];
    expect(at(near, "chat", "le")).toBe(1);
    expect(at(near, "chat", "dort")).toBe(1);
    expect(at(near, "le", "dort")).toBe(0);
    expect(at(far, "le", "dort")).toBe(1);
    expect(at(far, "dort", "le")).toBe(1);
  });

  test("the PPMI is the number of doublings above chance, and nothing below it", () => {
    expect(ppmi([[0, 2], [2, 0]])).toEqual([[0, 1], [1, 0]]);
    expect(ppmi([[1, 1], [1, 1]])).toEqual([[0, 0], [0, 0]]);
    expect(ppmi([[0, 0], [0, 4]])[0]).toEqual([0, 0]);
  });
});

describe("comparing vectors", () => {
  test("the cosine looks at the direction only, the distance at the length too", () => {
    expect(cosine([1, 0], [5, 0])).toBeCloseTo(1, 12);
    expect(cosine([1, 0], [0, 3])).toBeCloseTo(0, 12);
    expect(cosine([0, 0], [1, 1])).toBe(0);
    expect(distance([0, 0], [3, 4])).toBe(5);
  });

  test("the candidates are ranked from the nearest, the word itself left out", () => {
    const vectors = new Map([["a", [1, 0]], ["b", [10, 1]], ["c", [1, 1]]]);
    expect(ranked(vectors, "a", ["a", "b", "c"], "cosine").map((r) => r.word)).toEqual(["b", "c"]);
    expect(ranked(vectors, "a", ["a", "b", "c"], "distance").map((r) => r.word)).toEqual(["c", "b"]);
  });

  test("an analogy goes from one word to another as between two others", () => {
    const vectors = new Map([["roi", [1, 1]], ["homme", [1, 0]], ["femme", [-1, 0]], ["reine", [-1, 1]], ["pomme", [0, -1]]]);
    expect(analogy(vectors, "roi", "homme", "femme", [...vectors.keys()])[0].word).toBe("reine");
  });
});

describe("the little corpus", () => {
  test("is always the same, and shows every word of the three families", () => {
    const sentences = corpus(1, 600);
    expect(corpus(1, 600)).toEqual(sentences);
    expect(WORDS).toHaveLength(16);
    const seen = new Set(sentences.flat());
    for (const word of WORDS) expect(seen).toContain(word);
    expect(familyOf("reine")).toBe("personnes");
    expect(familyOf("vache")).toBe("animaux");
    expect(Object.keys(FAMILIES)).toEqual(["personnes", "animaux", "fruits"]);
  });

  test("a feminine word follows « une », a masculine one « un »", () => {
    for (const s of corpus(2, 400)) {
      const at = s.indexOf("reine");
      if (at >= 0) expect(s[at - 1]).toBe("une");
      const other = s.indexOf("homme");
      if (other >= 0) expect(s[other - 1]).toBe("un");
    }
  });

  test("some words can be made rare, and filler words slipped everywhere", () => {
    const times = (sentences: string[][], word: string) => sentences.flat().filter((w) => w === word).length;
    expect(times(corpus(1, 800, { rare: ["prince"] }), "prince")).toBeLessThan(times(corpus(1, 800), "prince") / 3);
    expect(times(corpus(1, 800, { fillers: true }), "souvent")).toBeGreaterThan(100);
    expect(times(corpus(1, 800), "souvent")).toBe(0);
  });
});

describe("coordinates learnt by predicting the neighbours", () => {
  test("one snapshot per pass, from a random start, and the loss falls", () => {
    const run = skipgram(corpus(1, 200), { dim: 4, epochs: 5, seed: 1 });
    expect(run.snapshots).toHaveLength(6);
    expect(run.losses).toHaveLength(6);
    expect(run.losses[5]).toBeLessThan(run.losses[0]);
    expect(vectorsOf(run, 5).get("roi")).toHaveLength(4);
    expect(skipgram(corpus(1, 200), { dim: 4, epochs: 5, seed: 1 }).losses).toEqual(run.losses);
  });
});

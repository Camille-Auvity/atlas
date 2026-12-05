import { describe, expect, test } from "vitest";
import { createRng } from "../rng";
import {
  answered, attend, createModel, heldOut, idOf, look, lossOf, meanLoss, nextWords, randomQuestions, said, SENTENCES, softmax, train, VOCABULARY, wellFormed, write,
} from "./attention";

const ONE = said("reine", "suit", "roi", "agit");
const SWAPPED = said("roi", "suit", "reine", "agit");

describe("attention, as the formula says it", () => {
  test("softmax turns scores into weights that add up to one", () => {
    const weights = softmax([2, 1, 0]);
    expect(weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    expect(weights[0]).toBeCloseTo(0.665, 3);
    expect(softmax([1000, 0])[0]).toBe(1);
  });

  test("the question is compared with every key, divided by the root of their length, and the values are mixed", () => {
    const keys = [[1, 1, 1, 1], [1, 1, 0, 0], [0, 0, 0, 0]];
    const out = attend([1, 1, 1, 1], keys, [[10], [4], [0]]);
    expect(out.scores).toEqual([2, 1, 0]);
    expect(out.output[0]).toBeCloseTo(7.631, 3);
    expect(attend([1, 1, 1, 1], keys, [[10], [4], [0]], { scaled: false }).scores).toEqual([4, 2, 0]);
  });
});

describe("the sentences", () => {
  test("two persons, what one does to the other, a question and its answer", () => {
    expect(ONE).toEqual(["une", "reine", "suit", "un", "roi", "qui agit ?", "reine"]);
    expect(said("reine", "suit", "roi", "subit")).toEqual(["une", "reine", "suit", "un", "roi", "envers qui ?", "roi"]);
    expect(SENTENCES).toHaveLength(8 * 7 * 3 * 2);
    expect(SENTENCES).toContainEqual(ONE);
    expect(VOCABULARY).toHaveLength(15);
    for (const s of SENTENCES) for (const word of s) expect(idOf(word)).toBeGreaterThanOrEqual(0);
  });

  test("a sentence is set aside together with the one that swaps its two persons", () => {
    const { train: seen, test: unseen } = heldOut(1, 24);
    expect(unseen).toHaveLength(24);
    expect(seen).toHaveLength(SENTENCES.length - 24);
    for (let i = 0; i < unseen.length; i += 2) {
      const [a, b] = [unseen[i], unseen[i + 1]];
      expect([b[1], b[2], b[4], b[5]]).toEqual([a[4], a[2], a[1], a[5]]);
      expect(a[6]).not.toBe(b[6]);
    }
    const keys = new Set(seen.map((s) => s.join(" ")));
    expect(unseen.some((s) => keys.has(s.join(" ")))).toBe(false);
  });
});

describe("the small head that learns", () => {
  const ids = (s: string[]) => s.map(idOf);
  const input = (s: string[]) => ids(s.slice(0, -1));

  test("without positions, two sentences made of the same words get the same answer", () => {
    const model = createModel(3, { dim: 4, positions: false });
    const a = look(model, input(ONE), 5);
    const b = look(model, input(SWAPPED), 5);
    a.probs.forEach((p, i) => expect(b.probs[i]).toBeCloseTo(p, 12));
    const placed = createModel(3, { dim: 4, positions: true });
    expect(look(placed, input(ONE), 5).probs).not.toEqual(look(placed, input(SWAPPED), 5).probs);
  });

  test("behind a mask, a word looks at none of those that follow", () => {
    const model = createModel(3, { dim: 4, positions: true });
    const full = ids(ONE);
    const masked = look(model, full, 2, { causal: true });
    expect(masked.weights.slice(3)).toEqual([0, 0, 0, 0]);
    expect(masked.probs).toEqual(look(model, full.slice(0, 3), 2).probs);
    expect(look(model, full, 2).weights[6]).toBeGreaterThan(0);
  });

  test("the slopes it learns from are those of its loss", () => {
    const model = createModel(5, { dim: 3, positions: true });
    for (const causal of [false, true]) {
      const batch = nextWords([ONE, said("homme", "appelle", "fille", "subit")]);
      const { loss, grad } = lossOf(model, batch, { causal });
      expect(meanLoss(model, batch, { causal })).toBeCloseTo(loss, 12);
      for (let i = 0; i < model.params.length; i += 7) {
        const kept = model.params[i];
        model.params[i] = kept + 1e-5;
        const up = meanLoss(model, batch, { causal });
        model.params[i] = kept - 1e-5;
        const down = meanLoss(model, batch, { causal });
        model.params[i] = kept;
        expect(grad[i]).toBeCloseTo((up - down) / 2e-5, 6);
      }
    }
  });

  test("training lowers the loss, the same way every time, and leaves the model it started from", () => {
    const model = createModel(2, { dim: 4, positions: true });
    const start = model.params.slice();
    const batch = answered(heldOut(1, 24).train.slice(0, 40));
    const run = train(model, batch, { epochs: 5, seed: 1 });
    expect(run.snapshots).toHaveLength(6);
    expect(run.losses[5]).toBeLessThan(run.losses[0]);
    expect(model.params).toEqual(start);
    expect(train(model, batch, { epochs: 5, seed: 1 }).losses).toEqual(run.losses);
  });

  test("what is asked of it: the answer after the question, or every next word", () => {
    expect(answered([ONE])[0]).toEqual({ ids: input(ONE), asks: [[5, idOf("reine")]] });
    expect(nextWords([ONE])[0].ids).toHaveLength(7);
    expect(nextWords([ONE])[0].asks).toEqual([1, 2, 3, 4, 5, 6].map((i) => [i - 1, idOf(ONE[i])]));
  });
});

describe("what a head writes, and random questions", () => {
  test("a sentence holds when its words are in their places and the answer is the one asked for", () => {
    for (const s of SENTENCES) expect(wellFormed(s)).toBe(true);
    expect(wellFormed(["un", "roi", "suit", "un", "roi", "qui agit ?", "roi"])).toBe(true);
    expect(wellFormed(["une", "roi", "suit", "un", "roi", "qui agit ?", "roi"])).toBe(false);
    expect(wellFormed(["une", "reine", "suit", "un", "roi", "envers qui ?", "reine"])).toBe(false);
    expect(wellFormed(["un", "roi", "roi", "un", "roi", "qui agit ?", "roi"])).toBe(false);
  });

  test("it writes seven words, one after the other, from an article", () => {
    const model = createModel(2, { dim: 4, positions: true });
    const words = write(model, createRng(1));
    expect(words).toHaveLength(7);
    expect(["un", "une"]).toContain(words[0]);
    expect(write(model, createRng(1))).toEqual(words);
  });

  test("between long random vectors the scores spread and one word takes the weight, unless divided by the root", () => {
    const raw = randomQuestions({ dim: 64, words: 8, scaled: false });
    const divided = randomQuestions({ dim: 64, words: 8, scaled: true });
    expect(raw.top).toBeGreaterThan(0.8);
    expect(divided.top).toBeLessThan(0.45);
    expect(divided.slope).toBeGreaterThan(3 * raw.slope);
    expect(raw.examples).toHaveLength(2);
    expect(raw.examples[0]).toHaveLength(8);
  });
});

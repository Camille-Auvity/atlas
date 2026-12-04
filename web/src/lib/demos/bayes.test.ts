import { describe, expect, test } from "vitest";
import { sampleRows } from "./cart";
import {
  badness, balanced, calibration, density, fitGaussian, fitWords, gaussianError, gaussianProbability, headlines, ratios, VOCABULARY, wordError,
} from "./bayes";

const V = VOCABULARY.length;
const tiny = [{ words: [0, 1], bad: 1 as const }, { words: [1], bad: 0 as const }];

describe("naive Bayes on words", () => {
  test("counts each word in each class, and adds alpha to every count", () => {
    const model = fitWords(tiny, 1);
    expect(model.prior).toBe(0.5);
    expect(model.counts.bad[1]).toBe(1);
    expect(model.p.bad[0]).toBeCloseTo(2 / (2 + V), 12);
    expect(model.p.good[0]).toBeCloseTo(1 / (1 + V), 12);
    expect(model.p.bad.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
  });
  test("starts from the prior, and each word adds the log of its likelihood ratio", () => {
    const model = fitWords(tiny, 1);
    expect(badness(model, []).p).toBeCloseTo(0.5, 12);
    const one = badness(model, [0]);
    expect(one.weights[0]).toBeCloseTo(Math.log(model.p.bad[0] / model.p.good[0]), 12);
    const [bad, good] = [model.p.bad, model.p.good].map((p) => 0.5 * p[0] * p[1]);
    expect(badness(model, [0, 1]).p).toBeCloseTo(bad / (bad + good), 12);
  });
  test("without smoothing, a word never seen in a class rules that class out", () => {
    const model = fitWords(tiny, 0);
    expect(badness(model, [0]).p).toBe(1);
    expect(badness(fitWords([...tiny, { words: [2], bad: 0 }], 0), [0, 0, 0, 2]).p).toBeNaN();
  });
  test("a word never seen at all says nothing", () => {
    expect(badness(fitWords(tiny, 0), [5]).p).toBeCloseTo(0.5, 12);
  });
  test("the simulated headlines are the same each time, two in five of them bad news", () => {
    const docs = headlines(1, 4000);
    expect(headlines(1, 4000)).toEqual(docs);
    expect(docs.filter((d) => d.bad === 1).length / 4000).toBeCloseTo(0.4, 1);
    expect(wordError(fitWords(headlines(2, 60), 1), docs)).toBeLessThan(0.15);
  });
});

describe("naive Bayes on measured columns", () => {
  test("fits one bell curve per column and per class", () => {
    const model = fitGaussian([{ x: [1], y: 0 }, { x: [3], y: 0 }, { x: [6], y: 1 }, { x: [10], y: 1 }]);
    expect(model.classes[0][0]).toEqual({ mean: 2, sd: 1 });
    expect(model.classes[1][0]).toEqual({ mean: 8, sd: 2 });
    expect(density({ mean: 0, sd: 1 }, 0)).toBeCloseTo(0.39894, 4);
  });
  test("multiplies the prior by the densities of the columns, as if they were independent", () => {
    const model = fitGaussian([{ x: [1, 0], y: 0 }, { x: [3, 2], y: 0 }, { x: [6, 1], y: 1 }, { x: [10, 5], y: 1 }]);
    const x = [4, 2];
    const [no, yes] = model.classes.map((columns) => 0.5 * density(columns[0], x[0]) * density(columns[1], x[1]));
    expect(gaussianProbability(model, x)).toBeCloseTo(yes / (yes + no), 10);
  });
  test("traces the disk of the borrowers far better than answering the majority", () => {
    const train = sampleRows("disk", 5, 200);
    const fresh = sampleRows("disk", 905, 1000);
    const share = fresh.filter((r) => r.y === 1).length / fresh.length;
    expect(gaussianError(fitGaussian(train), fresh)).toBeLessThan(Math.min(share, 1 - share) - 0.1);
  });
});

describe("announced probabilities against what happens", () => {
  test("compares, bin by bin, the mean probability announced with the share observed", () => {
    expect(calibration([{ p: 0.9, y: 1 }, { p: 0.9, y: 0 }]).gap).toBeCloseTo(0.4, 12);
    expect(calibration([{ p: 0, y: 0 }, { p: 1, y: 1 }]).gap).toBe(0);
    expect(calibration([{ p: 0.15, y: 0 }, { p: 0.95, y: 1 }]).bins).toHaveLength(2);
  });
  const judged = (columns: number) => {
    const model = fitGaussian(ratios(3, 4000, columns, 0.3));
    const fresh = ratios(4, 4000, columns, 0.3);
    return { error: gaussianError(model, fresh), gap: calibration(fresh.map((r) => ({ p: gaussianProbability(model, r.x), y: r.y }))).gap };
  };
  test("many columns repeating one clue make the probabilities far too sure, for much the same errors", () => {
    const [one, many] = [judged(1), judged(12)];
    expect(one.gap).toBeLessThan(0.03);
    expect(many.gap).toBeGreaterThan(one.gap * 3);
    expect(Math.abs(many.error - one.error)).toBeLessThan(0.04);
  });
  test("a model trained on balanced classes overstates a rare one until it is told the real prior", () => {
    const train = balanced(ratios(5, 8000, 1, 0.05));
    expect(train.filter((r) => r.y === 1).length).toBe(train.length / 2);
    const fresh = ratios(6, 8000, 1, 0.05);
    const share = fresh.filter((r) => r.y === 1).length / fresh.length;
    const announced = (prior?: number) => {
      const model = fitGaussian(train, prior);
      return fresh.reduce((t, r) => t + gaussianProbability(model, r.x), 0) / fresh.length;
    };
    expect(announced()).toBeGreaterThan(share * 4);
    expect(Math.abs(announced(0.05) - share)).toBeLessThan(0.015);
  });
});

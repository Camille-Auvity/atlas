import { describe, expect, test } from "vitest";
import {
  adaBoost, adaErrors, boost, curvePoints, diskPoints, errorsByRound, fitTree, leavesOf, predictAt, splitGain, treeValue, vote,
} from "./boosting";

const plain = { depth: 1, lambda: 0, gamma: 0 };

describe("one regression tree on residuals", () => {
  const xs = [0.1, 0.2, 0.3, 0.7, 0.8, 0.9];
  const r = [-1, -1, -1, 2, 2, 2];
  test("a single cut finds the step, and each leaf predicts its mean", () => {
    const tree = fitTree(xs, r, plain);
    expect(treeValue(tree, 0.15)).toBeCloseTo(-1, 10);
    expect(treeValue(tree, 0.85)).toBeCloseTo(2, 10);
    expect(leavesOf(tree)).toBe(2);
  });
  test("lambda shrinks a leaf to sum / (n + lambda), as in XGBoost", () => {
    const tree = fitTree(xs, r, { ...plain, lambda: 1 });
    expect(treeValue(tree, 0.15)).toBeCloseTo(-3 / 4, 10);
    expect(treeValue(tree, 0.85)).toBeCloseTo(6 / 4, 10);
  });
  test("the gain of a cut follows the XGBoost formula, and gamma refuses a cut that is not worth it", () => {
    // ½ [9/3 + 36/3 − 9/6] = 6.75
    expect(splitGain([-1, -1, -1], [2, 2, 2], 0)).toBeCloseTo(6.75, 10);
    expect(leavesOf(fitTree(xs, r, { ...plain, gamma: 6.7 }))).toBe(2);
    expect(leavesOf(fitTree(xs, r, { ...plain, gamma: 6.8 }))).toBe(1);
  });
  test("a weak first cut is kept when it opens a strong one below", () => {
    const tree = fitTree([1, 2, 3, 4], [1, -1.2, -1, 1.1], { depth: 3, lambda: 0, gamma: 0.2 });
    expect(leavesOf(tree)).toBeGreaterThan(2);
  });
});

describe("gradient boosting", () => {
  const train = curvePoints(3, 80);
  const test_ = curvePoints(8, 400);
  test("before any tree the prediction is the mean; one tree adds eta times its leaves", () => {
    const model = boost(train, { ...plain, trees: 3, eta: 0.5 });
    const mean = train.reduce((t, p) => t + p.y, 0) / train.length;
    expect(predictAt(model, 0.4, 0)).toBeCloseTo(mean, 10);
    expect(predictAt(model, 0.4, 1)).toBeCloseTo(mean + 0.5 * treeValue(model.trees[0], 0.4), 10);
  });
  test("each tree can only lower the training error", () => {
    const errors = errorsByRound(boost(train, { ...plain, trees: 60, eta: 0.3 }), train, test_);
    expect(errors).toHaveLength(61);
    errors.slice(1).forEach((e, i) => expect(e.train).toBeLessThanOrEqual(errors[i].train + 1e-12));
  });
  test("with big steps and deep trees the test error falls, then climbs again", () => {
    const errors = errorsByRound(boost(train, { depth: 3, lambda: 0, gamma: 0, trees: 200, eta: 1 }), train, test_);
    const best = Math.min(...errors.map((e) => e.test));
    expect(best).toBeLessThan(errors[0].test / 2);
    expect(errors[200].test).toBeGreaterThan(best * 1.3);
    expect(errors[200].train).toBeLessThan(0.02);
  });
});

describe("AdaBoost", () => {
  const rows = diskPoints(2, 160, 0);
  const model = adaBoost(rows, 80);
  const signed = rows.map((r) => (r.y === 1 ? 1 : -1));
  test("a stump's say is half the log-odds of its weighted error", () => {
    const first = model.stumps[0];
    expect(first.alpha).toBeCloseTo(0.5 * Math.log((1 - first.error) / first.error), 10);
  });
  test("after the update the stump just used is no better than a coin on the new weights", () => {
    const w = model.weights[1];
    expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    const first = model.stumps[0];
    const wrong = rows.reduce((t, r, i) => t + (((r.x[first.feature] > first.threshold ? first.sign : -first.sign) !== signed[i]) ? w[i] : 0), 0);
    expect(wrong).toBeCloseTo(0.5, 10);
  });
  test("together the stumps do far better than the first one alone", () => {
    const errors = adaErrors(model, rows, diskPoints(9, 600, 0));
    expect(errors).toHaveLength(81);
    expect(errors[80].train).toBeLessThan(errors[1].train / 4);
    expect(errors[80].test).toBeLessThan(errors[1].test / 2);
  });
  test("the vote is the sum of the stumps' says", () => {
    expect(vote(model, [0.5, 0.5], 0)).toBe(0);
    expect(Math.abs(vote(model, [0.5, 0.5], 1))).toBeCloseTo(model.stumps[0].alpha, 10);
  });
  test("mislabelled points end up with the heaviest weights", () => {
    const noisy = diskPoints(2, 160, 0.1);
    const flipped = noisy.map((r, i) => (r.y !== rows[i].y ? i : -1)).filter((i) => i >= 0);
    expect(flipped.length).toBeGreaterThan(5);
    const w = adaBoost(noisy, 100).weights[100];
    const mean = (list: number[]) => list.reduce((t, i) => t + w[i], 0) / list.length;
    expect(mean(flipped)).toBeGreaterThan(3 * mean(noisy.map((_, i) => i).filter((i) => !flipped.includes(i))));
  });
});

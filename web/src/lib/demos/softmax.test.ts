import { describe, expect, test } from "vitest";
import { abstention, crossEntropy, errorRate, fitOneVsRest, independent, probabilities, recall, softmax, threeClouds, trained, trainingPath, untrained, winner } from "./softmax";

const rows = threeClouds(1, 150, 0.12);

describe("softmax", () => {
  test("turns scores into probabilities that add up to one, the largest score first", () => {
    const p = softmax([2, 1, 0]);
    expect(p[0] + p[1] + p[2]).toBeCloseTo(1, 12);
    expect(p[0]).toBeCloseTo(0.6652, 4);
    expect(p[1]).toBeCloseTo(0.2447, 4);
  });

  test("only the gaps between the scores matter, however large the scores", () => {
    const p = softmax([2, 1, 0]);
    softmax([1002, 1001, 1000]).forEach((v, k) => expect(v).toBeCloseTo(p[k], 10));
  });

  test("a high temperature flattens the answer, a low one sharpens it", () => {
    expect(softmax([2, 1, 0], 100)[0]).toBeCloseTo(1 / 3, 2);
    expect(softmax([2, 1, 0], 0.1)[0]).toBeGreaterThan(0.99);
  });
});

describe("a model of three classes", () => {
  test("the clouds hold the three classes in the shares asked for, inside the unit square", () => {
    for (const k of [0, 1, 2]) expect(rows.filter((r) => r.y === k)).toHaveLength(50);
    for (const r of rows) for (const v of r.x) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
    const uneven = threeClouds(1, 200, 0.12, [0.7, 0.1, 0.2]);
    expect([0, 1, 2].map((k) => uneven.filter((r) => r.y === k).length)).toEqual([140, 20, 40]);
  });

  test("before any step every class gets a third, and the loss is that of guessing", () => {
    const model = untrained(rows);
    expect(probabilities(model, [0.2, 0.9])).toEqual([1 / 3, 1 / 3, 1 / 3]);
    expect(crossEntropy(model, rows)).toBeCloseTo(Math.log(3), 12);
  });

  test("each step lowers the loss, and enough of them separate the clouds", () => {
    const path = trainingPath(rows, 300);
    expect(path).toHaveLength(301);
    const losses = path.map((m) => crossEntropy(m, rows));
    losses.slice(1).forEach((loss, i) => expect(loss).toBeLessThanOrEqual(losses[i] + 1e-12));
    expect(errorRate(path[300], rows)).toBeLessThan(0.1);
    expect(winner(path[300], [0.28, 0.3])).toBe(0);
    expect(winner(path[300], [0.72, 0.35])).toBe(1);
    expect(winner(path[300], [0.5, 0.75])).toBe(2);
  });

  test("training straight to the end gives the last model of the path", () => {
    expect(trained(rows, 40)).toEqual(trainingPath(rows, 40)[40]);
  });

  test("the clouds can be placed elsewhere", () => {
    const stacked = threeClouds(2, 30, 0, undefined, [[0.1, 0.1], [0.5, 0.5], [0.9, 0.9]]);
    expect(stacked.filter((r) => r.y === 1).every((r) => r.x[0] === 0.5 && r.x[1] === 0.5)).toBe(true);
  });

  test("three separate yes-or-no models answer on their own: their probabilities need not add up to one", () => {
    const model = fitOneVsRest(rows);
    const sums = [[0.5, 0.45], [0.05, 0.95], [0.3, 0.3]].map((x) => independent(model, x).reduce((a, b) => a + b, 0));
    expect(Math.max(...sums.map((s) => Math.abs(s - 1)))).toBeGreaterThan(0.1);
    expect(independent(model, [0.28, 0.3])[0]).toBeGreaterThan(0.8);
  });

  test("weighing a rare class more makes the model find more of it", () => {
    const uneven = threeClouds(4, 300, 0.14, [0.6, 0.06, 0.34]);
    const found = (weight: number) => recall(trainingPath(uneven, 300, { weights: [1, weight, 1] })[300], uneven, 1);
    expect(found(8)).toBeGreaterThan(found(1));
  });

  test("keeping quiet below a threshold answers fewer clients and gets fewer of them wrong", () => {
    const model = trainingPath(rows, 300)[300];
    const fresh = threeClouds(901, 900, 0.16);
    const always = abstention(model, fresh, 0);
    const careful = abstention(model, fresh, 0.8);
    expect(always.answered).toBe(1);
    expect(always.error).toBeCloseTo(errorRate(model, fresh), 12);
    expect(careful.answered).toBeLessThan(1);
    expect(careful.error).toBeLessThan(always.error);
  });
});

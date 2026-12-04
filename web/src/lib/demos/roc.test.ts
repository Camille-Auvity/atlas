import { expect, test } from "vitest";
import { auc, cheapest, clients, costThreshold, countsAt, rankAuc, rates, rocCurve, scored, thin, totalCost } from "./roc";

const population = scored(clients(7, 4000, 1.1, 0.22));

test("the confusion matrix of the course gives its rates", () => {
  const r = rates({ tp: 687, fn: 1304, fp: 333, tn: 6676 });
  expect(r.accuracy).toBeCloseTo(0.818, 3);
  expect(r.recall).toBeCloseTo(0.345, 3);
  expect(r.precision).toBeCloseTo(0.674, 3);
  expect(r.falsePositiveRate).toBeCloseTo(0.048, 3);
  expect(totalCost(r, 5, 1)).toBe(5 * 1304 + 333);
});

test("the simulated clients default at the requested rate", () => {
  const share = population.filter((c) => c.y === 1).length / population.length;
  expect(share).toBeGreaterThan(0.2);
  expect(share).toBeLessThan(0.24);
});

test("the fitted probabilities are calibrated: their mean is the default rate", () => {
  const mean = population.reduce((total, c) => total + c.p, 0) / population.length;
  const share = population.filter((c) => c.y === 1).length / population.length;
  expect(mean).toBeCloseTo(share, 3);
});

test("every client lands in exactly one cell of the confusion matrix", () => {
  const c = countsAt(population, 0.3);
  expect(c.tp + c.fn + c.fp + c.tn).toBe(population.length);
});

test("lowering the threshold catches more defaulters and flags more good clients", () => {
  const strict = countsAt(population, 0.5);
  const loose = countsAt(population, 0.15);
  expect(loose.recall).toBeGreaterThan(strict.recall);
  expect(loose.falsePositiveRate).toBeGreaterThan(strict.falsePositiveRate);
});

test("the ROC curve runs from flagging nobody to flagging everybody", () => {
  const curve = rocCurve(population);
  expect(curve[0]).toMatchObject({ fpr: 0, tpr: 0 });
  expect(curve[curve.length - 1]).toMatchObject({ fpr: 1, tpr: 1 });
  curve.slice(1).forEach((point, i) => {
    expect(point.fpr).toBeGreaterThanOrEqual(curve[i].fpr);
    expect(point.tpr).toBeGreaterThanOrEqual(curve[i].tpr);
  });
});

test("a point of the curve is the recall and the false-positive rate at its threshold", () => {
  const c = countsAt(population, 0.3);
  const point = rocCurve(population).find((q) => Math.abs(q.fpr - c.falsePositiveRate) < 1e-9 && Math.abs(q.tpr - c.recall) < 1e-9);
  expect(point).toBeDefined();
});

test("the area under the curve is the chance that a defaulter outscores a good client", () => {
  expect(auc(rocCurve(population))).toBeCloseTo(rankAuc(population), 10);
});

test("the AUC counts a tie for half", () => {
  const tied = [{ p: 0.5, y: 1 as const }, { p: 0.5, y: 0 as const }];
  expect(rankAuc(tied)).toBe(0.5);
  expect(auc(rocCurve(tied))).toBe(0.5);
});

test("a perfect ranking has an AUC of 1 and a random one is near 0.5", () => {
  expect(rankAuc(scored(clients(7, 2000, 8, 0.22)))).toBeGreaterThan(0.99);
  expect(rankAuc(scored(clients(7, 4000, 0, 0.22)))).toBeGreaterThan(0.45);
  expect(rankAuc(scored(clients(7, 4000, 0, 0.22)))).toBeLessThan(0.55);
});

test("the AUC grows as the two groups move apart", () => {
  const at = (d: number) => rankAuc(scored(clients(7, 4000, d, 0.22)));
  expect(at(0.5)).toBeLessThan(at(1));
  expect(at(1)).toBeLessThan(at(2));
});

test("a missed defaulter costing five good clients puts the threshold at 1/6", () => {
  expect(costThreshold(5, 1)).toBeCloseTo(1 / 6, 10);
  expect(costThreshold(1, 1)).toBe(0.5);
});

test("the cost-based threshold is close to the cheapest one, on the data", () => {
  for (const ratio of [2, 5, 10]) {
    const best = cheapest(population, ratio, 1);
    const rule = totalCost(countsAt(population, costThreshold(ratio, 1)), ratio, 1);
    expect(rule).toBeLessThanOrEqual(best.cost * 1.05);
    expect(Math.abs(best.threshold - costThreshold(ratio, 1))).toBeLessThan(0.08);
  }
});

test("thinning the curve keeps its ends and its shape, with far fewer points", () => {
  const curve = rocCurve(population);
  const light = thin(curve);
  expect(light.length).toBeLessThan(curve.length / 5);
  expect(light.length).toBeGreaterThan(50);
  expect(light[0]).toBe(curve[0]);
  expect(light[light.length - 1]).toBe(curve[curve.length - 1]);
  expect(auc(light)).toBeCloseTo(auc(curve), 2);
});

import { expect, test } from "vitest";
import { bestF1, evaluation, f1, f1FromCells, prCurve, precisionFromRates, scoreBins } from "./precision";
import { countsAt, rates } from "./roc";

const real = evaluation(0.22);

test("the confusion matrix of the course gives an F1 of 0.456, computed two ways", () => {
  const cells = { tp: 687, fn: 1304, fp: 333, tn: 6676 };
  const r = rates(cells);
  expect(f1(r.precision, r.recall)).toBeCloseTo(0.456, 3);
  expect(f1FromCells(cells)).toBeCloseTo(f1(r.precision, r.recall), 12);
});

test("F1 stays close to the weaker of the two, unlike the plain average", () => {
  expect(f1(1, 0.01)).toBeLessThan(0.03);
  expect(f1(0.6, 0.6)).toBeCloseTo(0.6, 12);
  expect(f1(0, 0)).toBe(0);
});

test("precision follows from recall, false positives and the share of defaulters", () => {
  const at = countsAt(real, 0.3);
  const share = (at.tp + at.fn) / real.length;
  expect(precisionFromRates(at.recall, at.falsePositiveRate, share)).toBeCloseTo(at.precision, 12);
});

test("the model is fitted once: rarer defaults keep recall and false positives but sink precision", () => {
  const rare = countsAt(evaluation(0.02), 0.3);
  const common = countsAt(real, 0.3);
  expect(Math.abs(rare.recall - common.recall)).toBeLessThan(0.08);
  expect(Math.abs(rare.falsePositiveRate - common.falsePositiveRate)).toBeLessThan(0.02);
  expect(rare.precision).toBeLessThan(common.precision / 3);
});

test("a balanced test set draws about one defaulter in two", () => {
  const balanced = evaluation(0.5);
  const share = balanced.filter((c) => c.y === 1).length / balanced.length;
  expect(share).toBeGreaterThan(0.47);
  expect(share).toBeLessThan(0.53);
});

test("the precision-recall curve ends by refusing everybody, at the share of defaulters", () => {
  const curve = prCurve(real);
  const share = real.filter((c) => c.y === 1).length / real.length;
  const end = curve[curve.length - 1];
  expect(end.recall).toBe(1);
  expect(end.precision).toBeCloseTo(share, 12);
  curve.slice(1).forEach((p, i) => expect(p.recall).toBeGreaterThanOrEqual(curve[i].recall));
});

test("a point of the curve is the precision and recall of its confusion matrix", () => {
  const at = countsAt(real, 0.3);
  expect(prCurve(real).some((p) => Math.abs(p.recall - at.recall) < 1e-12 && Math.abs(p.precision - at.precision) < 1e-12)).toBe(true);
});

test("no threshold gives a better F1 than the best one", () => {
  const best = bestF1(real);
  for (let t = 0.02; t < 0.98; t += 0.01) {
    const at = countsAt(real, t);
    expect(f1(at.precision, at.recall)).toBeLessThanOrEqual(best.f1 + 1e-12);
  }
  const around = countsAt(real, best.threshold - 1e-9);
  expect(f1(around.precision, around.recall)).toBeCloseTo(best.f1, 12);
});

test("the score bins hold every client once, split by what the threshold decides", () => {
  const bins = scoreBins(real, 0.31, 25);
  expect(bins).toHaveLength(25);
  const sum = bins.reduce((t, b) => t + b.tp + b.fn + b.fp + b.tn, 0);
  expect(sum).toBe(real.length);
  const at = countsAt(real, 0.31);
  expect(bins.reduce((t, b) => t + b.tp, 0)).toBe(at.tp);
  expect(bins.reduce((t, b) => t + b.fp, 0)).toBe(at.fp);
});

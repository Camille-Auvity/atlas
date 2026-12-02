import { expect, test } from "vitest";
import { evalPolynomial, fitPolynomial, generatePipelineDataset, meanSquaredError } from "./pipeline";

test("evalPolynomial evaluates ascending-power coefficients", () => {
  expect(evalPolynomial([3, 2], 5)).toBeCloseTo(13, 9);
});

test("meanSquaredError is 0 for identical arrays and matches a known value otherwise", () => {
  expect(meanSquaredError([1, 2, 3], [1, 2, 3])).toBeCloseTo(0, 9);
  expect(meanSquaredError([0, 0], [1, 1])).toBeCloseTo(1, 9);
});

test("fitPolynomial recovers exact coefficients on noiseless linear data", () => {
  const x = [-2, -1, 0, 1, 2, 3];
  const y = x.map((xi) => 2 * xi + 3);
  const coefs = fitPolynomial(x, y, 1);
  expect(coefs[0]).toBeCloseTo(3, 6);
  expect(coefs[1]).toBeCloseTo(2, 6);
});

test("generatePipelineDataset is deterministic for a given seed", () => {
  const a = generatePipelineDataset(5, 0.3);
  const b = generatePipelineDataset(5, 0.3);
  expect(a).toEqual(b);
});

test("a degree-9 fit overfits noisy data far worse than a degree-1 fit, out of sample", () => {
  // Seed 3 is pinned deliberately: verified numerically against this exact
  // rng.ts to give a ~20x ratio, well past the 8x this test requires.
  const { xTrain, yTrain, xTest, yTest } = generatePipelineDataset(3, 0.3);
  const low = fitPolynomial(xTrain, yTrain, 1);
  const high = fitPolynomial(xTrain, yTrain, 9);
  const mseLow = meanSquaredError(yTest, xTest.map((x) => evalPolynomial(low, x)));
  const mseHigh = meanSquaredError(yTest, xTest.map((x) => evalPolynomial(high, x)));
  expect(mseHigh).toBeGreaterThan(mseLow * 8);
});

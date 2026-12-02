import { expect, test } from "vitest";
import {
  fitLogistic, fitOls, generateLinearDataset, generateLogisticDataset,
  predictLinear, predictProba, sigmoid,
} from "./regression";

test("sigmoid behaves at 0 and at the extremes", () => {
  expect(sigmoid(0)).toBeCloseTo(0.5, 9);
  expect(sigmoid(1000)).toBeCloseTo(1, 6);
  expect(sigmoid(-1000)).toBeCloseTo(0, 6);
});

test("fitOls recovers exact coefficients on noiseless data", () => {
  const { X, y } = generateLinearDataset(1, 40, [1, 2, -1], 0);
  const coefs = fitOls(X, y);
  expect(coefs[0]).toBeCloseTo(1, 4);
  expect(coefs[1]).toBeCloseTo(2, 4);
  expect(coefs[2]).toBeCloseTo(-1, 4);
});

test("generateLinearDataset and generateLogisticDataset are deterministic for a given seed", () => {
  expect(generateLinearDataset(3, 20, [0, 1], 0.2)).toEqual(generateLinearDataset(3, 20, [0, 1], 0.2));
  expect(generateLogisticDataset(3, 20, [0, 2])).toEqual(generateLogisticDataset(3, 20, [0, 2]));
});

test("fitLogistic reaches high held-out accuracy on well-separated classes", () => {
  const train = generateLogisticDataset(10, 200, [0, 1]);
  const test = generateLogisticDataset(11, 200, [0, 1]);
  const coefs = fitLogistic(train.X, train.y, 0.1, 2000);
  const correct = test.X.filter((x, i) => (predictProba(coefs, x) > 0.5 ? 1 : 0) === test.y[i]).length;
  expect(correct / test.y.length).toBeGreaterThan(0.9);
});

test("predictLinear matches a hand-computed value", () => {
  expect(predictLinear([1, 2, -1], [1, 3, 4])).toBeCloseTo(1 + 2 * 3 - 1 * 4, 9);
});

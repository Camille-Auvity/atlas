import { expect, test } from "vitest";
import { accuracy, descend, startCloud, START_WEIGHTS } from "./classifier";

test("gradient descent learns to separate the two clouds", () => {
  const points = startCloud();
  expect(accuracy(descend(START_WEIGHTS, points, 600), points)).toBeGreaterThan(0.9);
});

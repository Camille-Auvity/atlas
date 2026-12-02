import { expect, test } from "vitest";
import { gradient, gradientDescentPath, lossValue } from "./gradientDescent";

test("lossValue matches the quadratic bowl formula", () => {
  expect(lossValue({ a0: 0, b0: 0, k: 2 }, 1, 1)).toBeCloseTo(3, 9);
});

test("gradient matches the analytic derivative", () => {
  expect(gradient({ a0: 0, b0: 0, k: 1 }, 1, 1)).toEqual([2, 2]);
});

test("a safe learning rate converges toward the minimum", () => {
  const surface = { a0: 0, b0: 0, k: 1 };
  const path = gradientDescentPath(surface, [5, 5], 0.1, 50);
  const last = path[path.length - 1];
  expect(lossValue(surface, ...last)).toBeLessThan(1e-3);
});

test("a learning rate past the stability threshold diverges", () => {
  const surface = { a0: 0, b0: 0, k: 1 };
  const path = gradientDescentPath(surface, [5, 5], 1.2, 20);
  const first = path[0];
  const last = path[path.length - 1];
  expect(Math.abs(last[0])).toBeGreaterThan(Math.abs(first[0]));
  expect(Math.abs(last[0])).toBeGreaterThan(1000);
});

import { expect, test } from "vitest";
import { dmath } from "./dmath";
import { contour, joined } from "./contour";

test("the level line of a slope is found where it crosses, from one side of the square to the other", () => {
  const segments = contour((p) => p[0] - 0.3, 10, 0);
  expect(segments).toHaveLength(10);
  for (const [a, b] of segments) {
    expect(a[0]).toBeCloseTo(0.3, 10);
    expect(b[0]).toBeCloseTo(0.3, 10);
  }
  const heights = segments.flatMap(([a, b]) => [a[1], b[1]]);
  expect(Math.min(...heights)).toBe(0);
  expect(Math.max(...heights)).toBe(1);
});

test("every end of a level line around a hill lies close to the circle it should draw", () => {
  const segments = contour((p) => dmath.hypot(p[0] - 0.5, p[1] - 0.5), 40, 0.3);
  expect(segments.length).toBeGreaterThan(20);
  for (const segment of segments) for (const p of segment) expect(dmath.hypot(p[0] - 0.5, p[1] - 0.5)).toBeCloseTo(0.3, 2);
});

test("a level never reached draws nothing", () => {
  expect(contour(() => 1, 8, 0)).toEqual([]);
});

test("the pieces of a level line are joined end to end, so that dashes run along the whole of it", () => {
  const straight = joined(contour((p) => p[0] + p[1] - 0.93, 12, 0));
  expect(straight).toHaveLength(1);
  const ends = [straight[0][0], straight[0][straight[0].length - 1]].map((p) => p[0]).sort();
  expect(ends[0]).toBeCloseTo(0, 6);
  expect(ends[1]).toBeCloseTo(0.93, 6);
  const circle = joined(contour((p) => dmath.hypot(p[0] - 0.5, p[1] - 0.5), 40, 0.3));
  expect(circle).toHaveLength(1);
  expect(circle[0][0][0]).toBeCloseTo(circle[0][circle[0].length - 1][0], 9);
  expect(joined([])).toEqual([]);
});

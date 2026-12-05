import { expect, test } from "vitest";
import { spread } from "./labels";

test("names that would be written over one another are set one under the other", () => {
  const placed = spread([{ x: 10, y: 100, width: 40 }, { x: 12, y: 101, width: 40 }, { x: 14, y: 99, width: 40 }], 13);
  const sorted = [...placed].sort((a, b) => a - b);
  expect(sorted[1] - sorted[0]).toBeGreaterThanOrEqual(13);
  expect(sorted[2] - sorted[1]).toBeGreaterThanOrEqual(13);
});

test("names far apart stay where they are", () => {
  expect(spread([{ x: 10, y: 100, width: 40 }, { x: 200, y: 101, width: 40 }, { x: 10, y: 300, width: 40 }], 13)).toEqual([100, 101, 300]);
});

// 117.02 + 13 − 117.02 falls a hair short of 13 in floating point: a name set there must count as clear.
test("a name just set under another is not found covering it again for a rounding error", () => {
  expect(spread([{ x: 0, y: 117.02, width: 10 }, { x: 0, y: 117.02, width: 10 }], 13)).toEqual([117.02, 117.02 + 13]);
});

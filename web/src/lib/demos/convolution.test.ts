import { describe, expect, test } from "vitest";
import {
  centred, convolve, denseWeights, FILTERS, outputSide, SHAPES, SQUARE, sumOf, unread, windowAt,
} from "./convolution";

describe("a filter sliding over an image", () => {
  const map = convolve(SQUARE, FILTERS.vertical);

  test("each case is the sum of the nine products of the window under the filter", () => {
    expect(windowAt(SQUARE, 2, 1, 3)).toEqual([[0, 1, 1], [0, 1, 1], [0, 1, 1]]);
    expect(map[2][1]).toBe(3);
  });

  test("a 3×3 filter on an 8×8 image gives a 6×6 map", () => {
    expect(map).toHaveLength(6);
    map.forEach((row) => expect(row).toHaveLength(6));
  });

  test("an edge filter answers one way to the left side of a square, the other way to its right, nothing inside", () => {
    expect(map[2][1]).toBe(3);
    expect(map[2][4]).toBe(-3);
    expect(map[2][2]).toBe(0);
    expect(convolve(SQUARE, FILTERS.horizontal)[2][1]).toBe(0);
  });

  test("a blur leaves a uniform area as it is; edge filters have weights that sum to nothing", () => {
    const flat = Array.from({ length: 4 }, () => Array(4).fill(0.6));
    for (const row of convolve(flat, FILTERS.blur)) for (const v of row) expect(v).toBeCloseTo(0.6, 12);
    expect(sumOf(FILTERS.vertical)).toBe(0);
    expect(sumOf(FILTERS.horizontal)).toBe(0);
    expect(sumOf(FILTERS.sharpen)).toBe(1);
    expect(sumOf(FILTERS.blur)).toBeCloseTo(1, 12);
    expect(sumOf(centred([[0, 1, 0], [1, 1, 1], [0, 1, 0]]))).toBeCloseTo(0, 12);
  });

  test("the drawing of the second part is a square image of zeros and ones", () => {
    expect(SHAPES).toHaveLength(16);
    SHAPES.forEach((row) => {
      expect(row).toHaveLength(16);
      row.forEach((v) => expect([0, 1]).toContain(v));
    });
  });
});

describe("stride and padding", () => {
  test("the side of the map follows from the image, the filter, the stride and the margin", () => {
    expect(outputSide(28, 3, 1, 0)).toBe(26);
    expect(outputSide(28, 3, 1, 1)).toBe(28);
    expect(outputSide(28, 5, 2, 0)).toBe(12);
    expect(outputSide(28, 3, 4, 0)).toBe(7);
  });

  test("it is the side of the map actually computed", () => {
    const image = Array.from({ length: 28 }, () => Array(28).fill(0));
    expect(convolve(image, FILTERS.vertical, { stride: 2, pad: 1 })).toHaveLength(outputSide(28, 3, 2, 1));
  });

  test("a long stride can leave the last columns unread", () => {
    expect(unread(28, 3, 4, 0)).toBe(1);
    expect(unread(28, 3, 1, 0)).toBe(0);
  });

  test("a layer that links everything needs a weight per pair of pixels", () => {
    expect(denseWeights(784, 676)).toBe(530660);
  });
});

import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { beforeAll, describe, expect, test } from "vitest";
import {
  accuracy, columnShare, COURSE_MATRIX, groups, LAYOUTS, macroRecall, mostConfused, oneVsRest, precisionOf, PRINTED, read, readDigits, recallOf,
  rowShare, smallSample, topError, weighted, type DigitReading,
} from "./confusion";
import { parseDigits } from "./digits";
import { countsAt, rates } from "./roc";

describe("the 200 clients of the first part", () => {
  test("44 of them default, and at 0,3 accepting everybody would be right more often than the model", () => {
    const sample = smallSample();
    expect(sample).toHaveLength(200);
    const at = countsAt(sample, 0.3);
    expect([at.tp, at.fn, at.fp, at.tn]).toEqual([28, 16, 29, 127]);
    expect(at.accuracy).toBeLessThan(at.baseline);
  });
});

describe("a small matrix read in every direction", () => {
  // Written in rows, answered in columns.
  const matrix = [[8, 2, 0], [1, 6, 3], [0, 0, 0]];

  test("a line gives the recall, a column the precision, and an empty column has none", () => {
    expect(rowShare(matrix, 0, 1)).toBeCloseTo(0.2);
    expect(columnShare(matrix, 0, 1)).toBeCloseTo(2 / 8);
    expect(recallOf(matrix, 1)).toBeCloseTo(0.6);
    expect(precisionOf(matrix, 1)).toBeCloseTo(6 / 8);
    expect(rowShare(matrix, 2, 0)).toBeNull();
    expect(columnShare([[0, 2], [0, 3]], 0, 0)).toBeNull();
    expect(accuracy(matrix)).toBeCloseTo(14 / 20);
  });

  test("one class against the others gives back four cells", () => {
    expect(oneVsRest(matrix, 1)).toEqual({ tp: 6, fn: 4, fp: 2, tn: 8 });
  });

  test("a class counted several times changes its line only", () => {
    expect(weighted(matrix, 1, 3)).toEqual([[8, 2, 0], [3, 18, 9], [0, 0, 0]]);
    expect(matrix[1]).toEqual([1, 6, 3]);
  });
});

describe("the course's matrix, printed by scikit-learn", () => {
  test("only one reading of the four numbers counts the 1 991 defaults of the test", () => {
    expect(PRINTED).toEqual([6676, 333, 1304, 687]);
    const defaults = Object.fromEntries(Object.keys(LAYOUTS).map((id) => {
      const cells = read(id as keyof typeof LAYOUTS);
      return [id, cells.tp + cells.fn];
    }));
    expect(defaults).toEqual({ sklearn: 1991, slide: 7009, columns: 7980, mirror: 1020 });
    expect(read("sklearn")).toEqual(COURSE_MATRIX);
    expect(rates(read("slide")).recall).toBeCloseTo(0.9525, 3);
    // Both right answers stay on the same diagonal: the accuracy does not give the mistake away.
    for (const id of Object.keys(LAYOUTS)) expect(rates(read(id as keyof typeof LAYOUTS)).accuracy).toBeCloseTo(0.8181, 3);
  });
});

describe("the thousand digits never shown, read by the nearest average image", () => {
  let digits: DigitReading;
  beforeAll(() => {
    digits = readDigits(parseDigits(gunzipSync(readFileSync("public/data/mnist.bin"))));
  }, 30000);

  test("ten average images and a matrix of 100 images a line", () => {
    expect(digits.means).toHaveLength(10);
    expect(digits.means[0]).toHaveLength(28);
    expect(digits.matrix.map((line) => line.reduce((a, b) => a + b, 0))).toEqual(Array(10).fill(100));
    expect(accuracy(digits.matrix)).toBeCloseTo(0.807, 3);
    // As many images of each digit: the mean of the ten recalls is the accuracy.
    expect(macroRecall(digits.matrix)).toBeCloseTo(accuracy(digits.matrix), 10);
  });

  test("the 1 attracts answers: nearly all 1s found, yet much of what is called 1 is something else", () => {
    expect(recallOf(digits.matrix, 1)).toBeCloseTo(0.96);
    expect(precisionOf(digits.matrix, 1)).toBeCloseTo(96 / 138);
  });

  test("the cells keep their images", () => {
    expect(mostConfused(digits.matrix)).toEqual({ truth: 8, answered: 3, count: 11 });
    expect(digits.cell(8, 3)).toHaveLength(11);
    expect(digits.cell(8, 3)[0].label).toBe(8);
  });

  test("with ten times as many 7s, counts, columns and lines point at three different errors", () => {
    const heavy = weighted(digits.matrix, 7, 10);
    expect(topError(heavy, "count")).toEqual({ truth: 7, answered: 1 });
    expect(topError(heavy, "column")).toEqual({ truth: 7, answered: 2 });
    expect(topError(heavy, "row")).toEqual({ truth: 8, answered: 3 });
    expect(macroRecall(heavy)).toBeCloseTo(accuracy(digits.matrix), 10);
    expect(accuracy(heavy)).toBeGreaterThan(accuracy(digits.matrix) + 0.02);
    for (const view of ["count", "column", "row"] as const) expect(topError(digits.matrix, view)).toEqual({ truth: 8, answered: 3 });
  });
});

describe("two groups, one of which defaults twice as often", () => {
  test("with one threshold, the group that defaults more is refused more when good, and slips through less when not", () => {
    const { a, b } = groups(true);
    const [at, other] = [countsAt(a, 0.22), countsAt(b, 0.22)];
    expect(at.falsePositiveRate).toBeGreaterThan(other.falsePositiveRate + 0.2);
    expect(at.recall).toBeGreaterThan(other.recall + 0.2);
    expect((at.tp + at.fn) / a.length).toBeCloseTo(0.29, 2);
    expect((other.tp + other.fn) / b.length).toBeCloseTo(0.15, 2);
  });

  test("a model that does not see the group narrows the gap without closing it: the score carries a trace of it", () => {
    const gap = (knows: boolean) => {
      const { a, b } = groups(knows);
      return countsAt(a, 0.22).falsePositiveRate - countsAt(b, 0.22).falsePositiveRate;
    };
    expect(gap(false)).toBeGreaterThan(0.05);
    expect(gap(false)).toBeLessThan(gap(true) / 2);
  });
});

import { describe, expect, test } from "vitest";
import { dashOf, legendKeys, PATTERN_NAMES, patternName, strokePatterns } from "./patterns";
import { LINE_PATTERNS, MARGIN_PATTERNS, PROBABILITY_PATTERNS } from "./lossColors";

describe("every line of a chart with several lines has a pattern of its own", () => {
  test("a lone line stays solid", () => {
    expect(strokePatterns([{}])).toEqual([undefined]);
    expect(strokePatterns([{ dashed: true }])).toEqual(["6 6"]);
  });

  test("lines that say nothing are told apart by their pattern, not only their colour", () => {
    const out = strokePatterns([{}, {}, {}, {}, {}]);
    expect(new Set(out).size).toBe(5);
    expect(out[0]).toBeUndefined();
  });

  test("a line asked to be dashed keeps the dashes and no other line takes them", () => {
    const out = strokePatterns([{}, { dashed: true }, {}]);
    expect(out[1]).toBe("6 6");
    expect(out[0]).toBeUndefined();
    expect(out[2]).not.toBe("6 6");
    expect(new Set(out).size).toBe(3);
  });

  test("two lines both asked to be dashed still differ", () => {
    const out = strokePatterns([{ dashed: true }, { dashed: true }]);
    expect(new Set(out).size).toBe(2);
  });

  test("there are as many names for the legend as patterns", () => {
    expect(PATTERN_NAMES).toHaveLength(5);
  });

  test("a named pattern and its dasharray go both ways", () => {
    for (const name of PATTERN_NAMES) expect(patternName(dashOf(name))).toBe(name);
    expect(dashOf(undefined)).toBeUndefined();
  });

  test("the legend keys follow the lines: nothing for a solid line, the pattern name for the others", () => {
    expect(legendKeys([{}, { dashed: true }, {}])).toEqual([undefined, "dashed", "dotted"]);
  });

  test("each loss keeps one pattern from chart to chart, and the losses of a chart never share one", () => {
    for (const patterns of [LINE_PATTERNS, MARGIN_PATTERNS, PROBABILITY_PATTERNS]) {
      const used = Object.values(patterns);
      expect(new Set(used).size).toBe(used.length);
      expect(patterns.squared).toBeUndefined();
    }
  });
});

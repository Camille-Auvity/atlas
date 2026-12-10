import { describe, expect, test } from "vitest";
import { strokePatterns, PATTERN_NAMES } from "./patterns";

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
});

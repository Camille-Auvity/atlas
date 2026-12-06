import { describe, expect, test } from "vitest";
import { euros, missedBy, num, percentOf, powers, thousandths, tiny } from "./format";

describe("numbers in French", () => {
  test("a decimal comma, a true minus, no grouping, an exponent beyond ten thousand or under a thousandth", () => {
    expect(num(8.026, 1)).toBe("8,0");
    expect(num(1717.4)).toBe("1717");
    expect(num(-0.5, 2)).toBe("−0,50");
    expect(num(12345)).toBe("1,2e+4");
    expect(num(-12345)).toBe("−1,2e+4");
    expect(num(0.0004)).toBe("4,0e-4");
    expect(num(NaN)).toBe("–");
    expect(thousandths(0.0004)).toBe("0,000");
  });

  test("money has its symbol after, and a runaway amount is said in words", () => {
    expect(euros(45.2)).toBe("45 €");
    expect(euros(-45.2)).toBe("−45 €");
    expect(euros(4.2e6)).toBe("plus de 10 000 €");
    expect(euros(-4.2e6)).toBe("moins de −10 000 €");
  });

  test("a percentage has a space before its sign, and a miss of ten times or more is said in words", () => {
    expect(percentOf(0.134)).toBe("13 %");
    expect(missedBy(1717, 1518)).toBe("13 %");
    expect(missedBy(1e5, 1518)).toBe("plus de 1000 %");
    expect(tiny(0.0001)).toBe("moins de 0,001");
    expect(powers(0.5)).toBe("0,5");
    expect(powers(12345)).toBe("1,2 × 10⁴");
  });
});

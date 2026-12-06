import { describe, expect, test, vi } from "vitest";

// Imports are hoisted, so the choice is stored first: the page is read in English from its first line.
vi.hoisted(() => localStorage.setItem("atlas-lang", "en"));

import { euros, missedBy, num, percentOf, powers, thousandths, tiny } from "./format";
import { chooseLang, LANG, LOCALE, page, tr } from "./i18n";

describe("a page in English", () => {
  test("the stored choice is the language, and a pair gives its English text", () => {
    expect(LANG).toBe("en");
    expect(LOCALE).toBe("en-US");
    expect(tr("bonjour", "hello")).toBe("hello");
    expect(document.documentElement.lang).toBe("en");
  });

  test("numbers have a decimal point, thousands are grouped, the minus is a true one", () => {
    expect(num(8.026, 1)).toBe("8.0");
    expect(num(1717.4)).toBe("1,717");
    expect(num(-0.5, 2)).toBe("−0.50");
    expect(num(12345)).toBe("1.2e+4");
    expect(num(-12345)).toBe("−1.2e+4");
    expect(num(NaN)).toBe("–");
    expect(thousandths(0.0004)).toBe("0.000");
  });

  test("money has its symbol first, and a runaway amount is said in words", () => {
    expect(euros(45.2)).toBe("€45");
    expect(euros(-45.2)).toBe("−€45");
    expect(euros(1717)).toBe("€1,717");
    expect(euros(4.2e6)).toBe("over €10,000");
    expect(euros(-4.2e6)).toBe("below −€10,000");
  });

  test("a percentage has no space before its sign, and a miss of ten times or more is said in words", () => {
    expect(percentOf(0.134)).toBe("13%");
    expect(missedBy(1717, 1518)).toBe("13%");
    expect(missedBy(1e5, 1518)).toBe("over 1000%");
    expect(tiny(0.0001)).toBe("under 0.001");
    expect(tiny(0.25)).toBe("0.250");
    expect(powers(0.5)).toBe("0.5");
    expect(powers(12345)).toBe("1.2 × 10⁴");
  });

  test("choosing the other language stores it and reloads; choosing the same one does nothing", () => {
    const reload = vi.spyOn(page, "reload").mockImplementation(() => {});
    chooseLang("en");
    expect(reload).not.toHaveBeenCalled();
    chooseLang("fr");
    expect(localStorage.getItem("atlas-lang")).toBe("fr");
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

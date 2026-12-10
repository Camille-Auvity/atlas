import { parseSync } from "rolldown/utils";
import { describe, expect, test } from "vitest";
import { dmath } from "./dmath";

/** How many units of the last digit apart two numbers are. */
const ulps = (a: number, b: number) => {
  if (a === b) return 0;
  if (!Number.isFinite(a) || !Number.isFinite(b)) return Infinity;
  const scale = Math.max(Math.abs(a), Math.abs(b), 1e-300);
  return Math.abs(a - b) / (scale * Number.EPSILON);
};
const worst = (f: (x: number) => number, g: (x: number) => number, from: number, to: number, steps = 4000) => {
  let max = 0;
  for (let i = 0; i <= steps; i += 1) max = Math.max(max, ulps(f(from + ((to - from) * i) / steps), g(from + ((to - from) * i) / steps)));
  return max;
};

describe("math that does not depend on the machine", () => {
  test("exp, log and tanh stay within a few units of the last digit of the engine's", () => {
    expect(worst(dmath.exp, Math.exp, -30, 30)).toBeLessThan(4);
    expect(worst(dmath.exp, Math.exp, -700, 700)).toBeLessThan(40);
    expect(worst(dmath.log, Math.log, 1e-6, 50)).toBeLessThan(4);
    expect(worst(dmath.log, Math.log, 0.5, 2)).toBeLessThan(8);
    expect(worst((x) => dmath.log(10 ** x), (x) => Math.log(10 ** x), -300, 300)).toBeLessThan(40);
    expect(worst(dmath.tanh, Math.tanh, -6, 6)).toBeLessThan(6);
  });

  test("sin, cos and atan2 stay close too", () => {
    const absolute = (f: (x: number) => number, g: (x: number) => number, from: number, to: number) => {
      let max = 0;
      for (let i = 0; i <= 5000; i += 1) { const x = from + ((to - from) * i) / 5000; max = Math.max(max, Math.abs(f(x) - g(x))); }
      return max;
    };
    expect(absolute(dmath.sin, Math.sin, -50, 50)).toBeLessThan(2e-15);
    expect(absolute(dmath.cos, Math.cos, -50, 50)).toBeLessThan(2e-15);
    expect(absolute(dmath.sin, Math.sin, -1e5, 1e5)).toBeLessThan(1e-11);
    let angle = 0;
    for (let i = 0; i < 3000; i += 1) {
      const t = (i / 3000) * 2 * Math.PI - Math.PI;
      angle = Math.max(angle, Math.abs(dmath.atan2(Math.sin(t) * 3, Math.cos(t) * 3) - Math.atan2(Math.sin(t) * 3, Math.cos(t) * 3)));
    }
    expect(angle).toBeLessThan(1e-15);
  });

  test("the special values are the engine's", () => {
    expect(dmath.exp(0)).toBe(1);
    expect(dmath.exp(710)).toBe(Infinity);
    expect(dmath.exp(-800)).toBe(0);
    expect(dmath.log(1)).toBe(0);
    expect(dmath.log(0)).toBe(-Infinity);
    expect(dmath.log(-1)).toBeNaN();
    expect(dmath.log(5e-324)).toBeCloseTo(Math.log(5e-324), 9);
    expect(dmath.sin(0)).toBe(0);
    expect(dmath.cos(0)).toBe(1);
    expect(dmath.tanh(50)).toBe(1);
    expect(dmath.tanh(-50)).toBe(-1);
    expect(dmath.atan2(0, -1)).toBe(Math.PI);
    expect(dmath.atan2(1, 0)).toBe(Math.PI / 2);
    expect(dmath.atan2(-1, -1)).toBeCloseTo(-3 * Math.PI / 4, 15);
    expect(dmath.hypot(3, 4)).toBe(5);
    expect(dmath.hypot(5, 12)).toBe(13);
    expect(dmath.hypot(1e200, 1e200) / 1e200).toBeCloseTo(Math.SQRT2, 14);
  });

  test("the powers of ten and of two give whole numbers", () => {
    for (let n = -20; n <= 22; n += 1) expect(dmath.log10(Number(`1e${n}`))).toBe(n);
    expect(dmath.log10(1000)).toBe(3);
    expect(dmath.log10(0.001)).toBe(-3);
    for (let n = -30; n <= 30; n += 1) expect(dmath.log2(2 ** n)).toBe(n);
    expect(dmath.log10(50)).toBeCloseTo(Math.log10(50), 14);
    expect(dmath.log2(10)).toBeCloseTo(Math.log2(10), 14);
  });

  test("powers: whole exponents are exact, the others close", () => {
    expect(dmath.pow(10, 3)).toBe(1000);
    expect(dmath.pow(10, -2)).toBe(0.01);
    expect(dmath.pow(2, 10)).toBe(1024);
    expect(dmath.pow(-2, 3)).toBe(-8);
    expect(dmath.pow(0, 0)).toBe(1);
    expect(dmath.pow(4, 0.5)).toBe(2);
    expect(dmath.pow(-4, 0.5)).toBeNaN();
    expect(ulps(dmath.pow(0.9, 100), 0.9 ** 100)).toBeLessThan(40);
    expect(ulps(dmath.pow(7.3, 0.75), 7.3 ** 0.75)).toBeLessThan(8);
    expect(ulps(dmath.pow(10, -1.4), 10 ** -1.4)).toBeLessThan(8);
  });

  test("log1p is exact near zero and agrees elsewhere", () => {
    expect(dmath.log1p(0)).toBe(0);
    expect(ulps(dmath.log1p(1e-10), Math.log1p(1e-10))).toBeLessThan(2);
    expect(worst(dmath.log1p, Math.log1p, -0.9, 20)).toBeLessThan(8);
  });
});

// Every file of the site, as text; the tests and this module itself may use the engine's own.
const SOURCES = import.meta.glob<string>("../**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });
const THE_ENGINES = new Set(["exp", "log", "log2", "log10", "log1p", "sin", "cos", "tanh", "atan2", "pow", "hypot", "expm1", "sinh", "cosh", "tan", "atan", "asin", "acos", "cbrt", "asinh", "acosh", "atanh"]);

type Node = { type: string; [key: string]: unknown };
const isNode = (v: unknown): v is Node => typeof v === "object" && v !== null && typeof (v as Node).type === "string";
function offences(file: string, text: string): string[] {
  const found: string[] = [];
  const visit = (n: Node) => {
    if (n.type === "MemberExpression" && isNode(n.object) && n.object.type === "Identifier" && n.object.name === "Math" && isNode(n.property) && n.property.type === "Identifier" && THE_ENGINES.has(n.property.name as string)) found.push(`${file}: Math.${n.property.name as string}`);
    if ((n.type === "BinaryExpression" && n.operator === "**") || (n.type === "AssignmentExpression" && n.operator === "**=")) found.push(`${file}: the ** operator`);
    for (const [key, value] of Object.entries(n)) {
      if (key === "parent") continue;
      if (Array.isArray(value)) for (const v of value) { if (isNode(v)) visit(v); }
      else if (isNode(value)) visit(value);
    }
  };
  visit(parseSync(file.split("/").pop()!, text).program as unknown as Node);
  return found;
}

describe("no engine-dependent math in the site", () => {
  test("every file computes through dmath, never through Math.exp, log, sin, cos, tanh, atan2, pow, hypot… or the ** operator", () => {
    const files = Object.entries(SOURCES).filter(([file]) => !/\.test\.tsx?$/.test(file) && !file.endsWith("/lib/dmath.ts"));
    expect(files.length).toBeGreaterThan(200);
    expect(files.flatMap(([file, text]) => offences(file, text))).toEqual([]);
  });
});

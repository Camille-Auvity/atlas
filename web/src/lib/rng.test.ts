import { describe, expect, test } from "vitest";
import { createRng, gaussian } from "./rng";

describe("createRng", () => {
  test("is deterministic for a given seed", () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  test("produces values in [0, 1)", () => {
    const rng = createRng(7);
    for (let i = 0; i < 2000; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  test("different seeds produce different sequences", () => {
    const a = createRng(1);
    const b = createRng(2);
    expect(a()).not.toBeCloseTo(b(), 9);
  });
});

describe("gaussian", () => {
  test("has approximately mean 0 and standard deviation 1", () => {
    const rng = createRng(123);
    const samples = Array.from({ length: 8000 }, () => gaussian(rng));
    const mean = samples.reduce((s, v) => s + v, 0) / samples.length;
    const variance = samples.reduce((s, v) => s + (v - mean) ** 2, 0) / samples.length;
    expect(mean).toBeGreaterThan(-0.05);
    expect(mean).toBeLessThan(0.05);
    expect(Math.sqrt(variance)).toBeGreaterThan(0.9);
    expect(Math.sqrt(variance)).toBeLessThan(1.1);
  });
});

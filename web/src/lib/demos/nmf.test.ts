import { describe, expect, test } from "vitest";
import { closest, cosine, factorAnalysis, images, nmf, oneFactor, PARTS, pcaFit, pcaLoadings, PIXELS, readable, recovered, relativeError, scaled } from "./nmf";

describe("the images", () => {
  const V = images();
  test("150 images of 36 non-negative pixels, the same every time", () => {
    expect(V).toHaveLength(150);
    expect(V[0]).toHaveLength(PIXELS);
    expect(Math.min(...V.flat())).toBeGreaterThanOrEqual(0);
    expect(images()).toEqual(V);
    expect(images(150, 2)).not.toEqual(V);
  });
  test("the four parts are bars that cross in four pixels", () => {
    expect(PARTS).toHaveLength(4);
    expect(PARTS.map((p) => p.reduce((a, b) => a + b, 0))).toEqual([6, 6, 6, 6]);
    const crossings = PARTS[0].map((v, i) => v * PARTS[2][i] + v * PARTS[3][i] + PARTS[1][i] * PARTS[2][i] + PARTS[1][i] * PARTS[3][i]).reduce((a, b) => a + b, 0);
    expect(crossings).toBe(4);
  });
});

describe("non-negative matrix factorisation", () => {
  const V = images();

  test("the factors stay non-negative, and the error falls with the rounds", () => {
    const errors = [0, 2, 5, 20, 50].map((n) => nmf(V, 4, n).error);
    errors.slice(1).forEach((e, i) => expect(e).toBeLessThan(errors[i]));
    const m = nmf(V, 4, 20);
    expect(Math.min(...m.W.flat(), ...m.H.flat())).toBeGreaterThanOrEqual(0);
    expect(relativeError(V, m.W, m.H)).toBe(m.error);
  });

  test("four components read the four bars, one for each", () => {
    const m = nmf(V, 4, 300);
    expect(m.error).toBeCloseTo(0.0616, 3);
    expect(readable(m.H)).toBe(1);
    expect(recovered(m.H)).toBe(1);
    expect(new Set(m.H.map((h) => closest(h).part)).size).toBe(4);
    m.H.forEach((h) => expect(closest(h).cosine).toBeGreaterThan(0.99));
  });

  test("two components merge the bars, eight split or repeat them, and the error barely tells", () => {
    expect(readable(nmf(V, 2, 300).H)).toBe(0);
    expect(readable(nmf(V, 3, 300).H)).toBeCloseTo(2 / 3, 8);
    const eight = nmf(V, 8, 300);
    expect(readable(eight.H)).toBe(0.5);
    expect(recovered(eight.H)).toBe(1);
    expect(nmf(V, 4, 300).error - eight.error).toBeLessThan(0.01);
    expect(nmf(V, 2, 300).error).toBeGreaterThan(5 * nmf(V, 4, 300).error);
  });

  test("a start at random changes the order of the parts, not what they are", () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const m = nmf(V, 4, 300, seed);
      expect(readable(m.H)).toBe(1);
      expect(m.error).toBeCloseTo(0.0616, 3);
    }
  });

  test("the parts are scaled to be drawn", () => {
    scaled(nmf(V, 4, 50).H).forEach((h) => expect(Math.max(...h)).toBeCloseTo(1, 10));
    expect(cosine([1, 0], [0, 1])).toBe(0);
    expect(cosine([2, 0], [1, 0])).toBe(1);
  });
});

describe("PCA on the same images", () => {
  const V = images();
  test("it rebuilds a little better than NMF at 4 components, with components that are not parts and are partly negative", () => {
    const p = pcaFit(V, 4);
    expect(p.error).toBeLessThan(nmf(V, 4, 300).error);
    expect(p.error).toBeCloseTo(0.06, 2);
    expect(readable(p.components)).toBe(0);
    expect(p.negative).toBeGreaterThan(0.3);
    expect(p.components).toHaveLength(4);
  });
  test("its error never rises with the components", () => {
    const e = [1, 2, 3, 4, 5, 8].map((r) => pcaFit(V, r).error);
    e.slice(1).forEach((x, i) => expect(x).toBeLessThanOrEqual(e[i] + 1e-12));
  });
});

describe("factor analysis", () => {
  test("it finds the loadings of a one-factor model exactly, where the first principal component overstates the weak ones", () => {
    const R = oneFactor([0.9, 0.8, 0.7, 0.3]);
    const f = factorAnalysis(R);
    [0.9, 0.8, 0.7, 0.3].forEach((l, i) => expect(f.loadings[i]).toBeCloseTo(l, 6));
    expect(f.uniqueness[3]).toBeCloseTo(0.91, 6);
    const p = pcaLoadings(R);
    expect(p[3]).toBeCloseTo(0.442, 3);
    expect(p[3]).toBeGreaterThan(f.loadings[3] + 0.1);
  });
});

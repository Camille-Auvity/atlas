import { describe, expect, test } from "vitest";
import { scored } from "./dbscan";
import { analyse, crossShare, eigen, eigengap, embed, graphOf, laplacian, linkCount, normalisedCut, plainKMeans, sampleShape, spectral } from "./spectral";

describe("the Laplacian and its eigenvectors", () => {
  test("a symmetric matrix is rebuilt by its eigenpairs, in increasing order", () => {
    const A = [[2, 1, 0], [1, 3, 1], [0, 1, 4]];
    const { values, vectors } = eigen(A);
    expect(values[0]).toBeLessThanOrEqual(values[1]);
    expect(values[1]).toBeLessThanOrEqual(values[2]);
    expect(values.reduce((a, b) => a + b, 0)).toBeCloseTo(9, 8);
    vectors.forEach((v, k) => A.forEach((row, i) => expect(row.reduce((t, a, j) => t + a * v[j], 0)).toBeCloseTo(values[k] * v[i], 8)));
  });

  test("the square roots of the degrees are in the null space of the normalised Laplacian", () => {
    const { points } = sampleShape("blobs");
    const w = graphOf(points, 8);
    const root = w.map((row) => Math.sqrt(row.reduce((a, b) => a + b, 0)));
    laplacian(w).forEach((row) => expect(row.reduce((t, a, j) => t + a * root[j], 0)).toBeCloseTo(0, 8));
  });

  test("a graph in three pieces has three null eigenvalues, and the eigengap says three", () => {
    const { points } = sampleShape("blobs");
    const a = analyse(points, 10);
    expect(a.pieces).toBe(3);
    expect(a.values.slice(0, 3).every((v) => v < 1e-9)).toBe(true);
    expect(a.values[3]).toBeGreaterThan(0.03);
    expect(eigengap(a.values)).toBe(3);
  });
});

describe("the shapes", () => {
  test("sizes and true groups", () => {
    const sizes = (shape: "crescents" | "rings" | "blobs") => { const c = sampleShape(shape); return [c.points.length, Math.max(...c.truth) + 1]; };
    expect(sizes("crescents")).toEqual([180, 2]);
    expect(sizes("rings")).toEqual([100, 2]);
    expect(sizes("blobs")).toEqual([120, 3]);
  });
  test("the same seed gives the same points, another seed other ones", () => {
    expect(sampleShape("rings", 3).points).toEqual(sampleShape("rings", 3).points);
    expect(sampleShape("rings", 3).points).not.toEqual(sampleShape("rings", 4).points);
  });
});

describe("spectral clustering", () => {
  const { points, truth } = sampleShape("rings", 1);

  test("it finds a disk in a ring, which k-means cuts in half", () => {
    expect(scored(spectral(points, 10, 2).labels, truth)).toBe(1);
    expect(scored(plainKMeans(points, 2), truth)).toBeLessThan(0.7);
  });

  test("the true groups have a lower normalised cut than what k-means finds", () => {
    const w = graphOf(points, 10);
    expect(normalisedCut(w, truth)).toBeLessThan(0.01);
    expect(normalisedCut(w, plainKMeans(points, 2))).toBeGreaterThan(0.05);
  });

  test("too few neighbours break the graph into many pieces; too many link the groups", () => {
    expect(analyse(points, 3).pieces).toBeGreaterThan(5);
    const few = analyse(points, 3).weights;
    const many = analyse(points, 40).weights;
    expect(linkCount(many)).toBeGreaterThan(10 * linkCount(few) / 2);
    expect(crossShare(many, truth)).toBeGreaterThan(0.03);
    expect(crossShare(few, truth)).toBe(0);
    expect(scored(spectral(points, 40, 2).labels, truth)).toBeLessThan(0.7);
  });

  test("the embedding has unit rows of k coordinates", () => {
    const a = analyse(points, 10);
    const e = embed(a.vectors, 3);
    expect(e[0]).toHaveLength(3);
    e.forEach((row) => expect(Math.hypot(...row)).toBeCloseTo(1, 8));
  });

  test("a group's points sit close together in the embedding", () => {
    const e = spectral(points, 10, 2).embedding;
    const centre = (g: number) => [0, 1].map((c) => e.filter((_, i) => truth[i] === g).reduce((t, r) => t + r[c], 0) / truth.filter((t) => t === g).length);
    const [a, b] = [centre(0), centre(1)];
    expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(1.2);
  });
});

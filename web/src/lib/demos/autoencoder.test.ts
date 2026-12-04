import { describe, expect, test } from "vitest";
import { codeOf, decode, manifold, rateExperiment, rebuildGap, rebuildOne, shapeCloud, trainAutoencoder } from "./autoencoder";
import { pca, rebuildError } from "./pca";

const straight = shapeCloud("line", 1, 120);
const bent = shapeCloud("bend", 1, 120);
const unseen = shapeCloud("bend", 2, 200);
const settings = { code: 1, hidden: 8, seed: 3, epochs: 300 };

describe("the two clouds", () => {
  test("are reproducible, two numbers per point", () => {
    expect(shapeCloud("bend", 1, 120)).toEqual(bent);
    expect(bent).toHaveLength(120);
    expect(bent[0]).toHaveLength(2);
  });
});

describe("an autoencoder", () => {
  const linear = trainAutoencoder(straight, { ...settings, bend: false });
  const curved = trainAutoencoder(bent, { ...settings, bend: true });

  test("without activation functions rebuilds as well as PCA, and no better", () => {
    const reference = rebuildError(pca(straight), straight, 1);
    expect(rebuildGap(linear.net, straight)).toBeGreaterThan(reference * 0.95);
    expect(rebuildGap(linear.net, straight)).toBeLessThan(reference * 1.05);
  });

  test("with activation functions bends, and beats PCA on points it has not seen", () => {
    expect(rebuildGap(curved.net, unseen)).toBeLessThan(0.5 * rebuildError(pca(bent), unseen, 1));
  });

  test("squeezes each point into as many numbers as the bottleneck holds, then rebuilds it", () => {
    const code = codeOf(curved.net, bent[0]);
    expect(code).toHaveLength(1);
    expect(decode(curved.net, code)).toEqual(rebuildOne(curved.net, bent[0]));
  });

  test("as wide as its input, the bottleneck loses almost nothing", () => {
    const wide = trainAutoencoder(bent, { ...settings, code: 2, bend: true });
    expect(rebuildGap(wide.net, bent)).toBeLessThan(0.6 * rebuildGap(curved.net, bent));
  });

  test("keeps the random start and the requested epochs, and its loss falls", () => {
    const run = trainAutoencoder(bent, { ...settings, bend: true, keep: [10, 100] });
    expect(run.snapshots.map((s) => s.epoch)).toEqual([0, 10, 100, 300]);
    expect(rebuildGap(run.snapshots[3].net, bent)).toBeLessThan(rebuildGap(run.snapshots[0].net, bent) / 3);
  });

  test("is the same from one run to the next, and differs with the starting weights", () => {
    expect(rebuildGap(trainAutoencoder(bent, { ...settings, bend: true }).net, bent)).toBe(rebuildGap(curved.net, bent));
    expect(rebuildGap(trainAutoencoder(bent, { ...settings, bend: true, seed: 4 }).net, bent)).not.toBe(rebuildGap(curved.net, bent));
  });

  test("draws the line it can rebuild, from the lowest code to the highest", () => {
    const line = manifold(curved.net, bent, 50);
    expect(line).toHaveLength(50);
    expect(rebuildGap(curved.net, line)).toBeLessThan(0.25);
  });
});

describe("the course's yield curve, 30 changes through 3 numbers", () => {
  const run = rateExperiment();

  test("on a curve that moves linearly, the autoencoder wins on the training months and loses on new ones", () => {
    expect(run.seeds).toHaveLength(3);
    for (const seed of run.seeds) {
      expect(seed.train).toBeLessThan(run.pca.train);
      expect(seed.test).toBeGreaterThan(run.pca.test);
    }
  }, 30000);

  test("rebuilds a month of 30 yields, and is computed only once", () => {
    expect(run.rebuilt(0).real).toHaveLength(30);
    expect(run.rebuilt(0).autoencoder).toHaveLength(30);
    expect(run.rebuilt(0).pca).toHaveLength(30);
    expect(rateExperiment()).toBe(run);
  });
});

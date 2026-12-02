import { expect, test } from "vitest";
import { generateClusterDataset, generateCorrelatedCloud, kMeans, principalComponent } from "./unsupervised";

test("principalComponent finds the exact y=x direction on a noiseless correlated cloud", () => {
  const points = generateCorrelatedCloud(1, 50, 1);
  // correlation 1 means every point lies exactly on y = x by construction
  for (const [x, y] of points) expect(y).toBeCloseTo(x, 9);
  const pc = principalComponent(points);
  const normalized = Math.abs(pc.direction[0] * Math.SQRT1_2 + pc.direction[1] * Math.SQRT1_2);
  expect(normalized).toBeCloseTo(1, 6);
  expect(pc.explainedVarianceRatio).toBeCloseTo(1, 6);
});

test("principalComponent finds no dominant direction on an uncorrelated cloud", () => {
  const points = generateCorrelatedCloud(2, 500, 0);
  const pc = principalComponent(points);
  expect(pc.explainedVarianceRatio).toBeLessThan(0.7);
});

test("generateCorrelatedCloud and generateClusterDataset are deterministic for a given seed", () => {
  expect(generateCorrelatedCloud(4, 20, 0.5)).toEqual(generateCorrelatedCloud(4, 20, 0.5));
  expect(generateClusterDataset(4, 3, 20)).toEqual(generateClusterDataset(4, 3, 20));
});

test("kMeans recovers well-separated clusters", () => {
  const perCluster = 20;
  const points = generateClusterDataset(3, 3, perCluster);
  const { assignments } = kMeans(points, 3, 50);
  for (let c = 0; c < 3; c++) {
    const chunk = assignments.slice(c * perCluster, (c + 1) * perCluster);
    expect(new Set(chunk).size).toBe(1);
  }
  expect(new Set(assignments).size).toBe(3);
});

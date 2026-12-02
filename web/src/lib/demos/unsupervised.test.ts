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

test("generateCorrelatedCloud achieves its target correlation at an interior value, not just at 0 or 1", () => {
  // A large n for a stable empirical estimate of the achieved Pearson
  // correlation. This is the test that would have caught the earlier bug
  // where the interior-correlation branch actually produced an achieved
  // correlation of correlation^2 (e.g. 0.49 instead of 0.7) — the pinned
  // endpoint tests (0 and 1) can't see that, since x^2 = x only there.
  const points = generateCorrelatedCloud(9, 2000, 0.5);
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const n = points.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let cov = 0;
  let varX = 0;
  let varY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    cov += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }
  const pearson = cov / Math.sqrt(varX * varY);
  expect(pearson).toBeCloseTo(0.5, 1);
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

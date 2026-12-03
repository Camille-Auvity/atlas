import { expect, test } from "vitest";
import { descentPath, fitLine, funnelSample, lineLoss, lineSample, lossEllipse, missRates, rejectionRate, walkSample } from "./linear";

const points = lineSample(3, 24);
const best = fitLine(points);
const residuals = points.map((p) => p.y - best.a - best.b * p.x);

test("OLS residuals sum to zero and are uncorrelated with x", () => {
  expect(residuals.reduce((s, e) => s + e, 0)).toBeCloseTo(0, 10);
  expect(residuals.reduce((s, e, i) => s + e * points[i].x, 0)).toBeCloseTo(0, 10);
});

test("no nearby line has a smaller loss", () => {
  for (const [da, db] of [[0.01, 0], [-0.01, 0], [0, 0.01], [0, -0.01]]) {
    expect(lineLoss(points, { a: best.a + da, b: best.b + db })).toBeGreaterThan(lineLoss(points, best));
  }
});

test("R² is the share of variation captured by the fitted values", () => {
  const explained = points.reduce((s, p) => s + (best.a + best.b * p.x - best.yMean) ** 2, 0);
  expect(best.r2).toBeCloseTo(explained / best.sst, 10);
});

test("gradient descent reaches the OLS line from a bad start", () => {
  const path = descentPath(points, { a: -1.5, b: -2 }, 0.35, 60);
  expect(path[60].a).toBeCloseTo(best.a, 3);
  expect(path[60].b).toBeCloseTo(best.b, 3);
  expect(lineLoss(points, path[1])).toBeLessThan(lineLoss(points, path[0]));
});

test("every line of a loss ellipse has the same loss", () => {
  const shifted = points.filter((p) => p.x > -0.4);
  const floor = lineLoss(shifted, fitLine(shifted));
  for (const line of lossEllipse(shifted, 0.2, 12)) expect(lineLoss(shifted, line)).toBeCloseTo(floor + 0.2, 9);
});

test("independent random walks look related far more often than independent noise", () => {
  expect(rejectionRate(false, 600, 80)).toBeLessThan(0.1);
  expect(rejectionRate(true, 600, 80)).toBeGreaterThan(0.6);
});

test("under growing noise White's interval misses less often than the classic one", () => {
  const rates = missRates(600, 60);
  expect(rates.classic).toBeGreaterThan(rates.white + 0.05);
});

test("the samples stay inside the plot", () => {
  for (const p of [...walkSample(2, 60), ...funnelSample(2, 60), ...points]) {
    expect(Math.abs(p.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(p.y)).toBeLessThanOrEqual(2.1);
  }
});

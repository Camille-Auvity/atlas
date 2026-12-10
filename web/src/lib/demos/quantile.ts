import { createRng, gaussian } from "../rng";
import { dmath } from "../dmath";
import { fitLine, lineAt, type Line } from "./linear";
import type { Point } from "./penalized";

// Quantile regression: the line that leaves a share τ of the points under it, found by minimizing the pinball loss
// ρτ(u) = u (τ − 1 if u < 0), the loss that costs τ per unit above the line and 1 − τ per unit below it.

/** The law of the data: a line, and a noise that grows with x, so that the quantile lines fan out. */
export const CENTRE: Line = { a: 0.2, b: 0.5 };
export const spreadAt = (x: number): number => 0.35 + 0.25 * x;

const spread = (rng: () => number, n: number) => Array.from({ length: n }, (_, i) => -0.98 + (1.96 * (i + rng())) / n);

/** n points, one per slice of [−0.98, 0.98], on the line plus a noise that grows to the right. */
export function sample(seed: number, n: number): Point[] {
  const rng = createRng(seed);
  return spread(rng, n).map((x) => ({ x, y: lineAt(CENTRE, x) + spreadAt(x) * gaussian(rng) }));
}

/** Three thousand fresh points of the same law, the same every time: what a band is judged on. */
export function fresh(seed: number): Point[] {
  const rng = createRng(seed + 7000);
  return Array.from({ length: 3000 }, () => {
    const x = -0.98 + 1.96 * rng();
    return { x, y: lineAt(CENTRE, x) + spreadAt(x) * gaussian(rng) };
  });
}

/** Which third of the x range a point is in: 0 on the left, 2 on the right. */
export const thirdOf = (x: number): 0 | 1 | 2 => (x < -0.98 + 1.96 / 3 ? 0 : x < -0.98 + (2 * 1.96) / 3 ? 1 : 2);

/** The pinball loss of one error u = y − ŷ. */
export const pinball = (tau: number, u: number): number => (u >= 0 ? tau * u : (tau - 1) * u);

/** The mean pinball loss of a line. */
export const pinballLoss = (points: Point[], line: Line, tau: number): number =>
  points.reduce((s, p) => s + pinball(tau, p.y - lineAt(line, p.x)), 0) / points.length;

/** The τ quantile of a list: the value that makes the pinball loss smallest. */
export function sampleQuantile(values: number[], tau: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(tau * sorted.length) - 1))];
}

/**
 * The line of the τ quantile. The pinball loss is convex and piecewise linear in (a, b), so a minimum sits at a
 * corner: a line through two of the points. Every such line is tried, and the best kept (the first one on a tie).
 */
export function fitQuantile(points: Point[], tau: number): Line {
  const n = points.length;
  let best: Line = { a: sampleQuantile(points.map((p) => p.y), tau), b: 0 };
  let bestLoss = pinballLoss(points, best, tau);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = points[j].x - points[i].x;
      if (Math.abs(dx) < 1e-12) continue;
      const b = (points[j].y - points[i].y) / dx;
      const line = { a: points[i].y - b * points[i].x, b };
      const loss = pinballLoss(points, line, tau);
      if (loss < bestLoss - 1e-12) {
        best = line;
        bestLoss = loss;
      }
    }
  }
  return best;
}

/** The inverse of the normal distribution function (Acklam's rational approximation, accurate to about 1e-9). */
export function normalQuantile(p: number): number {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const edge = 0.02425;
  const tail = (q: number) => (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  if (p < edge) return tail(Math.sqrt(-2 * dmath.log(p)));
  if (p > 1 - edge) return -tail(Math.sqrt(-2 * dmath.log(1 - p)));
  const q = p - 0.5;
  const r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

/** The line a perfect model would find: the τ quantile of the law of the data, which is a line here. */
export const trueLine = (tau: number): Line => {
  const z = normalQuantile(tau);
  return { a: CENTRE.a + z * spreadAt(0), b: CENTRE.b + z * 0.25 };
};

export type Band = { low: Line; high: Line };

/** Two quantile lines, τ and 1 − τ: the band that should hold 1 − 2τ of the points, wide where the noise is. */
export const quantileBand = (points: Point[], tau: number): Band => ({ low: fitQuantile(points, tau), high: fitQuantile(points, 1 - tau) });

/**
 * The best band of constant width around the least squares line: its half-width is the quantile of the absolute
 * residuals that holds 1 − 2τ of the training points.
 */
export function olsBand(points: Point[], tau: number): Band {
  const fit = fitLine(points);
  const widths = points.map((p) => Math.abs(p.y - lineAt(fit, p.x)));
  const half = sampleQuantile(widths, 1 - 2 * tau);
  return { low: { a: fit.a - half, b: fit.b }, high: { a: fit.a + half, b: fit.b } };
}

/** The share of the points in a third of the x range (or in all of it) that lie inside the band. */
export function bandShare(band: Band, points: Point[], third?: 0 | 1 | 2): number {
  const those = third === undefined ? points : points.filter((p) => thirdOf(p.x) === third);
  return those.filter((p) => p.y >= lineAt(band.low, p.x) && p.y <= lineAt(band.high, p.x)).length / those.length;
}

/** The share of fresh points under a line. */
export const shareUnder = (line: Line, points: Point[]): number => points.filter((p) => p.y <= lineAt(line, p.x)).length / points.length;

/**
 * The share of fresh points under the τ line, over `draws` samples of n points: its mean and the range holding
 * nine draws in ten. Few points make the line of an extreme quantile hang on one or two of them.
 */
export function spreadOfShare(tau: number, n: number, draws: number): { mean: number; low: number; high: number } {
  const test = fresh(1);
  const shares = Array.from({ length: draws }, (_, d) => shareUnder(fitQuantile(sample(100 + d, n), tau), test)).sort((a, b) => a - b);
  return {
    mean: shares.reduce((s, v) => s + v, 0) / draws,
    low: shares[Math.floor(0.05 * (draws - 1))],
    high: shares[Math.ceil(0.95 * (draws - 1))],
  };
}

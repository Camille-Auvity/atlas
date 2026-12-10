import { createRng, gaussian } from "../rng";
import type { Point } from "./penalized";
import { dmath } from "../dmath";

// Simple linear regression y = α + βx + ε as in the course (Session 2):
// β̂ = Cov(x, y) / Var(x), α̂ = ȳ − β̂x̄, with classic and White standard errors.

export type Line = { a: number; b: number };
export type Ols = Line & {
  n: number; xMean: number; yMean: number; sxx: number; sxy: number;
  ssr: number; sst: number; r2: number; se: number; seWhite: number;
};

export const lineAt = (l: Line, x: number): number => l.a + l.b * x;
const sum = (values: number[]) => values.reduce((s, v) => s + v, 0);

export function fitLine(points: Point[]): Ols {
  const n = points.length;
  const xMean = sum(points.map((p) => p.x)) / n;
  const yMean = sum(points.map((p) => p.y)) / n;
  const sxx = sum(points.map((p) => dmath.pow(p.x - xMean, 2)));
  const sxy = sum(points.map((p) => (p.x - xMean) * (p.y - yMean)));
  const b = sxx > 1e-12 ? sxy / sxx : 0;
  const a = yMean - b * xMean;
  const residuals = points.map((p) => p.y - a - b * p.x);
  const ssr = sum(residuals.map((e) => e * e));
  const sst = sum(points.map((p) => dmath.pow(p.y - yMean, 2)));
  const se = Math.sqrt(ssr / (n - 2) / sxx);
  const seWhite = Math.sqrt(sum(points.map((p, i) => dmath.pow((p.x - xMean) * residuals[i], 2)))) / sxx;
  return { a, b, n, xMean, yMean, sxx, sxy, ssr, sst, r2: sst > 0 ? 1 - ssr / sst : 0, se, seWhite };
}

/** Empirical risk with squared loss: (1/n) Σ (yᵢ − α − βxᵢ)². */
export const lineLoss = (points: Point[], l: Line): number => sum(points.map((p) => dmath.pow(p.y - lineAt(l, p.x), 2))) / points.length;

export function gradientStep(points: Point[], l: Line, rate: number): Line {
  let ga = 0;
  let gb = 0;
  for (const p of points) {
    const e = p.y - lineAt(l, p.x);
    ga -= (2 * e) / points.length;
    gb -= (2 * e * p.x) / points.length;
  }
  return { a: l.a - rate * ga, b: l.b - rate * gb };
}

export function descentPath(points: Point[], start: Line, rate: number, steps: number): Line[] {
  const path = [start];
  for (let i = 0; i < steps; i++) path.push(gradientStep(points, path[i], rate));
  return path;
}

/** The lines whose loss exceeds the minimum by `level`: an ellipse in the (α, β) plane. */
export function lossEllipse(points: Point[], level: number, steps: number): Line[] {
  const best = fitLine(points);
  const spread = Math.sqrt(Math.max(best.sxx / best.n, 1e-9));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (i / steps) * 2 * Math.PI;
    const db = (Math.sqrt(level) * dmath.sin(angle)) / spread;
    return { a: best.a + Math.sqrt(level) * dmath.cos(angle) - best.xMean * db, b: best.b + db };
  });
}

const spread = (rng: () => number, n: number) => Array.from({ length: n }, (_, i) => -0.98 + (1.96 * (i + rng())) / n);

/** The textbook case: a straight relation with constant noise. */
export function lineSample(seed: number, n: number): Point[] {
  const rng = createRng(seed);
  return spread(rng, n).map((x) => ({ x, y: 0.15 + 0.9 * x + 0.35 * gaussian(rng) }));
}

/** A strong but curved relation: linearity (A1) fails. */
export function bellSample(seed: number, n: number): Point[] {
  const rng = createRng(seed);
  return spread(rng, n).map((x) => ({ x, y: 2.6 * x * x - 1.1 + 0.15 * gaussian(rng) }));
}

export const FUNNEL_SLOPE = 0.9;

/** Noise that grows away from the centre: homoskedasticity (A5) fails. */
export function funnelSample(seed: number, n: number): Point[] {
  const rng = createRng(seed);
  return spread(rng, n).map((x) => ({ x, y: FUNNEL_SLOPE * x + (0.03 + 0.9 * x * x) * gaussian(rng) }));
}

const series = (rng: () => number, n: number, walk: boolean) => {
  let level = 0;
  return Array.from({ length: n }, () => {
    level = (walk ? level : 0) + gaussian(rng);
    return level;
  });
};

/** Stretches a series over [−reach, reach]; slopes change, t-statistics and R² do not. */
const fill = (values: number[], reach: number) => {
  const low = Math.min(...values);
  const high = Math.max(...values);
  return values.map((v) => (((v - low) / (high - low)) * 2 - 1) * reach);
};

/** Two independent random walks, observed at the same dates. */
export function walkSample(seed: number, n: number): Point[] {
  const rng = createRng(seed);
  const x = fill(series(rng, n, true), 0.96);
  const y = fill(series(rng, n, true), 1.7);
  return x.map((v, i) => ({ x: v, y: y[i] }));
}

/** Share of simulations where two independent series look related (|t| > 1.96). */
export function rejectionRate(walk: boolean, trials: number, n: number): number {
  const rng = createRng(walk ? 11 : 12);
  let rejected = 0;
  for (let t = 0; t < trials; t++) {
    const x = series(rng, n, walk);
    const y = series(rng, n, walk);
    const fit = fitLine(x.map((v, i) => ({ x: v, y: y[i] })));
    if (Math.abs(fit.b / fit.se) > 1.96) rejected++;
  }
  return rejected / trials;
}

/** How often the 95 % interval misses the true slope, under growing noise. */
export function missRates(trials: number, n: number): { classic: number; white: number } {
  let classic = 0;
  let white = 0;
  for (let t = 0; t < trials; t++) {
    const fit = fitLine(funnelSample(5000 + t, n));
    if (Math.abs(fit.b - FUNNEL_SLOPE) > 1.96 * fit.se) classic++;
    if (Math.abs(fit.b - FUNNEL_SLOPE) > 1.96 * fit.seWhite) white++;
  }
  return { classic: classic / trials, white: white / trials };
}

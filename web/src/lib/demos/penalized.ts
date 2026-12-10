import { createRng, gaussian } from "../rng";
import { dmath } from "../dmath";

// Penalized least squares on standardized features, with the objectives as
// written in the course (Session 3):
//   Ridge        ‖y − Zw‖² + λ‖w‖²
//   Elastic net  (1/2n)‖y − Zw‖² + λ (α‖w‖₁ + (1−α)/2 ‖w‖²), LASSO being α = 1.

export type Point = { x: number; y: number };
export type Design = { n: number; powers: number[]; mu: number[]; sd: number[]; yMean: number; A: number[][]; b: number[] };

export const POWERS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
export const truth = (x: number): number => dmath.sin(2.6 * x) + 0.25 * x;

export function makeCurveData(seed: number): { train: Point[]; test: Point[] } {
  const rng = createRng(seed);
  const noisy = (x: number): Point => ({ x, y: truth(x) + 0.27 * gaussian(rng) });
  return {
    train: Array.from({ length: 14 }, (_, i) => noisy(-1 + (2 * (i + 0.15 + 0.7 * rng())) / 14)),
    test: Array.from({ length: 70 }, () => noisy(-0.97 + 1.94 * rng())),
  };
}

export function design(points: Point[], powers: number[]): Design {
  const n = points.length;
  const raw = points.map((p) => powers.map((k) => dmath.pow(p.x, k)));
  const mu = powers.map((_, j) => raw.reduce((s, r) => s + r[j], 0) / n);
  const sd = powers.map((_, j) => Math.sqrt(raw.reduce((s, r) => s + dmath.pow(r[j] - mu[j], 2), 0) / n) || 1);
  const Z = raw.map((r) => r.map((v, j) => (v - mu[j]) / sd[j]));
  const yMean = points.reduce((s, p) => s + p.y, 0) / n;
  const A = powers.map((_, i) => powers.map((_, j) => Z.reduce((s, r) => s + r[i] * r[j], 0) / n));
  const b = powers.map((_, i) => Z.reduce((s, r, k) => s + r[i] * (points[k].y - yMean), 0) / n);
  return { n, powers, mu, sd, yMean, A, b };
}

export function solveLinear(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let pivot = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[pivot][c])) pivot = r;
    [M[c], M[pivot]] = [M[pivot], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}

export const softThreshold = (v: number, t: number): number => Math.sign(v) * Math.max(Math.abs(v) - t, 0);

/** Solves (ZᵀZ/n + shift·I) w = Zᵀy/n. The tiny floor keeps λ = 0 solvable. */
const solveShifted = (d: Design, shift: number): number[] =>
  solveLinear(d.A.map((row, i) => row.map((v, j) => v + (i === j ? Math.max(shift, 1e-10) : 0))), d.b);

/** Ridge, closed form: w = (ZᵀZ + λI)⁻¹ Zᵀy. λ = 0 is ordinary least squares. */
export const fitRidge = (d: Design, lambda: number): number[] => solveShifted(d, lambda / d.n);

/** Elastic net by coordinate descent; α = 1 is the LASSO. */
export function fitElasticNet(d: Design, lambda: number, alpha: number, start?: number[]): number[] {
  // Without an L1 part (or without any penalty) the problem is linear.
  if (alpha === 0 || lambda === 0) return solveShifted(d, lambda);
  const w = start ? [...start] : d.b.map(() => 0);
  for (let sweep = 0; sweep < 20000; sweep++) {
    let moved = 0;
    for (let j = 0; j < w.length; j++) {
      let partial = d.b[j];
      for (let k = 0; k < w.length; k++) if (k !== j) partial -= d.A[j][k] * w[k];
      const next = softThreshold(partial, lambda * alpha) / (d.A[j][j] + lambda * (1 - alpha));
      moved = Math.max(moved, Math.abs(next - w[j]));
      w[j] = next;
    }
    if (moved < 1e-7) break;
  }
  return w;
}

export type Method = { kind: "ridge" } | { kind: "elastic"; alpha: number };

export const fit = (d: Design, lambda: number, method: Method, start?: number[]): number[] =>
  method.kind === "ridge" ? fitRidge(d, lambda) : fitElasticNet(d, lambda, method.alpha, start);

/** Fits from the strongest penalty down, so each solve starts next to its answer. */
export function regularizationPath(d: Design, method: Method, lambdas: number[]): number[][] {
  const weights: number[][] = Array(lambdas.length);
  let previous: number[] | undefined;
  for (let i = lambdas.length - 1; i >= 0; i--) {
    previous = fit(d, lambdas[i], method, previous);
    weights[i] = previous;
  }
  return weights;
}

export const predict = (d: Design, w: number[], x: number): number =>
  d.powers.reduce((s, k, j) => s + (w[j] * (dmath.pow(x, k) - d.mu[j])) / d.sd[j], d.yMean);

export const meanSquaredError = (d: Design, w: number[], points: Point[]): number =>
  points.reduce((s, p) => s + dmath.pow(p.y - predict(d, w, p.x), 2), 0) / points.length;

/** The elastic-net penalty α‖w‖₁ + (1−α)/2 ‖w‖²; its level sets for α = 0 are the Ridge circles. */
export const penaltyValue = (w: number[], alpha: number): number =>
  w.reduce((s, v) => s + alpha * Math.abs(v) + ((1 - alpha) / 2) * v * v, 0);

/** Boundary of the 2-D constraint region {w : penalty(w) = level}. */
export function ballBoundary(level: number, alpha: number, steps: number): [number, number][] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (i / steps) * 2 * Math.PI;
    const c = dmath.cos(angle);
    const s = dmath.sin(angle);
    const linear = alpha * (Math.abs(c) + Math.abs(s));
    const quadratic = (1 - alpha) / 2;
    const radius = quadratic === 0 ? level / linear : (-linear + Math.sqrt(dmath.pow(linear, 2) + 4 * quadratic * level)) / (2 * quadratic);
    return [radius * c, radius * s];
  });
}

import { createRng, gaussian } from "../rng";
import { truth, type Point } from "./penalized";
import { dmath } from "../dmath";

// Train / test, bias–variance (Session 1) and cross-validation (Session 3),
// all on polynomial regression fitted by least squares.

export type Model = (x: number) => number;

/** n points with x spread over [-1, 1] (one per slice) and noisy y. */
export function makeSample(seed: number, n: number, noise: number): Point[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, (_, i) => {
    const x = -1 + (2 * (i + 0.15 + 0.7 * rng())) / n;
    return { x, y: truth(x) + noise * gaussian(rng) };
  });
}

/** Chebyshev polynomials T0..Td: the same fits as plain powers, far better conditioned. */
function basis(x: number, degree: number): number[] {
  const row = [1, x];
  for (let k = 2; k <= degree; k++) row.push(2 * x * row[k - 1] - row[k - 2]);
  return row.slice(0, degree + 1);
}

/**
 * The coefficients w that make Σ (y − row · w)² smallest, found by modified Gram–Schmidt (QR). A column already
 * explained by the earlier ones (too few points) is dropped: its coefficient is 0.
 */
export function leastSquares(rows: number[][], y: number[]): number[] {
  const width = rows[0].length;
  const columns = Array.from({ length: width }, (_, j) => rows.map((r) => r[j]));
  const R = columns.map(() => Array<number>(width).fill(0));
  const residual = [...y];
  const projection = Array<number>(width).fill(0);
  const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0);

  for (let j = 0; j < width; j++) {
    const norm = Math.sqrt(dot(columns[j], columns[j]));
    if (norm < 1e-9) continue;
    R[j][j] = norm;
    const q = columns[j].map((v) => v / norm);
    for (let k = j + 1; k < width; k++) {
      R[j][k] = dot(q, columns[k]);
      columns[k] = columns[k].map((v, i) => v - R[j][k] * q[i]);
    }
    projection[j] = dot(q, residual);
    q.forEach((v, i) => (residual[i] -= projection[j] * v));
  }

  const w = Array<number>(width).fill(0);
  for (let j = width - 1; j >= 0; j--) {
    if (R[j][j] === 0) continue;
    let s = projection[j];
    for (let k = j + 1; k < width; k++) s -= R[j][k] * w[k];
    w[j] = s / R[j][j];
  }
  return w;
}

/** Least-squares polynomial. */
export function fitPolynomial(points: Point[], degree: number): Model {
  const w = leastSquares(points.map((p) => basis(p.x, degree)), points.map((p) => p.y));
  return (x) => basis(x, degree).reduce((s, v, j) => s + v * w[j], 0);
}

const average = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;

export const losses = (f: Model, points: Point[]): number[] => points.map((p) => dmath.pow(p.y - f(p.x), 2));
export const meanLoss = (f: Model, points: Point[]): number => average(losses(f, points));

export function standardError(values: number[]): number {
  if (values.length < 2) return Number.NaN;
  const mean = average(values);
  return Math.sqrt(values.reduce((s, v) => s + dmath.pow(v - mean, 2), 0) / (values.length - 1) / values.length);
}

/* --- Train / test --- */

function shuffled(n: number, seed: number): number[] {
  const rng = createRng(seed);
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** `true` marks a held-out test point. */
export function randomSplit(n: number, testCount: number, seed: number): boolean[] {
  const held = new Set(shuffled(n, seed).slice(0, testCount));
  return Array.from({ length: n }, (_, i) => held.has(i));
}

const byTime = (points: Point[]) => points.map((_, i) => i).sort((a, b) => points[a].x - points[b].x);

export function chronologicalSplit(points: Point[], testCount: number): boolean[] {
  const held = new Set(byTime(points).slice(points.length - testCount));
  return points.map((_, i) => held.has(i));
}

/* --- Bias and variance --- */

export type Fit = { sample: Point[]; f: Model };

/** The same experiment repeated: a fresh training sample, a fresh fit. */
export const repeatedFits = (count: number, n: number, noise: number, degree: number): Fit[] =>
  Array.from({ length: count }, (_, i) => {
    const sample = makeSample(1000 + i, n, noise);
    return { sample, f: fitPolynomial(sample, degree) };
  });

export function decomposeAt(fits: Fit[], x: number, noise: number) {
  const predictions = fits.map((r) => r.f(x));
  const mean = average(predictions);
  const bias2 = dmath.pow(mean - truth(x), 2);
  const variance = average(predictions.map((p) => dmath.pow(p - mean, 2)));
  return { predictions, mean, bias2, variance, noise2: dmath.pow(noise, 2), total: dmath.pow(noise, 2) + bias2 + variance };
}

// Averaged away from the edges, where every fit would be extrapolating.
export const GRID = Array.from({ length: 37 }, (_, i) => -0.9 + (1.8 * i) / 36);

export function errorByDegree(degrees: number[], count: number, n: number, noise: number) {
  return degrees.map((degree) => {
    const fits = repeatedFits(count, n, noise, degree);
    const parts = GRID.map((x) => decomposeAt(fits, x, noise));
    const bias2 = average(parts.map((p) => p.bias2));
    const variance = average(parts.map((p) => p.variance));
    const training = average(fits.map((r) => meanLoss(r.f, r.sample)));
    return { degree, bias2, variance, noise2: dmath.pow(noise, 2), total: dmath.pow(noise, 2) + bias2 + variance, training };
  });
}

/* --- Cross-validation --- */

export type FoldMode = "shuffled" | "blocked";

/** Fold index (0 to k−1) of every point; blocked folds follow time order. */
export function assignFolds(points: Point[], k: number, mode: FoldMode, seed: number): number[] {
  const order = mode === "blocked" ? byTime(points) : shuffled(points.length, seed);
  const folds = Array<number>(points.length);
  order.forEach((index, rank) => (folds[index] = Math.floor((rank * k) / points.length)));
  return folds;
}

export type FoldResult = { fold: number; train: number[]; valid: number[]; model: Model | null; error: number | null };

/**
 * K-fold cross-validation. With `expanding`, fold j is predicted from the
 * folds before it only, so the first fold is never a validation fold.
 */
export function crossValidate(points: Point[], folds: number[], k: number, degree: number, expanding: boolean) {
  const results: FoldResult[] = [];
  for (let fold = expanding ? 1 : 0; fold < k; fold++) {
    const train = folds.flatMap((f, i) => ((expanding ? f < fold : f !== fold) ? [i] : []));
    const valid = folds.flatMap((f, i) => (f === fold ? [i] : []));
    const enough = train.length >= degree + 2;
    const model = enough ? fitPolynomial(train.map((i) => points[i]), degree) : null;
    results.push({ fold, train, valid, model, error: model ? meanLoss(model, valid.map((i) => points[i])) : null });
  }
  const errors = results.flatMap((r) => (r.error === null ? [] : [r.error]));
  return { folds: results, errors, mean: errors.length ? average(errors) : Number.NaN, se: standardError(errors) };
}

/** Best degree by mean error, and the simplest one within one standard error of it. */
export function oneStandardError(curve: { degree: number; mean: number; se: number }[]) {
  const usable = curve.filter((c) => Number.isFinite(c.mean));
  const best = usable.reduce((a, b) => (b.mean < a.mean ? b : a));
  const limit = best.mean + (Number.isFinite(best.se) ? best.se : 0);
  return { best: best.degree, simplest: usable.find((c) => c.mean <= limit)!.degree };
}

// Linear (OLS) and logistic regression demos for the Session 2 fiche. Every
// number here is computed live in TypeScript from `X`/`y` arrays — never a
// precomputed or hardcoded illustration (project rule: never fake a
// computation).
//
// Shared convention: `X: number[][]` is a matrix of row samples whose first
// column is always the intercept (a constant 1) — `trueCoefs[0]` / `coefs[0]`
// is always the intercept term.

import { createRng, gaussian } from "../rng";
import { dmath } from "../dmath";

export type RegressionDataset = { X: number[][]; y: number[] };

/**
 * Generate a synthetic OLS dataset: `n` rows, feature columns (all but the
 * intercept) drawn uniformly in `[-3, 3]`, `y = X · trueCoefs + noise` with
 * `noise ~ N(0, noiseStd^2)`. Deterministic for a given `seed`.
 */
export function generateLinearDataset(
  seed: number,
  n: number,
  trueCoefs: number[],
  noiseStd: number,
): RegressionDataset {
  const rng = createRng(seed);
  const nFeatures = trueCoefs.length - 1;

  const X: number[][] = Array.from({ length: n }, () => {
    const row = [1];
    for (let j = 0; j < nFeatures; j++) {
      row.push(-3 + rng() * 6);
    }
    return row;
  });

  const y = X.map((row) => predictLinear(trueCoefs, row) + gaussian(rng) * noiseStd);

  return { X, y };
}

/** Predict `coefs · x` (a dot product; `x[0]` is the intercept column, always 1). */
export function predictLinear(coefs: number[], x: number[]): number {
  let result = 0;
  for (let j = 0; j < coefs.length; j++) result += coefs[j] * x[j];
  return result;
}

/**
 * Fit OLS coefficients by the normal equations `(XᵗX) β = Xᵗy`, solved by
 * Gaussian elimination with partial pivoting (no linear-algebra library is
 * available in this project — same approach as `pipeline.ts`'s
 * `fitPolynomial`/`solveLinearSystem`, duplicated here rather than shared:
 * the two solves operate on differently-shaped inputs — a Vandermonde
 * design vs. an arbitrary feature matrix — and sharing would mean adding an
 * abstraction for a handful of lines, which isn't worth it (YAGNI)).
 */
export function fitOls(X: number[][], y: number[]): number[] {
  const n = X.length;
  const p = X[0].length;

  // Normal equations: A = XᵗX (p x p), b = Xᵗy (p).
  const a: number[][] = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  const b: number[] = new Array<number>(p).fill(0);
  for (let j = 0; j < p; j++) {
    for (let k = 0; k < p; k++) {
      let sum = 0;
      for (let i = 0; i < n; i++) sum += X[i][j] * X[i][k];
      a[j][k] = sum;
    }
    let sumB = 0;
    for (let i = 0; i < n; i++) sumB += X[i][j] * y[i];
    b[j] = sumB;
  }

  return solveLinearSystem(a, b);
}

/** Solve a dense square linear system `A x = b` by Gaussian elimination with partial pivoting. */
function solveLinearSystem(a: number[][], b: number[]): number[] {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let pivotValue = Math.abs(m[col][col]);
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(m[r][col]) > pivotValue) {
        pivotRow = r;
        pivotValue = Math.abs(m[r][col]);
      }
    }
    if (pivotRow !== col) {
      [m[col], m[pivotRow]] = [m[pivotRow], m[col]];
    }

    const pivot = m[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = m[r][col] / pivot;
      for (let c = col; c <= n; c++) {
        m[r][c] -= factor * m[col][c];
      }
    }
  }

  const result = new Array<number>(n).fill(0);
  for (let row = n - 1; row >= 0; row--) {
    let sum = m[row][n];
    for (let c = row + 1; c < n; c++) sum -= m[row][c] * result[c];
    result[row] = sum / m[row][row];
  }
  return result;
}

/** The logistic (sigmoid) function, numerically safe at large |z|. */
export function sigmoid(z: number): number {
  if (z >= 0) {
    const e = dmath.exp(-z);
    return 1 / (1 + e);
  }
  // Avoid overflow in exp(-z) for very negative z: rewrite as e^z / (1 + e^z).
  const e = dmath.exp(z);
  return e / (1 + e);
}

/**
 * Generate a synthetic binary-classification dataset with classes that are
 * well separated by construction: half the rows have their feature columns
 * drawn around -5, the other half around +5 (standard deviation 0.5), so
 * `sigmoid(X · trueCoefs)` is pushed firmly toward 0 or 1 for the caller's
 * chosen intercept/slope — `y[i] = 1` if that probability is `> 0.5`, else
 * `0`. Deterministic for a given `seed`.
 */
export function generateLogisticDataset(
  seed: number,
  n: number,
  trueCoefs: number[],
): RegressionDataset {
  const rng = createRng(seed);
  const nFeatures = trueCoefs.length - 1;

  const X: number[][] = Array.from({ length: n }, (_, i) => {
    const center = i < n / 2 ? -5 : 5;
    const row = [1];
    for (let j = 0; j < nFeatures; j++) {
      row.push(center + gaussian(rng) * 0.5);
    }
    return row;
  });

  const y = X.map((row) => (sigmoid(predictLinear(trueCoefs, row)) > 0.5 ? 1 : 0));

  return { X, y };
}

/**
 * Fit logistic-regression coefficients by batch gradient descent on the
 * binary cross-entropy loss `-Σ[y·log(p) + (1-y)·log(1-p)]`, whose gradient
 * is `Xᵗ(p - y)/n`.
 */
export function fitLogistic(
  X: number[][],
  y: number[],
  learningRate: number,
  iterations: number,
): number[] {
  const n = X.length;
  const p = X[0].length;
  let coefs = new Array<number>(p).fill(0);

  for (let iter = 0; iter < iterations; iter++) {
    const gradient = new Array<number>(p).fill(0);
    for (let i = 0; i < n; i++) {
      const diff = predictProba(coefs, X[i]) - y[i];
      for (let j = 0; j < p; j++) gradient[j] += X[i][j] * diff;
    }
    coefs = coefs.map((c, j) => c - learningRate * (gradient[j] / n));
  }

  return coefs;
}

/** Predicted probability `P(y = 1 | x) = sigmoid(coefs · x)`. */
export function predictProba(coefs: number[], x: number[]): number {
  return sigmoid(predictLinear(coefs, x));
}

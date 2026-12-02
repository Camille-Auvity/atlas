// Polynomial least-squares demo for the Pipeline ML fiche (overfitting /
// bias-variance). Every number here is computed live in TypeScript from
// `x`/`y` arrays — never a precomputed or hardcoded illustration (project
// rule: never fake a computation).

import { createRng, gaussian } from "../rng";

export type PipelineDataset = {
  xTrain: number[];
  yTrain: number[];
  xTest: number[];
  yTest: number[];
};

const N_TRAIN = 12;
const N_TEST = 15;

/**
 * Generate a small synthetic dataset for the overfitting demo: `xTrain` is
 * deliberately tiny (12 points) — a degree-9 polynomial fit then has almost
 * no residual degrees of freedom (10 coefficients for 12 points), which is
 * exactly what makes the overfitting dramatic and reliable.
 *
 * `yTrain`/`yTest` both follow `y = 2*x + 1 + noise`, `noise ~ N(0, noiseStd^2)`,
 * drawn from a single seeded generator (so `xTest`'s noise is an independent
 * draw from `xTrain`'s, not a re-used one, while the whole dataset stays
 * deterministic for a given `(seed, noiseStd)`).
 *
 * `xTest` reuses `xTrain`'s mesh width, started half a mesh to the right of
 * `xTrain`'s first point (`-1 + mesh/2` instead of `-1`) — so test points
 * fall *between* training points, never on top of one. Since it has more
 * points (15) than `xTrain` (12) at the same step, the grid runs a bit past
 * `+1` at the far end; that is deliberate, not an oversight: it is exactly
 * where an unregularized high-degree fit (no data constraining it beyond
 * the training span) diverges fastest, so it is what makes the degree-9 vs
 * degree-1 out-of-sample gap large and reliable rather than a narrow, noise
 * -sensitive margin confined to the training interval.
 */
export function generatePipelineDataset(seed: number, noiseStd: number): PipelineDataset {
  const rng = createRng(seed);

  const trainStep = 2 / (N_TRAIN - 1);
  const xTrain = Array.from({ length: N_TRAIN }, (_, i) => -1 + i * trainStep);
  const yTrain = xTrain.map((x) => 2 * x + 1 + gaussian(rng) * noiseStd);

  const halfMesh = trainStep / 2;
  const xTest = Array.from({ length: N_TEST }, (_, i) => -1 + halfMesh + i * trainStep);
  const yTest = xTest.map((x) => 2 * x + 1 + gaussian(rng) * noiseStd);

  return { xTrain, yTrain, xTest, yTest };
}

/** Evaluate a polynomial at `x` from ascending-power coefficients (`coefs[0]` is the constant term). */
export function evalPolynomial(coefs: number[], x: number): number {
  let result = 0;
  let power = 1;
  for (const c of coefs) {
    result += c * power;
    power *= x;
  }
  return result;
}

export function meanSquaredError(yTrue: number[], yPred: number[]): number {
  const n = yTrue.length;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const diff = yTrue[i] - yPred[i];
    sum += diff * diff;
  }
  return sum / n;
}

/**
 * Fit a degree-`degree` polynomial to `(x, y)` by ordinary least squares:
 * build the Vandermonde matrix `V[i][j] = x[i]^j`, then solve the normal
 * equations `(VᵀV) c = Vᵀy` by Gaussian elimination with partial pivoting
 * (no linear-algebra library is available in this project).
 *
 * Returns coefficients in ascending-power order (`coefs[0]` = constant).
 */
export function fitPolynomial(x: number[], y: number[], degree: number): number[] {
  const n = x.length;
  const p = degree + 1;

  // Vandermonde matrix: V[i][j] = x[i]^j.
  const vandermonde: number[][] = Array.from({ length: n }, (_, i) => {
    const row = new Array<number>(p);
    let power = 1;
    for (let j = 0; j < p; j++) {
      row[j] = power;
      power *= x[i];
    }
    return row;
  });

  // Normal equations: A = VᵀV (p x p), b = Vᵀy (p).
  const a: number[][] = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  const b: number[] = new Array<number>(p).fill(0);
  for (let j = 0; j < p; j++) {
    for (let k = 0; k < p; k++) {
      let sum = 0;
      for (let i = 0; i < n; i++) sum += vandermonde[i][j] * vandermonde[i][k];
      a[j][k] = sum;
    }
    let sumB = 0;
    for (let i = 0; i < n; i++) sumB += vandermonde[i][j] * y[i];
    b[j] = sumB;
  }

  return solveLinearSystem(a, b);
}

/** Solve a dense square linear system `A x = b` by Gaussian elimination with partial pivoting. */
function solveLinearSystem(a: number[][], b: number[]): number[] {
  const n = b.length;
  // Work on copies augmented with b, so the caller's arrays are untouched.
  const m = a.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    // Partial pivoting: swap in the row with the largest magnitude in this
    // column, to keep the elimination numerically stable (degree-9 fits on
    // a tight [-1, 1] grid produce a badly conditioned Vandermonde/normal
    // matrix, where naive elimination without pivoting can blow up).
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

  // Back-substitution.
  const result = new Array<number>(n).fill(0);
  for (let row = n - 1; row >= 0; row--) {
    let sum = m[row][n];
    for (let c = row + 1; c < n; c++) sum -= m[row][c] * result[c];
    result[row] = sum / m[row][row];
  }
  return result;
}

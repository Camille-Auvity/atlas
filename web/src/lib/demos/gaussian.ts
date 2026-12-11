import { dmath } from "../dmath";
import { createRng, gaussian } from "../rng";
import { kernelValue } from "./kernels";

// The Gaussian process: instead of one curve with a few parameters, a whole
// distribution over curves, whose "shape" is a kernel. Seen through the points
// observed, it gives for every x a mean and a spread: the fit and how sure
// it is. Everything is a few lines of linear algebra on the matrix of the
// kernel between the points (the Gram matrix of the previous fiche).

export type Hyper = {
  /** How far apart two inputs can be while their outputs still go together. */
  length: number;
  /** How far the curve strays from its mean, before any point is seen. */
  amplitude: number;
  /** The spread of the noise on each observed output. */
  noise: number;
};

/** The covariance of the curve at two inputs: a Gaussian bell of the distance, scaled by the amplitude. */
export const covariance = (h: Hyper, a: number, b: number): number =>
  h.amplitude * h.amplitude * kernelValue({ kind: "rbf", gamma: 1 / (2 * h.length * h.length) }, [a], [b]);

/** The lower triangle L with L Lᵀ = A, for a symmetric positive matrix; a pivot that would be negative is set to a tiny one. */
export function cholesky(A: number[][]): number[][] {
  const n = A.length;
  const L = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = A[i][j];
      for (let k = 0; k < j; k++) sum -= L[i][k] * L[j][k];
      L[i][j] = i === j ? Math.sqrt(Math.max(sum, 1e-12)) : sum / L[j][j];
    }
  }
  return L;
}

/** x with L x = b. */
export function forward(L: number[][], b: number[]): number[] {
  const x = new Array<number>(b.length).fill(0);
  for (let i = 0; i < b.length; i++) {
    let sum = b[i];
    for (let k = 0; k < i; k++) sum -= L[i][k] * x[k];
    x[i] = sum / L[i][i];
  }
  return x;
}

/** x with Lᵀ x = b. */
export function backward(L: number[][], b: number[]): number[] {
  const x = new Array<number>(b.length).fill(0);
  for (let i = b.length - 1; i >= 0; i--) {
    let sum = b[i];
    for (let k = i + 1; k < b.length; k++) sum -= L[k][i] * x[k];
    x[i] = sum / L[i][i];
  }
  return x;
}

export type Gp = {
  h: Hyper;
  x: number[];
  y: number[];
  /** The Cholesky factor of K + σ²I. */
  L: number[][];
  /** (K + σ²I)⁻¹ y: the weights of the kernel centred on each observed point. */
  alpha: number[];
  /** log p(y | x, h): how likely the points are, under these settings. */
  logEvidence: number;
};

/** The process conditioned on observed points; with no point it is the prior. */
export function fitGp(x: number[], y: number[], h: Hyper): Gp {
  const n = x.length;
  const K = x.map((a, i) => x.map((b, j) => covariance(h, a, b) + (i === j ? h.noise * h.noise : 0)));
  const L = cholesky(K);
  const alpha = n ? backward(L, forward(L, y)) : [];
  let fit = 0;
  let det = 0;
  for (let i = 0; i < n; i++) {
    fit += y[i] * alpha[i];
    det += dmath.log(L[i][i]);
  }
  return { h, x, y, L, alpha, logEvidence: -0.5 * fit - det - 0.5 * n * dmath.log(2 * Math.PI) + 0 };
}

/** The mean and the variance of the curve at each input, and the one of a new noisy output there. */
export function predictGp(gp: Gp, at: number[]): { mean: number[]; variance: number[]; spread: number[] } {
  const prior = gp.h.amplitude * gp.h.amplitude;
  const mean: number[] = [];
  const variance: number[] = [];
  for (const a of at) {
    const k = gp.x.map((b) => covariance(gp.h, a, b));
    mean.push(k.reduce((t, v, i) => t + v * gp.alpha[i], 0));
    const v = gp.x.length ? forward(gp.L, k) : [];
    variance.push(Math.max(0, prior - v.reduce((t, c) => t + c * c, 0)));
  }
  return { mean, variance, spread: variance.map((v) => Math.sqrt(v + gp.h.noise * gp.h.noise)) };
}

/** Curves drawn from the process (conditioned on the observed points) at the inputs `at`. */
export function sampleCurves(gp: Gp, at: number[], count: number, seed: number): number[][] {
  const { mean } = predictGp(gp, at);
  const cov = at.map((a) => at.map((b) => covariance(gp.h, a, b)));
  if (gp.x.length) {
    const V = at.map((a) => forward(gp.L, gp.x.map((b) => covariance(gp.h, a, b))));
    for (let i = 0; i < at.length; i++) {
      for (let j = 0; j < at.length; j++) cov[i][j] -= V[i].reduce((t, c, k) => t + c * V[j][k], 0);
    }
  }
  for (let i = 0; i < at.length; i++) cov[i][i] += 1e-6 * gp.h.amplitude * gp.h.amplitude;
  const L = cholesky(cov);
  const rng = createRng(seed);
  return Array.from({ length: count }, () => {
    const z = at.map(() => gaussian(rng));
    return at.map((_, i) => mean[i] + L[i].reduce((t, c, k) => t + c * z[k], 0));
  });
}

/** The inputs the charts draw on. */
export const X_MIN = 0;
export const X_MAX = 6;
export const GRID: number[] = Array.from({ length: 81 }, (_, i) => X_MIN + (i * (X_MAX - X_MIN)) / 80);

/** How many times a curve turns round (a local top or bottom) at the inputs it is given. */
export function turns(curve: number[]): number {
  let count = 0;
  for (let i = 1; i + 1 < curve.length; i++) {
    if ((curve[i] - curve[i - 1]) * (curve[i + 1] - curve[i]) < 0) count++;
  }
  return count;
}

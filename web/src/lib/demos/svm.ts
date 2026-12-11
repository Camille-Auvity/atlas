import { createRng, gaussian } from "../rng";
import type { Row } from "./cart";
import { dmath } from "../dmath";

// The support vector machine (cited in Session 1, with no session of its own):
// of all the boundaries between two classes, keep the one with the widest empty
// strip around it, and pay C for every point that intrudes. The dual problem is
// solved here, in the browser, by sequential minimal optimisation: two weights
// at a time, always the pair that violates the optimality conditions the most.
// A kernel replaces the dot product, which bends the boundary without ever
// writing the extra columns.

export type Kernel = { kind: "linear" } | { kind: "poly"; /** The degree of (1 + a·b)^d; 2 when left out. */ degree?: number } | { kind: "rbf"; gamma: number };

export function kernelValue(kernel: Kernel, a: number[], b: number[]): number {
  let total = 0;
  if (kernel.kind === "rbf") {
    for (let j = 0; j < a.length; j++) total += dmath.pow(a[j] - b[j], 2);
    return dmath.exp(-kernel.gamma * total);
  }
  for (let j = 0; j < a.length; j++) total += a[j] * b[j];
  return kernel.kind === "linear" ? total : dmath.pow(1 + total, kernel.degree ?? 2);
}

export type Support = { index: number; x: number[]; sign: 1 | -1; alpha: number };
export type Svm = {
  kernel: Kernel;
  /** The rows the boundary is made of; every other row could be removed without moving it. */
  support: Support[];
  b: number;
  /** The weights of the columns, which only a straight boundary has. */
  w: number[] | null;
};

const TOLERANCE = 1e-3;
const STEPS = 100_000;
const FLOOR = 1e-12;

/** The soft margin: `C` is the price of an intrusion; for the rows of class 1 it is multiplied by `weight`. */
export function fitSvm(rows: Row[], kernel: Kernel, C: number, weight = 1): Svm {
  const n = rows.length;
  const sign = rows.map((r) => (r.y === 1 ? 1 : -1));
  const cap = rows.map((r) => (r.y === 1 ? C * weight : C));
  const K = rows.map((r) => Float64Array.from(rows, (o) => kernelValue(kernel, r.x, o.x)));
  const alpha = new Float64Array(n);
  const slope = new Float64Array(n).fill(-1); // the gradient of the dual
  const canRise = (t: number) => (sign[t] === 1 ? alpha[t] < cap[t] : alpha[t] > 0);
  const canFall = (t: number) => (sign[t] === 1 ? alpha[t] > 0 : alpha[t] < cap[t]);

  let low = 0;
  let high = 0;
  for (let step = 0; step < STEPS; step++) {
    let i = -1;
    high = -Infinity;
    for (let t = 0; t < n; t++) {
      if (canRise(t) && -sign[t] * slope[t] > high) {
        high = -sign[t] * slope[t];
        i = t;
      }
    }
    let j = -1;
    let gain = 0;
    low = Infinity;
    for (let t = 0; t < n; t++) {
      if (!canFall(t)) continue;
      const value = -sign[t] * slope[t];
      if (value < low) low = value;
      if (i < 0 || value >= high) continue;
      const curve = Math.max(FLOOR, K[i][i] + K[t][t] - 2 * K[i][t]);
      const better = dmath.pow(high - value, 2) / curve;
      if (better > gain) {
        gain = better;
        j = t;
      }
    }
    if (i < 0 || j < 0 || high - low < TOLERANCE) break;

    const roomI = sign[i] === 1 ? cap[i] - alpha[i] : alpha[i];
    const roomJ = sign[j] === 1 ? alpha[j] : cap[j] - alpha[j];
    const wanted = (high + sign[j] * slope[j]) / Math.max(FLOOR, K[i][i] + K[j][j] - 2 * K[i][j]);
    const move = Math.min(wanted, roomI, roomJ);
    // A weight that has used all its room is set on its bound exactly.
    alpha[i] = move === roomI ? (sign[i] === 1 ? cap[i] : 0) : alpha[i] + sign[i] * move;
    alpha[j] = move === roomJ ? (sign[j] === 1 ? 0 : cap[j]) : alpha[j] - sign[j] * move;
    for (let t = 0; t < n; t++) slope[t] += sign[t] * (K[t][i] - K[t][j]) * move;
  }

  let sum = 0;
  let free = 0;
  for (let t = 0; t < n; t++) {
    if (alpha[t] > 0 && alpha[t] < cap[t]) {
      sum -= sign[t] * slope[t];
      free++;
    }
  }
  const b = free ? sum / free : (high + low) / 2;
  const support: Support[] = [];
  rows.forEach((r, index) => {
    if (alpha[index] > 1e-8) support.push({ index, x: r.x, sign: sign[index] as 1 | -1, alpha: alpha[index] });
  });
  const w = kernel.kind === "linear" ? rows[0].x.map((_, j) => support.reduce((t, s) => t + s.alpha * s.sign * s.x[j], 0)) : null;
  return { kernel, support, b, w };
}

/** Positive on the side of class 1; the margin runs from −1 to 1. */
export function decision(model: Svm, x: number[]): number {
  let total = model.b;
  if (model.w) for (let j = 0; j < x.length; j++) total += model.w[j] * x[j];
  else for (const s of model.support) total += s.alpha * s.sign * kernelValue(model.kernel, s.x, x);
  return total;
}

export const svmError = (model: Svm, rows: Row[]): number =>
  rows.reduce((t, r) => t + ((decision(model, r.x) > 0 ? 1 : 0) === r.y ? 0 : 1), 0) / rows.length;

/** The width of the empty strip of a straight boundary, in the units of the columns. */
export const marginWidth = (model: Svm): number => (model.w ? 2 / dmath.hypot(...model.w) : NaN);

/**
 * Two clouds on the unit square, the classes in equal numbers, on either side of the falling diagonal.
 * With a `gap`, every point stays at least that far from the diagonal, on its own side.
 */
export function clouds(seed: number, n: number, spread: number, gap: number): Row[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, (_, i) => {
    const y = (i % 2) as 0 | 1;
    const centre = y === 1 ? 0.66 : 0.34;
    for (;;) {
      const x = [centre + spread * gaussian(rng), centre + spread * gaussian(rng)];
      const across = ((x[0] + x[1] - 1) / Math.SQRT2) * (y === 1 ? 1 : -1);
      if (x.every((v) => v >= 0 && v <= 1) && (gap === 0 || across > gap)) return { x, y };
    }
  });
}

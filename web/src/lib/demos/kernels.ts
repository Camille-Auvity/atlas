import { dmath } from "../dmath";
import { createRng, gaussian } from "../rng";
import type { Row } from "./cart";
import { decision, fitSvm, kernelValue, svmError, type Kernel, type Svm } from "./svm";

// Kernels: what a support vector machine really uses of the columns is the
// similarity of every pair of points. A kernel k(a, b) is that similarity;
// it equals a dot product in a space with more columns (for the polynomial
// kernel, finitely many; for the Gaussian one, infinitely many) that never has
// to be written down.

export { kernelValue };
export type { Kernel };

export const kernelName = (kernel: Kernel): string =>
  kernel.kind === "linear" ? "linear" : kernel.kind === "poly" ? `poly${kernel.degree ?? 2}` : `rbf${kernel.gamma}`;

/** How many columns the lifted space of a polynomial kernel (1 + a·b)^d has, for `p` original columns: every product of at most d of them. */
export function liftedColumns(degree: number, p: number): number {
  let count = 1;
  for (let i = 1; i <= degree; i++) count = (count * (p + i)) / i;
  return Math.round(count);
}

/**
 * The explicit columns of the polynomial kernel (1 + a·b)^d for two original columns: one for each product
 * x₁ⁱ x₂ʲ with i + j ≤ d, written with the square root of its multinomial coefficient so that the dot
 * product of two lifted points is exactly the kernel.
 */
export function lift(x: number[], degree: number): { name: string; value: number }[] {
  const factorial = (n: number): number => (n <= 1 ? 1 : n * factorial(n - 1));
  const out: { name: string; value: number }[] = [];
  for (let total = 0; total <= degree; total++) {
    for (let i = total; i >= 0; i--) {
      const j = total - i;
      const weight = factorial(degree) / (factorial(i) * factorial(j) * factorial(degree - total));
      const name = [i ? (i > 1 ? `x₁${superscript(i)}` : "x₁") : "", j ? (j > 1 ? `x₂${superscript(j)}` : "x₂") : ""].join("") || "1";
      out.push({ name, value: Math.sqrt(weight) * dmath.pow(x[0], i) * dmath.pow(x[1], j) });
    }
  }
  return out;
}
const superscript = (n: number) => String(n).replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)]);

/** The Gram matrix: the similarity of every pair of points. */
export const gram = (kernel: Kernel, points: number[][]): number[][] => points.map((a) => points.map((b) => kernelValue(kernel, a, b)));

// Three shapes on the unit square that no straight line separates well

export type Shape = "xor" | "moons" | "ring";
export const SHAPES: Shape[] = ["xor", "moons", "ring"];
export const KERNEL_DATA = { seed: 5, n: 120, test: 1500 };

const clamp = (v: number) => Math.min(0.99, Math.max(0.01, v));

/** `n` points of a shape, the classes in equal numbers. */
export function sampleShape(shape: Shape, seed: number, n: number): Row[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, (_, i) => {
    const y = (i % 2) as 0 | 1;
    if (shape === "xor") {
      // Two blobs on each diagonal: the classes sit on opposite corners.
      const corner = rng() < 0.5;
      const cx = (y === 1) === corner ? 0.27 : 0.73;
      const cy = corner ? 0.73 : 0.27;
      return { x: [clamp(cx + 0.08 * gaussian(rng)), clamp(cy + 0.08 * gaussian(rng))], y };
    }
    if (shape === "moons") {
      const theta = Math.PI * rng();
      const a = y === 0 ? dmath.cos(theta) : 1 - dmath.cos(theta);
      const b = y === 0 ? dmath.sin(theta) : 0.5 - dmath.sin(theta);
      return { x: [clamp(0.5 + (a - 0.5) * 0.28 + 0.07 * gaussian(rng)), clamp(0.5 + (b - 0.25) * 0.5 + 0.07 * gaussian(rng))], y };
    }
    // ring: class 1 is a disk in the middle, class 0 a ring around it.
    const angle = 2 * Math.PI * rng();
    const radius = y === 1 ? 0.17 * Math.sqrt(rng()) : 0.3 + 0.12 * rng();
    return { x: [clamp(0.5 + radius * dmath.cos(angle) + 0.015 * gaussian(rng)), clamp(0.5 + radius * dmath.sin(angle) + 0.015 * gaussian(rng))], y };
  });
}

/** The columns' mean and spread, as the training rows measure them. */
export function standardise(rows: Row[]): (x: number[]) => number[] {
  const p = rows[0].x.length;
  const mean = Array.from({ length: p }, (_, j) => rows.reduce((t, r) => t + r.x[j], 0) / rows.length);
  const spread = Array.from({ length: p }, (_, j) => Math.sqrt(rows.reduce((t, r) => t + dmath.pow(r.x[j] - mean[j], 2), 0) / rows.length) || 1);
  return (x) => x.map((v, j) => (v - mean[j]) / spread[j]);
}

export type Fit = { model: Svm; train: number; test: number; support: number };
export function fitShape(train: Row[], test: Row[], kernel: Kernel, C: number): Fit {
  const model = fitSvm(train, kernel, C);
  return { model, train: svmError(model, train), test: svmError(model, test), support: model.support.length };
}

export { decision };

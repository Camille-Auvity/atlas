import { createRng, gaussian } from "../rng";
import { dmath } from "../dmath";
import { fitPolynomial, leastSquares, type Model } from "./foundations";
import type { Point } from "./penalized";

// Curves fitted by least squares on a basis: powers of x (a polynomial), or pieces of cubics glued at knots (a spline).
// Every family is given the same budget, a number of coefficients, so that their shapes can be compared fairly.

export type Kind = "polynomial" | "cubic" | "natural";
export const KINDS: Kind[] = ["polynomial", "cubic", "natural"];

/** The points live in [−REACH, REACH]; the chart goes a little beyond, to show what a curve does where it has no data. */
export const REACH = 0.72;
export const NOISE = 0.2;
/** The true curve: two bends and a half, more than a cubic can follow. */
export const wave = (x: number): number => 0.9 * dmath.sin(5 * x);
/** The chart goes out to ±EDGE. */
export const EDGE = 1.08;

/** n points, one per slice of [−REACH, REACH], on the true curve plus noise. */
export function sample(seed: number, n: number, noise = NOISE): Point[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, (_, i) => {
    const x = -REACH + (2 * REACH * (i + 0.15 + 0.7 * rng())) / n;
    return { x, y: wave(x) + noise * gaussian(rng) };
  });
}

/** Two hundred fresh points of the same law, on an even grid, the same every time: what a curve is judged on. */
export function fresh(seed: number): Point[] {
  const rng = createRng(seed + 9000);
  return Array.from({ length: 200 }, (_, i) => {
    const x = -REACH + (2 * REACH * (i + 0.5)) / 200;
    return { x, y: wave(x) + NOISE * gaussian(rng) };
  });
}

const average = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;
export const meanError = (f: Model, points: Point[]): number => average(points.map((p) => dmath.pow(p.y - f(p.x), 2)));

const GRID = Array.from({ length: 145 }, (_, i) => -REACH + (2 * REACH * i) / 144);
/** The worst distance between a curve and the true curve, over the stretch where there are data. */
export const trueGap = (f: Model): number => Math.max(...GRID.map((x) => Math.abs(f(x) - wave(x))));

const cube = (v: number) => (v > 0 ? v * v * v : 0);

/** Where the knots sit: at the quantiles of the points, so that every piece holds about the same number of them. */
export function knotsOf(points: Point[], kind: Kind, size: number): number[] {
  const xs = points.map((p) => p.x).sort((a, b) => a - b);
  const at = (q: number) => {
    const position = q * (xs.length - 1);
    const low = Math.floor(position);
    return xs[low] + (xs[Math.min(low + 1, xs.length - 1)] - xs[low]) * (position - low);
  };
  if (kind === "natural") return Array.from({ length: size }, (_, i) => at(i / (size - 1)));
  if (kind === "cubic") return Array.from({ length: Math.max(0, size - 4) }, (_, i) => at((i + 1) / (size - 3)));
  return [];
}

/** The basis functions, evaluated at x. A natural spline is linear beyond its outer knots (Hastie, Tibshirani, Friedman, §5.2.1). */
export function basisAt(x: number, kind: Kind, size: number, knots: number[]): number[] {
  if (kind === "natural") {
    const last = knots[knots.length - 1];
    const d = (k: number) => (cube(x - knots[k]) - cube(x - last)) / (last - knots[k]);
    const before = knots.length - 2;
    return [1, x, ...Array.from({ length: knots.length - 2 }, (_, k) => d(k) - d(before))];
  }
  if (kind === "cubic") return [1, x, x * x, x * x * x].slice(0, Math.min(size, 4)).concat(knots.map((k) => cube(x - k)));
  return Array.from({ length: size }, (_, j) => dmath.pow(x, j));
}

export type Fitted = { f: Model; knots: number[]; weights: number[] };

/** The least-squares curve of a family with `size` coefficients. Cubic splines of fewer than 4 coefficients are polynomials. */
export function fitCurve(points: Point[], kind: Kind, size: number): Fitted {
  const m = Math.max(2, Math.min(size, points.length));
  if (kind === "polynomial") return { f: fitPolynomial(points, m - 1), knots: [], weights: [] };
  const knots = knotsOf(points, kind, m);
  const weights = leastSquares(points.map((p) => basisAt(p.x, kind, m, knots)), points.map((p) => p.y));
  return { f: (x) => basisAt(x, kind, m, knots).reduce((s, v, j) => s + v * weights[j], 0), knots, weights };
}

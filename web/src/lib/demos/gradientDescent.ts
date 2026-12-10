import { dmath } from "../dmath";
// Gradient descent demo for the Session 5 fiche (S05_IML.pdf, "Why we need
// an algorithm" / "One variable: the step size decides everything"). The
// loss surface is a fixed, deterministic quadratic bowl — there is no
// randomness anywhere in this module — and every number the page displays
// is recomputed live from `gradientDescentPath` (project rule: never fake a
// computation).

/** A quadratic "bowl" loss surface: `loss(a, b) = (a - a0)^2 + k * (b - b0)^2`, minimised at `(a0, b0)`. */
export type LossSurface = { a0: number; b0: number; k: number };

/** The loss at `(a, b)`: `(a - a0)^2 + k * (b - b0)^2`. */
export function lossValue(surface: LossSurface, a: number, b: number): number {
  const { a0, b0, k } = surface;
  return dmath.pow(a - a0, 2) + k * dmath.pow(b - b0, 2);
}

/** The analytic gradient of `lossValue` at `(a, b)`: `[2(a - a0), 2k(b - b0)]`. */
export function gradient(surface: LossSurface, a: number, b: number): [number, number] {
  const { a0, b0, k } = surface;
  return [2 * (a - a0), 2 * k * (b - b0)];
}

/**
 * Run `steps` iterations of gradient descent on `surface` from `start`,
 * `path[i + 1] = path[i] - learningRate * gradient(surface, ...path[i])`.
 * Returns the full path (`path[0] = start`, length `steps + 1`), so the
 * caller can plot both the trajectory and, from its last point, whether it
 * converged toward the minimum or diverged away from it.
 */
export function gradientDescentPath(
  surface: LossSurface,
  start: [number, number],
  learningRate: number,
  steps: number,
): Array<[number, number]> {
  const path: Array<[number, number]> = [start];
  let [a, b] = start;
  for (let i = 0; i < steps; i++) {
    const [ga, gb] = gradient(surface, a, b);
    a = a - learningRate * ga;
    b = b - learningRate * gb;
    path.push([a, b]);
  }
  return path;
}

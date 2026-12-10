import { createRng, gaussian } from "../rng";
import { dmath } from "../dmath";

/** Two-feature logistic regression, trained by gradient descent (home demo). */
export type Labelled = { u: number; v: number; cls: 0 | 1 };
export type Weights = [bias: number, u: number, v: number];

export const START_WEIGHTS: Weights = [0, 0.4, -0.4];
const RATE = 0.9;
const L2 = 0.002; // keeps the weights finite when the classes are separable

export function startCloud(): Labelled[] {
  const rng = createRng(11);
  const cloud = (cls: 0 | 1, mu: number, mv: number): Labelled[] =>
    Array.from({ length: 18 }, () => ({ cls, u: mu + 0.17 * gaussian(rng), v: mv + 0.2 * gaussian(rng) }));
  return [...cloud(0, -0.35, -0.3), ...cloud(1, 0.38, 0.32)];
}

export const probability = ([b, a, c]: Weights, u: number, v: number): number =>
  1 / (1 + dmath.exp(-(b + a * u + c * v)));

export function descend(weights: Weights, points: Labelled[], steps: number): Weights {
  let [b, a, c] = weights;
  for (let k = 0; k < steps; k++) {
    let gb = 0;
    let ga = L2 * a;
    let gc = L2 * c;
    for (const p of points) {
      const error = probability([b, a, c], p.u, p.v) - p.cls;
      gb += error / points.length;
      ga += (error * p.u) / points.length;
      gc += (error * p.v) / points.length;
    }
    b -= RATE * gb;
    a -= RATE * ga;
    c -= RATE * gc;
  }
  return [b, a, c];
}

export const accuracy = (weights: Weights, points: Labelled[]): number =>
  points.filter((p) => (probability(weights, p.u, p.v) > 0.5 ? 1 : 0) === p.cls).length / points.length;

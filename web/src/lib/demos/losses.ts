import { fitLine, lineAt, type Line } from "./linear";
import { activate, lossOf } from "./neuron";
import type { Point } from "./penalized";
import { dmath } from "../dmath";

// What an error costs. Session 1 defines the loss L(y, ŷ) and the empirical
// risk (1/n) Σ L; Session 2 gives the squared loss of least squares and the
// likelihood behind the logistic regression, Session 5 the sigmoid and the
// log-loss. The absolute and Huber losses, the margin and its 0/1, hinge and
// squared losses are not in the slides.

export type RegressionLoss = "squared" | "absolute" | "huber";
export type MarginLoss = "zeroOne" | "logistic" | "hinge" | "squared";
export type ProbabilityLoss = "cross" | "squared";
export type BoundaryLoss = "squared" | "absolute" | "logistic" | "hinge";

/** The cost of missing by r. Huber squares up to δ, then goes on in a straight line. */
export function residualLoss(loss: RegressionLoss, r: number, delta: number): number {
  const size = Math.abs(r);
  if (loss === "absolute") return size;
  if (loss === "squared" || size <= delta) return r * r;
  return delta * (2 * size - delta);
}

/** The slope of that cost: how strongly a missed point pulls the line towards it. */
export function residualPull(loss: RegressionLoss, r: number, delta: number): number {
  if (loss === "absolute") return Math.sign(r);
  if (loss === "squared") return 2 * r;
  return 2 * Math.max(-delta, Math.min(delta, r));
}

/** The mean cost of a line over the points. */
export const totalLoss = (points: Point[], line: Line, loss: RegressionLoss, delta: number): number =>
  points.reduce((t, p) => t + residualLoss(loss, p.y - lineAt(line, p.x), delta), 0) / points.length;

/**
 * The line of least cost among those through two of the points. The absolute and hinge costs are made of
 * straight pieces whose kinks are where a line passes through a point, so one of these lines is a minimum.
 */
function throughTwo(points: Point[], cost: (line: Line) => number): Line {
  let best: Line = { a: 0, b: 0 };
  let least = Infinity;
  points.forEach((p, i) => {
    for (const q of points.slice(i + 1)) {
      if (p.x === q.x) continue;
      const b = (q.y - p.y) / (q.x - p.x);
      const line = { a: p.y - b * p.x, b };
      const total = cost(line);
      if (total < least - 1e-12) {
        least = total;
        best = line;
      }
    }
  });
  return best;
}

const leastAbsolute = (points: Point[]): Line => throughTwo(points, (line) => totalLoss(points, line, "absolute", 0));

/** Huber's line, by least squares reweighted until it stops moving: a point missed by more than δ weighs δ / |r|. */
function leastHuber(points: Point[], delta: number): Line {
  let line = leastAbsolute(points);
  for (let round = 0; round < 5000; round++) {
    let s = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (const { x, y } of points) {
      const size = Math.abs(y - lineAt(line, x));
      const w = size <= delta ? 1 : delta / size;
      s += w;
      sx += w * x;
      sy += w * y;
      sxx += w * x * x;
      sxy += w * x * y;
    }
    const b = (s * sxy - sx * sy) / (s * sxx - sx * sx);
    const next = { a: (sy - b * sx) / s, b };
    const moved = Math.abs(next.a - line.a) + Math.abs(next.b - line.b);
    line = next;
    if (moved < 1e-12) break;
  }
  return line;
}

export function fitRobust(points: Point[], loss: RegressionLoss, delta: number): Line {
  if (loss === "absolute") return leastAbsolute(points);
  if (loss === "huber") return leastHuber(points, delta);
  const { a, b } = fitLine(points);
  return { a, b };
}

const sigmoid = (z: number) => activate("sigmoid", z);

/** The cost of the margin m = y · score, positive when the point is on its own side. */
export function marginLoss(loss: MarginLoss, m: number): number {
  if (loss === "zeroOne") return m <= 0 ? 1 : 0;
  if (loss === "hinge") return Math.max(0, 1 - m);
  if (loss === "squared") return dmath.pow(1 - m, 2);
  // log(1 + e^(−m)), the log-loss of the sum −m for an answer of nothing.
  return lossOf("log", "sigmoid", -m, 0);
}

/** Minus the slope of that cost: how strongly the point asks for a larger margin. Below zero, it asks for less. */
export function marginPush(loss: MarginLoss, m: number): number {
  if (loss === "zeroOne") return 0;
  if (loss === "hinge") return m < 1 ? 1 : 0;
  if (loss === "squared") return 2 * (1 - m);
  return sigmoid(-m);
}

/** The cost of the score z for an answer that is yes, read as the probability σ(z). */
export const probabilityLoss = (loss: ProbabilityLoss, z: number): number =>
  loss === "cross" ? marginLoss("logistic", z) : dmath.pow(sigmoid(-z), 2);

export const probabilitySlope = (loss: ProbabilityLoss, z: number): number =>
  loss === "cross" ? -sigmoid(-z) : -2 * dmath.pow(sigmoid(-z), 2) * sigmoid(z);

/** The score before the first step down the slope, and after each one. */
export function follow(loss: ProbabilityLoss, start: number, rate: number, steps: number): number[] {
  const path = [start];
  for (let i = 0; i < steps; i++) path.push(path[i] - rate * probabilitySlope(loss, path[i]));
  return path;
}

/** The score a + b·x with the smallest mean log-loss, by Newton's method. The two classes must overlap. */
function mostLikely(points: Point[]): Line {
  let a = 0;
  let b = 0;
  for (let round = 0; round < 100; round++) {
    let ga = 0, gb = 0, haa = 0, hab = 0, hbb = 0;
    for (const { x, y } of points) {
      const q = sigmoid(a + b * x);
      const miss = q - (y > 0 ? 1 : 0);
      const w = q * (1 - q);
      ga += miss;
      gb += miss * x;
      haa += w;
      hab += w * x;
      hbb += w * x * x;
    }
    const det = haa * hbb - hab * hab;
    const da = (hbb * ga - hab * gb) / det;
    const db = (haa * gb - hab * ga) / det;
    a -= da;
    b -= db;
    if (Math.abs(da) + Math.abs(db) < 1e-12) break;
  }
  return { a, b };
}

/** The score a + b·x with the smallest total hinge, with no penalty on its slope. Answers y are +1 or −1. */
const leastHinge = (points: Point[]): Line =>
  throughTwo(points, (line) => points.reduce((t, p) => t + marginLoss("hinge", p.y * lineAt(line, p.x)), 0));

/** The score a + b·x that a loss chooses for points whose answer y is +1 or −1. The class said is its sign. */
export function fitBoundary(points: Point[], loss: BoundaryLoss): Line {
  if (loss === "squared" || loss === "absolute") return fitRobust(points, loss, 0);
  return loss === "logistic" ? mostLikely(points) : leastHinge(points);
}

export const wrongSide = (points: Point[], line: Line): number[] =>
  points.flatMap((p, i) => (p.y * lineAt(line, p.x) <= 0 ? [i] : []));

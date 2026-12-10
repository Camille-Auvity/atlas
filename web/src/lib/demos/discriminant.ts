import { dmath } from "../dmath";
import { createRng, gaussian } from "../rng";
import type { Row } from "./cart";

// Linear and quadratic discriminant analysis: each class is a Gaussian cloud (a mean and a covariance), and a point goes
// to the class where it is most probable. LDA gives every class the same covariance (the pooled one), which makes the
// boundary a straight line; QDA lets each class have its own, which bends it.

/** The three numbers of a 2 × 2 covariance: [variance of x, covariance, variance of y]. */
export type Cov = [number, number, number];
export type Pt = [number, number];
export type World = "shared" | "different";
export const WORLD_IDS: World[] = ["shared", "different"];
export type Kind = "lda" | "qda";
export type Priors = "estimated" | "equal";

/** The law of the data: two clouds in the unit square. */
export const LAW: Record<World, { mean: [Pt, Pt]; cov: [Cov, Cov] }> = {
  // The same long, tilted shape for both classes, which differ by a shift along (and across) it.
  shared: { mean: [[0.4, 0.46], [0.6, 0.54]], cov: [[0.00845, 0.00595, 0.00845], [0.00845, 0.00595, 0.00845]] },
  // The same centre almost, but a small round cloud against a large oblong one around it.
  different: { mean: [[0.45, 0.5], [0.55, 0.5]], cov: [[0.0049, 0, 0.0049], [0.04, 0.012, 0.03]] },
};

/** Draws from a Gaussian by its covariance's Cholesky factor, until the point lies in the unit square. */
function draw(rng: () => number, mean: Pt, [vx, c, vy]: Cov): Pt {
  const l11 = Math.sqrt(vx);
  const l21 = c / l11;
  const l22 = Math.sqrt(Math.max(vy - l21 * l21, 1e-12));
  for (;;) {
    const z1 = gaussian(rng);
    const z2 = gaussian(rng);
    const x = mean[0] + l11 * z1;
    const y = mean[1] + l21 * z1 + l22 * z2;
    if (x >= 0 && x <= 1 && y >= 0 && y <= 1) return [x, y];
  }
}

/** n0 points of the first class, then n1 of the second. */
export function sample(world: World, seed: number, n0: number, n1: number): Row[] {
  const rng = createRng(seed);
  const law = LAW[world];
  const rows: Row[] = [];
  for (let i = 0; i < n0; i++) rows.push({ x: draw(rng, law.mean[0], law.cov[0]), y: 0 });
  for (let i = 0; i < n1; i++) rows.push({ x: draw(rng, law.mean[1], law.cov[1]), y: 1 });
  return rows;
}

/** Three thousand fresh points, with `mix` of them in the second class: what a model is judged on. */
export function fresh(world: World, seed: number, mix = 0.5): Row[] {
  const n1 = Math.round(3000 * mix);
  return sample(world, seed + 7000, 3000 - n1, n1);
}

const sum = (v: number[]) => v.reduce((s, x) => s + x, 0);

/** Mean and unbiased covariance of a class. */
export function estimate(points: Pt[]): { mean: Pt; cov: Cov } {
  const n = points.length;
  const mean: Pt = [sum(points.map((p) => p[0])) / n, sum(points.map((p) => p[1])) / n];
  if (n < 3) return { mean, cov: [0.01, 0, 0.01] };
  const d = Math.max(n - 1, 1);
  return {
    mean,
    cov: [
      sum(points.map((p) => (p[0] - mean[0]) * (p[0] - mean[0]))) / d,
      sum(points.map((p) => (p[0] - mean[0]) * (p[1] - mean[1]))) / d,
      sum(points.map((p) => (p[1] - mean[1]) * (p[1] - mean[1]))) / d,
    ],
  };
}

const RIDGE = 1e-6;
const det = ([a, b, c]: Cov) => Math.max(a * c - b * b, RIDGE * RIDGE);
/** The log of the determinant of a covariance: how large its cloud is. */
export const logDet = (cov: Cov): number => dmath.log(det(cov));
/** The squared Mahalanobis distance of a point from a mean: distance in units of the cloud's own spread. */
export function mahalanobis2(p: Pt, mean: Pt, cov: Cov): number {
  const [a, b, c] = cov;
  const dx = p[0] - mean[0];
  const dy = p[1] - mean[1];
  return (c * dx * dx - 2 * b * dx * dy + a * dy * dy) / det(cov);
}

export type Model = {
  kind: Kind;
  means: [Pt, Pt];
  /** The covariance each class is scored with: the pooled one for both, in LDA. */
  covs: [Cov, Cov];
  priors: [number, number];
  /** Positive where the model answers the second class. */
  field: (x: number[]) => number;
};

/** The score of a class: log prior, minus half the log determinant, minus half the squared distance. */
export const score = (p: Pt, mean: Pt, cov: Cov, prior: number, withDet: boolean) =>
  dmath.log(prior) - (withDet ? 0.5 * dmath.log(det(cov)) : 0) - 0.5 * mahalanobis2(p, mean, cov);

export function fit(rows: Row[], kind: Kind, priors: Priors = "estimated"): Model {
  const groups = [rows.filter((r) => r.y === 0), rows.filter((r) => r.y === 1)];
  const parts = groups.map((g) => estimate(g.map((r) => [r.x[0], r.x[1]] as Pt)));
  const sizes = groups.map((g) => Math.max(g.length, 1));
  const total = sizes[0] + sizes[1];
  const share: [number, number] = priors === "equal" ? [0.5, 0.5] : [sizes[0] / total, sizes[1] / total];
  const dof = Math.max(total - 2, 1);
  const pooled: Cov = [0, 1, 2].map((i) => ((sizes[0] - 1) * parts[0].cov[i] + (sizes[1] - 1) * parts[1].cov[i]) / dof) as Cov;
  const covs: [Cov, Cov] = kind === "lda" ? [pooled, pooled] : [parts[0].cov, parts[1].cov];
  const means: [Pt, Pt] = [parts[0].mean, parts[1].mean];
  return {
    kind, means, covs, priors: share,
    field: (x) => score([x[0], x[1]], means[1], covs[1], share[1], kind === "qda") - score([x[0], x[1]], means[0], covs[0], share[0], kind === "qda"),
  };
}

/** The same model with another prior for the second class: its field slides by the log of the ratio of the priors. */
export function reprior(model: Model, second: number): Model {
  const shift = dmath.log(second / (1 - second)) - dmath.log(model.priors[1] / model.priors[0]);
  return { ...model, priors: [1 - second, second], field: (x) => model.field(x) + shift };
}

/** The share of the rows a field gets wrong. */
export const errorOf = (rows: Row[], field: (x: number[]) => number): number => rows.filter((r) => (field(r.x) > 0 ? 1 : 0) !== r.y).length / rows.length;

/** The nearest centre in a straight line: the rule LDA improves on by measuring in units of the cloud. */
export const centroidField = (means: [Pt, Pt]) => (x: number[]): number => {
  const near = (m: Pt) => (x[0] - m[0]) * (x[0] - m[0]) + (x[1] - m[1]) * (x[1] - m[1]);
  return near(means[0]) - near(means[1]);
};

/** The points of an ellipse k standard deviations out from a mean. */
export function ellipse(mean: Pt, [a, b, c]: Cov, k: number, steps = 72): Pt[] {
  const angle = 0.5 * dmath.atan2(2 * b, a - c);
  const mid = (a + c) / 2;
  const gap = Math.sqrt(((a - c) / 2) * ((a - c) / 2) + b * b);
  const long = Math.sqrt(mid + gap);
  const short = Math.sqrt(Math.max(mid - gap, 0));
  const [co, si] = [dmath.cos(angle), dmath.sin(angle)];
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = (2 * Math.PI * i) / steps;
    const u = k * long * dmath.cos(t);
    const v = k * short * dmath.sin(t);
    return [mean[0] + u * co - v * si, mean[1] + u * si + v * co] as Pt;
  });
}

/** The share of a class's own points that lie within k standard deviations of its mean (in the Mahalanobis sense). */
export function shareInside(rows: Row[], cls: 0 | 1, k: number): number {
  const mine = rows.filter((r) => r.y === cls).map((r) => [r.x[0], r.x[1]] as Pt);
  const { mean, cov } = estimate(mine);
  return mine.filter((p) => mahalanobis2(p, mean, cov) <= k * k).length / mine.length;
}

/** The share of the unit square a field answers "second class" to. */
export function areaOfSecond(field: (x: number[]) => number, side = 60): number {
  let count = 0;
  for (let i = 0; i < side; i++) for (let j = 0; j < side; j++) if (field([(i + 0.5) / side, (j + 0.5) / side]) > 0) count++;
  return count / (side * side);
}

/** The mean error on fresh points of a model fitted on n points per class, over `reps` draws. */
export function meanError(world: World, kind: Kind, n: number, reps: number, priors: Priors = "estimated"): number {
  const test = fresh(world, 1);
  let total = 0;
  for (let r = 0; r < reps; r++) total += errorOf(test, fit(sample(world, 100 + r, n, n), kind, priors).field);
  return total / reps;
}

import { tr } from "../i18n";
import { createRng, gaussian } from "../rng";
import { agreement, best, longGroups, manyStarts, randomStart, strayPoint, unequalGroups, type Cloud, type Pt } from "./kmeans";
import { dmath } from "../dmath";

// Gaussian mixtures in the unit square, fitted by EM. The course meets the algorithm in
// Session 6 (the two-regime model, whose parameters are estimated by EM) and k-means in the
// same session; groups of any shape and size, soft memberships, the choice of the number of
// components by BIC and the collapse of a component onto one point go beyond the slides.
//
// Everything is a sum, a product, a quotient, an exponential or a logarithm of the points:
// the same data and the same starts give the same fit, run after run.

export type { Cloud, Pt };

/** Variances and covariance of a component: xx, xy, yy. */
export type Cov = [number, number, number];
export type Component = { weight: number; mean: [number, number]; cov: Cov };

export const COVARIANCES = ["spherical", "diagonal", "full"] as const;
export type CovKind = (typeof COVARIANCES)[number];

/** A variance added to each direction of each component, as scikit-learn's `reg_covar`. */
export const TINY = 1e-6;
/** A component this narrow (a standard deviation, in the unit square) sits on a single point. */
export const COLLAPSED = 0.015;

const LOG_TWO_PI = dmath.log(2 * Math.PI);

const det = ([a, b, c]: Cov) => a * c - b * b;

/** The logarithm of a component's density at a point (without its weight). */
export function logDensity(c: Component, p: Pt): number {
  const [a, b, d] = c.cov;
  const dx = p[0] - c.mean[0];
  const dy = p[1] - c.mean[1];
  const q = (d * dx * dx - 2 * b * dx * dy + a * dy * dy) / det(c.cov);
  return -LOG_TWO_PI - 0.5 * dmath.log(det(c.cov)) - 0.5 * q;
}

/** The standard deviations along the two axes of a component, and the angle of the long one (radians). */
export function axes({ cov: [a, b, c] }: Component): { long: number; short: number; angle: number } {
  const mid = (a + c) / 2;
  const gap = Math.sqrt(dmath.pow((a - c) / 2, 2) + b * b);
  return { long: Math.sqrt(mid + gap), short: Math.sqrt(Math.max(0, mid - gap)), angle: 0.5 * dmath.atan2(2 * b, a - c) };
}

/** Components that sit on very few points: their narrowest direction is under COLLAPSED. */
export const collapsed = (comps: Component[]): number => comps.filter((c) => axes(c).short < COLLAPSED).length;

// ——— The two steps ———

export type Soft = { resp: number[][]; loglik: number };

/** E-step: the share of each component in each point, and the log-likelihood of the data under the mixture. */
export function expectation(points: Pt[], comps: Component[]): Soft {
  let loglik = 0;
  const resp = points.map((p) => {
    const logs = comps.map((c) => dmath.log(Math.max(c.weight, 1e-300)) + logDensity(c, p));
    const top = Math.max(...logs);
    const terms = logs.map((l) => dmath.exp(l - top));
    const sum = terms.reduce((a, b) => a + b, 0);
    loglik += top + dmath.log(sum);
    return terms.map((t) => t / sum);
  });
  return { resp, loglik };
}

/** M-step: weights, means and covariances that fit the points as the responsibilities share them. */
export function maximisation(points: Pt[], resp: number[][], previous: Component[], kind: CovKind, floor: number): Component[] {
  return previous.map((old, k) => {
    const n = resp.reduce((t, r) => t + r[k], 0);
    // A component that owns nothing keeps what it had.
    if (n < 1e-9) return old;
    const mx = resp.reduce((t, r, i) => t + r[k] * points[i][0], 0) / n;
    const my = resp.reduce((t, r, i) => t + r[k] * points[i][1], 0) / n;
    let a = 0;
    let b = 0;
    let c = 0;
    resp.forEach((r, i) => {
      const dx = points[i][0] - mx;
      const dy = points[i][1] - my;
      a += r[k] * dx * dx;
      b += r[k] * dx * dy;
      c += r[k] * dy * dy;
    });
    a /= n;
    b /= n;
    c /= n;
    if (kind === "spherical") [a, c, b] = [(a + c) / 2, (a + c) / 2, 0];
    if (kind === "diagonal") b = 0;
    return { weight: n / points.length, mean: [mx, my], cov: [a + floor, b, c + floor] };
  });
}

// ——— The algorithm ———

export type Frame = { phase: "start" | "expect" | "maximise"; round: number; comps: Component[]; resp: number[][] | null; loglik: number | null };
export type Fit = { frames: Frame[]; comps: Component[]; resp: number[][]; loglik: number; rounds: number };

/** Components of equal weight and the same round shape, centred on the given places. */
export function startFrom(centres: Pt[], spread = 0.1): Component[] {
  return centres.map((c) => ({ weight: 1 / centres.length, mean: [c[0], c[1]], cov: [spread * spread, 0, spread * spread] }));
}

/** k observations drawn as the starting centres, as for k-means. */
export const startAt = (points: Pt[], k: number, seed: number): Component[] => startFrom(randomStart(points, k, seed));

/** Alternates E and M until the log-likelihood gains less than `tol` in a round. */
export function em(points: Pt[], start: Component[], kind: CovKind = "full", floor = TINY, max = 200, tol = 1e-3): Fit {
  let comps = start;
  const frames: Frame[] = [{ phase: "start", round: 0, comps, resp: null, loglik: null }];
  let last = -Infinity;
  let round = 0;
  let soft = expectation(points, comps);
  while (round < max) {
    if (soft.loglik - last < tol) break;
    round++;
    last = soft.loglik;
    frames.push({ phase: "expect", round, comps, resp: soft.resp, loglik: soft.loglik });
    comps = maximisation(points, soft.resp, comps, kind, floor);
    frames.push({ phase: "maximise", round, comps, resp: soft.resp, loglik: soft.loglik });
    soft = expectation(points, comps);
  }
  return { frames, comps, resp: soft.resp, loglik: soft.loglik, rounds: round };
}

/** The best log-likelihood of `runs` fits, each from its own random start: the seeds `from`, `from + 1`… */
export function bestOf(points: Pt[], k: number, kind: CovKind, floor: number, runs: number, from = 1): Fit {
  let top: Fit | null = null;
  for (let seed = from; seed < from + runs; seed++) {
    const run = em(points, startAt(points, k, seed), kind, floor);
    if (!top || run.loglik > top.loglik) top = run;
  }
  return top!;
}

// ——— Reading a fit ———

/** The component most responsible for each point. */
export const labelsOf = (resp: number[][]): number[] => resp.map((r) => r.indexOf(Math.max(...r)));

/** Points no component owns at the given level of certainty. */
export const unsure = (resp: number[][], level = 0.9): number => resp.filter((r) => Math.max(...r) < level).length;

export const PARAMETERS: Record<CovKind, number> = { spherical: 1, diagonal: 2, full: 3 };

/** Free parameters of a mixture of k components: weights, means and covariances. */
export const parameters = (k: number, kind: CovKind): number => k * (2 + PARAMETERS[kind]) + (k - 1);

/** Bayesian information criterion: the lower, the better. Rewards the fit, charges each parameter by the log of the sample size. */
export const bic = (loglik: number, k: number, n: number, kind: CovKind): number => -2 * loglik + parameters(k, kind) * dmath.log(n);

export const KS = [1, 2, 3, 4, 5, 6, 7, 8];
export const RUNS = 10;

export type Choice = { k: number; loglik: number; bic: number };

/** The best of RUNS fits for each number of components, with its log-likelihood and its BIC. */
export function selection(points: Pt[], kind: CovKind = "full", floor = TINY): Choice[] {
  return KS.map((k) => {
    const fit = bestOf(points, k, kind, floor, RUNS);
    return { k, loglik: fit.loglik, bic: bic(fit.loglik, k, points.length, kind) };
  });
}

/** The k with the lowest BIC. */
export const chosen = (choices: Choice[]): number => choices.reduce((a, b) => (b.bic < a.bic ? b : a)).k;

// ——— Clouds ———

type Blob = { at: [number, number]; sd: [number, number]; angle: number; n: number };

/** Ellipses of any size and tilt in the unit square. `angle` is the tilt of the long axis, in degrees. */
function ellipses(seed: number, blobs: Blob[]): Cloud {
  const rng = createRng(seed);
  const clamp = (v: number) => Math.max(0.02, Math.min(0.98, v));
  const points: Pt[] = [];
  const truth: number[] = [];
  blobs.forEach((blob, k) => {
    const t = (blob.angle * Math.PI) / 180;
    for (let i = 0; i < blob.n; i++) {
      const u = blob.sd[0] * gaussian(rng);
      const v = blob.sd[1] * gaussian(rng);
      points.push([clamp(blob.at[0] + u * dmath.cos(t) - v * dmath.sin(t)), clamp(blob.at[1] + u * dmath.sin(t) + v * dmath.cos(t))]);
      truth.push(k);
    }
  });
  return { points, truth };
}

/** Three groups of different size, shape and tilt, the last two touching. */
export const mixedGroups = (seed: number): Cloud => ellipses(seed, [
  { at: [0.3, 0.38], sd: [0.11, 0.04], angle: 35, n: 70 },
  { at: [0.6, 0.4], sd: [0.06, 0.06], angle: 0, n: 40 },
  { at: [0.5, 0.64], sd: [0.13, 0.045], angle: -15, n: 80 },
]);

export const SHAPES = {
  mixed: { name: tr("trois groupes de formes différentes", "three groups of different shapes"), make: mixedGroups, k: 3 },
  long: { name: tr("deux bandes allongées", "two elongated bands"), make: longGroups, k: 2 },
  unequal: { name: tr("un grand groupe et un petit", "a large group and a small one"), make: unequalGroups, k: 2 },
} as const;
export type Shape = keyof typeof SHAPES;

/** Two groups and one observation far from everything: the stray point is its own truth group (the last). */
export function aloneGroups(seed: number): Cloud {
  const two = strayPoint(seed);
  return { points: two.points, truth: two.truth.map((t, i) => (i === two.truth.length - 1 ? 2 : t)) };
}

// ——— Soft against hard ———

/** The share of points a mixture and k-means each put in their true group, from the best of `RUNS` starts for each. */
export function softAgainstHard(cloud: Cloud, k: number, kind: CovKind): { mixture: number; kmeans: number; unsure: number } {
  const fit = bestOf(cloud.points, k, kind, TINY, RUNS);
  const hard = best(manyStarts(cloud.points, k, RUNS));
  return {
    mixture: agreement(labelsOf(fit.resp), cloud.truth),
    kmeans: agreement(hard.labels, cloud.truth),
    unsure: unsure(fit.resp),
  };
}

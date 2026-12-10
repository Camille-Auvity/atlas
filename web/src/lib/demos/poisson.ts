import { dmath } from "../dmath";
import { createRng, gaussian } from "../rng";

// Poisson regression: a count y whose mean is exp(a + b x) (a log link), found by maximum likelihood with Newton's
// method. A count has a variance equal to its mean; data that vary more than that are "overdispersed".

/** One observation: a count y at x, over a duration t (the exposure). */
export type Obs = { x: number; y: number; t: number };

/** The law of the data: the mean count per unit of time is exp(A + B x). */
export const TRUE = { a: 0.3, b: 1.3 };
export const rateAt = (x: number): number => dmath.exp(TRUE.a + TRUE.b * x);
/** The spread of the hidden factor that makes counts more variable than Poisson, when asked for. */
export const DISPERSED = 1;
const EDGE = 0.98;

/** A Poisson draw (Knuth): multiply uniforms until the product falls under exp(−λ). */
export function poissonDraw(rng: () => number, lambda: number): number {
  const limit = dmath.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rng();
  } while (p > limit);
  return k - 1;
}

export type Setup = { noise?: number; exposure?: boolean };

/**
 * n observations, one per slice of [−0.98, 0.98]. `noise` is the spread of a hidden factor (a log-normal of mean 1)
 * that multiplies each rate; `exposure` makes the observation time grow with x.
 */
export function sample(seed: number, n: number, { noise = 0, exposure = false }: Setup = {}): Obs[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, (_, i) => {
    const x = -EDGE + (2 * EDGE * (i + rng())) / n;
    const t = exposure ? dmath.exp(0.7 * x + 0.3 * gaussian(rng)) : 1;
    const hidden = noise > 0 ? dmath.exp(noise * gaussian(rng) - (noise * noise) / 2) : 1;
    return { x, y: poissonDraw(rng, t * rateAt(x) * hidden), t };
  });
}

/** Three thousand fresh observations of the same law, the same every time. */
export function fresh(seed: number, setup: Setup = {}): Obs[] {
  const rng = createRng(seed + 9000);
  return Array.from({ length: 3000 }, () => {
    const x = -EDGE + 2 * EDGE * rng();
    const t = setup.exposure ? dmath.exp(0.7 * x + 0.3 * gaussian(rng)) : 1;
    const hidden = setup.noise ? dmath.exp(setup.noise * gaussian(rng) - (setup.noise * setup.noise) / 2) : 1;
    return { x, y: poissonDraw(rng, t * rateAt(x) * hidden), t };
  });
}

export type PoissonFit = {
  a: number; b: number;
  /** Standard error of b if the variance is the mean. */
  se: number;
  /** Standard error of b once the variance is allowed to be φ times the mean. */
  seScaled: number;
  /** Pearson dispersion: about 1 for true Poisson counts, more when they vary more. */
  phi: number;
  deviance: number;
  offset: boolean;
  /** The mean count per unit of time at x. */
  f: (x: number) => number;
};

const total = (values: number[]) => values.reduce((s, v) => s + v, 0);

/** The deviance of counts against their means: 2 Σ [y ln(y/μ) − (y − μ)]. */
export function devianceOf(ys: number[], mus: number[]): number {
  return total(ys.map((y, i) => 2 * ((y > 0 ? y * dmath.log(y / mus[i]) : 0) - (y - mus[i]))));
}

/** Maximum likelihood by Newton's method (the same as iteratively reweighted least squares). */
export function fitPoisson(obs: Obs[], offset = false): PoissonFit {
  const shift = obs.map((o) => (offset ? dmath.log(o.t) : 0));
  const n = obs.length;
  let a = dmath.log(Math.max(total(obs.map((o) => o.y / (offset ? o.t : 1))) / n, 0.1));
  let b = 0;
  const means = () => obs.map((o, i) => dmath.exp(a + b * o.x + shift[i]));
  let det = 1;
  let h = [0, 0, 0];
  for (let step = 0; step < 40; step++) {
    const mu = means();
    const ga = total(obs.map((o, i) => o.y - mu[i]));
    const gb = total(obs.map((o, i) => (o.y - mu[i]) * o.x));
    h = [total(mu), total(obs.map((o, i) => mu[i] * o.x)), total(obs.map((o, i) => mu[i] * o.x * o.x))];
    det = h[0] * h[2] - h[1] * h[1];
    if (det < 1e-12) break;
    const da = (h[2] * ga - h[1] * gb) / det;
    const db = (h[0] * gb - h[1] * ga) / det;
    const size = Math.max(Math.abs(da), Math.abs(db));
    const scale = size > 2 ? 2 / size : 1;
    a += scale * da;
    b += scale * db;
    if (size < 1e-11) break;
  }
  const mu = means();
  const ys = obs.map((o) => o.y);
  const pearson = total(ys.map((y, i) => ((y - mu[i]) * (y - mu[i])) / mu[i]));
  const phi = pearson / Math.max(n - 2, 1);
  h = [total(mu), total(obs.map((o, i) => mu[i] * o.x)), total(obs.map((o, i) => mu[i] * o.x * o.x))];
  det = h[0] * h[2] - h[1] * h[1];
  const se = det > 1e-12 ? Math.sqrt(h[0] / det) : Infinity;
  return { a, b, se, seScaled: se * Math.sqrt(phi), phi, deviance: devianceOf(ys, mu), offset, f: (x) => dmath.exp(a + b * x) };
}

/** The mean squared error of a prediction rule on fresh counts (per unit of time). */
export const meanSquaredError = (rows: Obs[], predict: (x: number) => number): number =>
  total(rows.map((o) => (o.y - o.t * predict(o.x)) * (o.y - o.t * predict(o.x)))) / rows.length;

/** The share of simulated samples whose 95 % interval for b holds the true b. */
export function coverage(trials: number, n: number, setup: Setup, scaled: boolean): number {
  let held = 0;
  for (let t = 0; t < trials; t++) {
    const fit = fitPoisson(sample(5000 + t, n, setup), setup.exposure === true);
    if (Math.abs(fit.b - TRUE.b) <= 1.96 * (scaled ? fit.seScaled : fit.se)) held++;
  }
  return held / trials;
}

import { createRng } from "../rng";
import { fitLine } from "./linear";
import { sigmoid } from "./regression";
import { dmath } from "../dmath";

// Logistic regression P(Y = 1 | s) = σ(β₀ + β₁s), estimated by maximum
// likelihood (Session 2). `s` is the term spread of the course's recession
// model, in percentage points.

export type Obs = { s: number; y: 0 | 1 };
export type Logit = { b0: number; b1: number };

/** The estimates reported in the course on US monthly data. */
export const COURSE: Logit = { b0: -1.08, b1: -1.05 };
export const SPREAD = { min: -2, max: 4 };

export const probability = (m: Logit, s: number): number => sigmoid(m.b0 + m.b1 * s);

/** log σ(z), without overflow. */
const logSigmoid = (z: number) => (z > 0 ? -dmath.log1p(dmath.exp(-z)) : z - dmath.log1p(dmath.exp(z)));

/** What one observation adds to the log-likelihood. */
export const contribution = (m: Logit, o: Obs): number => logSigmoid((o.y === 1 ? 1 : -1) * (m.b0 + m.b1 * o.s));

export const logLikelihood = (obs: Obs[], m: Logit): number => obs.reduce((total, o) => total + contribution(m, o), 0);

/** One Newton step, shortened until the likelihood does not fall. */
export function newtonStep(obs: Obs[], m: Logit): Logit {
  let g0 = 0;
  let g1 = 0;
  let h00 = 1e-9;
  let h01 = 0;
  let h11 = 1e-9;
  for (const o of obs) {
    const p = probability(m, o.s);
    const w = p * (1 - p);
    g0 += o.y - p;
    g1 += (o.y - p) * o.s;
    h00 += w;
    h01 += w * o.s;
    h11 += w * o.s * o.s;
  }
  const det = h00 * h11 - h01 * h01;
  let d0 = (h11 * g0 - h01 * g1) / det;
  let d1 = (h00 * g1 - h01 * g0) / det;
  const length = dmath.hypot(d0, d1);
  if (length > 3) {
    d0 *= 3 / length;
    d1 *= 3 / length;
  }
  const before = logLikelihood(obs, m);
  for (let t = 1; t > 1e-6; t /= 2) {
    const next = { b0: m.b0 + t * d0, b1: m.b1 + t * d1 };
    if (logLikelihood(obs, next) >= before) return next;
  }
  return m;
}

/** The successive estimates from `start`, until they stop moving. */
export function newtonPath(obs: Obs[], start: Logit, maxSteps: number): Logit[] {
  const path = [start];
  for (let i = 0; i < maxSteps; i++) {
    const next = newtonStep(obs, path[i]);
    if (dmath.hypot(next.b0 - path[i].b0, next.b1 - path[i].b1) < 1e-4) break;
    path.push(next);
  }
  return path;
}

export type Confusion = {
  caught: number; missed: number; falseAlarms: number; quiet: number;
  accuracy: number; baseline: number; falsePositiveRate: number; falseNegativeRate: number;
};

/** Raises an alarm when the probability exceeds the threshold, and counts the outcomes. */
export function confusion(obs: Obs[], m: Logit, threshold: number): Confusion {
  let caught = 0;
  let missed = 0;
  let falseAlarms = 0;
  let quiet = 0;
  for (const o of obs) {
    const alarm = probability(m, o.s) > threshold;
    if (o.y === 1) {
      if (alarm) caught++;
      else missed++;
    } else if (alarm) falseAlarms++;
    else quiet++;
  }
  const events = caught + missed;
  const calm = falseAlarms + quiet;
  return {
    caught, missed, falseAlarms, quiet,
    accuracy: (caught + quiet) / obs.length,
    baseline: Math.max(events, calm) / obs.length,
    falsePositiveRate: calm ? falseAlarms / calm : 0,
    falseNegativeRate: events ? missed / events : 0,
  };
}

function draw(seed: number, n: number, label: (s: number, u: number) => boolean): Obs[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, (_, i) => {
    const s = SPREAD.min + ((SPREAD.max - SPREAD.min) * (i + rng())) / n;
    return { s, y: label(s, rng()) ? 1 : 0 };
  });
}

/** Simulated months, with recessions drawn from the course's estimated model. */
export const recessionSample = (seed: number, n: number): Obs[] => draw(seed, n, (s, u) => u < probability(COURSE, s));

/** Every month below the cut is a recession, every month above is not. */
export const separableSample = (seed: number, n: number): Obs[] => draw(seed, n, (s) => s < 0.4);

/** The same slope with far fewer events. */
export const rareSample = (seed: number, n: number): Obs[] => draw(seed, n, (s, u) => u < probability({ b0: -3.2, b1: -1.05 }, s));

/** OLS on the 0/1 target, the "linear probability model" the course warns about. */
export function linearProbability(obs: Obs[]) {
  const fit = fitLine(obs.map((o) => ({ x: o.s, y: o.y })));
  const outside = obs.filter((o) => fit.a + fit.b * o.s < 0 || fit.a + fit.b * o.s > 1).length;
  return { a: fit.a, b: fit.b, outside, lowest: Math.min(...obs.map((o) => fit.a + fit.b * o.s)) };
}

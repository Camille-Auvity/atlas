import { createRng, gaussian } from "../rng";
import { sigmoid } from "./regression";
import { dmath } from "../dmath";

// More than two classes (beyond the course slides): one score per class, and
// softmax turns the scores into probabilities that add up to one. The model is
// the logistic regression of Session 2 with a line of weights per class,
// fitted here by gradient descent on the cross-entropy.

/** `y` is the index of the class. */
export type Labelled = { x: number[]; y: number };

export function softmax(scores: number[], temperature = 1): number[] {
  // Measured from the largest score, no exponential overflows.
  const top = Math.max(...scores);
  const weights = scores.map((z) => dmath.exp((z - top) / temperature));
  const total = weights.reduce((a, b) => a + b, 0);
  return weights.map((v) => v / total);
}

export type Multi = {
  /** One weight per column, for each class, on the columns standardised as the training rows measure them. */
  w: number[][];
  b: number[];
  mean: number[];
  sd: number[];
};

const CLASSES = 3;

export function untrained(rows: Labelled[]): Multi {
  const mean = rows[0].x.map((_, j) => rows.reduce((t, r) => t + r.x[j], 0) / rows.length);
  const sd = mean.map((m, j) => Math.sqrt(rows.reduce((t, r) => t + dmath.pow(r.x[j] - m, 2), 0) / rows.length) || 1);
  return { w: Array.from({ length: CLASSES }, () => mean.map(() => 0)), b: Array(CLASSES).fill(0), mean, sd };
}

export const standardised = (model: Multi, x: number[]): number[] => x.map((v, j) => (v - model.mean[j]) / model.sd[j]);

export const scores = (model: Multi, x: number[]): number[] => {
  const z = standardised(model, x);
  return model.w.map((weights, k) => weights.reduce((t, w, j) => t + w * z[j], model.b[k]));
};

export const probabilities = (model: Multi, x: number[], temperature = 1): number[] => softmax(scores(model, x), temperature);

/** What each of three separate yes-or-no models answers, on its own. */
export const independent = (model: Multi, x: number[]): number[] => scores(model, x).map(sigmoid);

const largest = (values: number[]) => values.indexOf(Math.max(...values));
export const winner = (model: Multi, x: number[]): number => largest(scores(model, x));

export type Training = { rate?: number; /** How much a row of each class counts. */ weights?: number[] };

/** One step down the gradient: for every class, what it was given minus what it should have been. */
function step(model: Multi, rows: Labelled[], answer: (z: number[]) => number[], { rate = 0.5, weights }: Training): Multi {
  const dw = model.w.map((line) => line.map(() => 0));
  const db = model.b.map(() => 0);
  let total = 0;
  for (const row of rows) {
    const z = standardised(model, row.x);
    const given = answer(model.w.map((line, k) => line.reduce((t, w, j) => t + w * z[j], model.b[k])));
    const counts = weights?.[row.y] ?? 1;
    total += counts;
    for (let k = 0; k < CLASSES; k++) {
      const off = counts * (given[k] - (row.y === k ? 1 : 0));
      db[k] += off;
      for (let j = 0; j < z.length; j++) dw[k][j] += off * z[j];
    }
  }
  return {
    ...model,
    w: model.w.map((line, k) => line.map((w, j) => w - (rate * dw[k][j]) / total)),
    b: model.b.map((b, k) => b - (rate * db[k]) / total),
  };
}

/** The model before any step, then after each one. */
export function trainingPath(rows: Labelled[], steps: number, options: Training = {}): Multi[] {
  const path = [untrained(rows)];
  for (let i = 0; i < steps; i++) path.push(step(path[i], rows, softmax, options));
  return path;
}

/** The model after that many steps, without keeping the ones before. */
export function trained(rows: Labelled[], steps: number, options: Training = {}): Multi {
  let model = untrained(rows);
  for (let i = 0; i < steps; i++) model = step(model, rows, softmax, options);
  return model;
}

const ONE_VS_REST_STEPS = 600;

/** Three logistic regressions, each telling one class from the two others, fitted without a word between them. */
export function fitOneVsRest(rows: Labelled[]): Multi {
  let model = untrained(rows);
  for (let i = 0; i < ONE_VS_REST_STEPS; i++) model = step(model, rows, (z) => z.map(sigmoid), { rate: 1 });
  return model;
}

export const crossEntropy = (model: Multi, rows: Labelled[], temperature = 1): number =>
  rows.reduce((t, r) => t - dmath.log(Math.max(1e-12, probabilities(model, r.x, temperature)[r.y])), 0) / rows.length;

export const errorRate = (model: Multi, rows: Labelled[]): number => rows.filter((r) => winner(model, r.x) !== r.y).length / rows.length;

/** Among the rows of one class, the share the model gives to it. */
export function recall(model: Multi, rows: Labelled[], k: number): number {
  const own = rows.filter((r) => r.y === k);
  return own.filter((r) => winner(model, r.x) === k).length / own.length;
}

/** Only the rows whose largest probability reaches the threshold are answered. */
export function abstention(model: Multi, rows: Labelled[], threshold: number): { answered: number; error: number } {
  let answered = 0;
  let wrong = 0;
  for (const row of rows) {
    const p = probabilities(model, row.x);
    if (Math.max(...p) < threshold) continue;
    answered++;
    if (largest(p) !== row.y) wrong++;
  }
  return { answered: answered / rows.length, error: answered ? wrong / answered : NaN };
}

export const CENTRES = [[0.28, 0.3], [0.72, 0.35], [0.5, 0.74]];

/** Three clouds on the unit square, in the shares asked for. */
export function threeClouds(seed: number, n: number, spread: number, shares = [1 / 3, 1 / 3, 1 / 3], centres = CENTRES): Labelled[] {
  const rng = createRng(seed);
  return shares.flatMap((share, y) => Array.from({ length: Math.round(n * share) }, () => {
    for (;;) {
      const x = centres[y].map((c) => c + spread * gaussian(rng));
      if (x.every((v) => v >= 0 && v <= 1)) return { x, y };
    }
  }));
}

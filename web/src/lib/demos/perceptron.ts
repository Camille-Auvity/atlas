import { createRng, gaussian } from "../rng";

// The perceptron (Rosenblatt, 1958; beyond the course slides): a line that is
// corrected one mistake at a time. An observation on the wrong side is added to
// the weights, with the sign of its class; the constant moves by the same step.

export type Labelled = { points: number[][]; labels: (1 | -1)[] };
export type Line = { w: number[]; b: number };

export const score = ({ w, b }: Line, x: number[]): number => w.reduce((t, v, i) => t + v * x[i], b);

/** The observations on the wrong side, those on the line included. */
export const mistakes = (line: Line, { points, labels }: Labelled): number[] =>
  points.flatMap((p, i) => (labels[i] * score(line, p) <= 0 ? [i] : []));

export type Visit = {
  index: number;
  pass: number;
  corrected: boolean;
  /** The line after the visit. */
  line: Line;
};

export type Options = {
  passes: number;
  /** The size of the step of a correction. */
  rate?: number;
  /** A point is corrected until its score, taken with its class, passes this. */
  room?: number;
  /** The seed of the order of visit; without it the observations are visited as listed. */
  order?: number;
};

export type Perceptron = {
  visits: Visit[];
  /** The mistakes left at the end of each pass. */
  errors: number[];
  corrections: number;
  /** Whether a whole pass went by without a correction. */
  converged: boolean;
  line: Line;
  /** The line with the fewest mistakes among those met, kept aside as in a pocket. */
  pocket: Line;
  /** The mean of the lines held at every visit. */
  average: Line;
};

function shuffled(n: number, seed: number): number[] {
  const rng = createRng(seed);
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export function perceptron(data: Labelled, { passes, rate = 1, room = 0, order }: Options): Perceptron {
  const { points, labels } = data;
  const sequence = order === undefined ? points.map((_, i) => i) : shuffled(points.length, order);
  let line: Line = { w: points[0].map(() => 0), b: 0 };
  let pocket = line;
  let fewest = mistakes(line, data).length;
  const total = { w: line.w.map(() => 0), b: 0 };
  const visits: Visit[] = [];
  const errors: number[] = [];
  let corrections = 0;
  let converged = false;
  for (let pass = 1; pass <= passes && !converged; pass++) {
    let wrong = 0;
    for (const index of sequence) {
      const x = points[index];
      const y = labels[index];
      const corrected = y * score(line, x) <= room;
      if (corrected) {
        line = { w: line.w.map((v, i) => v + rate * y * x[i]), b: line.b + rate * y };
        wrong++;
        const left = mistakes(line, data).length;
        if (left < fewest) {
          fewest = left;
          pocket = line;
        }
      }
      line.w.forEach((v, i) => { total.w[i] += v; });
      total.b += line.b;
      visits.push({ index, pass, corrected, line });
    }
    corrections += wrong;
    converged = wrong === 0;
    errors.push(mistakes(line, data).length);
  }
  const average = { w: total.w.map((v) => v / visits.length), b: total.b / visits.length };
  return { visits, errors, corrections, converged, line, pocket, average };
}

/** The farthest observation from the origin, the constant counted as one more variable equal to one. */
export const reach = ({ points }: Labelled): number => Math.max(...points.map((p) => Math.sqrt(p.reduce((t, v) => t + v * v, 1))));

/**
 * The widest margin a line can leave to every observation, the constant counted as
 * a variable; zero when no line separates the classes. It is the distance from the
 * origin to the hull of the points y (x, 1), found by moving weight from the
 * farthest corner in use to the nearest corner.
 */
export function margin({ points, labels }: Labelled): number {
  const z = points.map((p, i) => [...p, 1].map((v) => labels[i] * v));
  const dot = (a: number[], b: number[]) => a.reduce((t, v, i) => t + v * b[i], 0);
  const share = z.map((_, i) => (i === 0 ? 1 : 0));
  const at = [...z[0]];
  let found = 0;
  for (let round = 0; round < 20000; round++) {
    const size = Math.sqrt(dot(at, at));
    if (size < 1e-9) return 0;
    const along = z.map((v) => dot(v, at));
    const near = along.indexOf(Math.min(...along));
    const far = along.reduce((best, v, i) => (share[i] > 0 && (best < 0 || v > along[best]) ? i : best), -1);
    // The nearest corner gives a floor of the margin, the point reached a ceiling.
    found = Math.max(found, along[near] / size);
    if (size - found < 1e-7) break;
    const step = z[near].map((v, i) => v - z[far][i]);
    const length = dot(step, step);
    if (length === 0) break;
    const t = Math.min(share[far], Math.max(0, -dot(at, step) / length));
    share[far] -= t;
    share[near] += t;
    step.forEach((v, i) => { at[i] += t * v; });
  }
  return found;
}

const thousandth = (v: number) => Math.round(v * 1000) / 1000;
const within = (v: number) => thousandth(Math.max(-0.98, Math.min(0.98, v)));

/** The line the corridor is built around: 0.8 x2 − 0.6 x1 − 0.1 = 0. */
export const TRUTH: Line = { w: [-0.6, 0.8], b: -0.1 };

/** Observations of the square on both sides of a true line, none closer to it than half of `gap`. */
export function corridor(gap: number, seed = 1, n = 40): Labelled {
  const rng = createRng(seed);
  const points: number[][] = [];
  const labels: (1 | -1)[] = [];
  while (points.length < n) {
    const p = [within(2 * rng() - 1), within(2 * rng() - 1)];
    const side = score(TRUTH, p);
    if (Math.abs(side) < gap / 2) continue;
    points.push(p);
    labels.push(side > 0 ? 1 : -1);
  }
  return { points, labels };
}

/** Two round clouds close enough to mingle. */
export function mingled(seed = 1, n = 60): Labelled {
  const rng = createRng(seed);
  const labels = Array.from({ length: n }, (_, i): 1 | -1 => (i % 2 ? -1 : 1));
  const points = labels.map((y) => [within(0.28 * y + 0.3 * gaussian(rng)), within(0.22 * y + 0.3 * gaussian(rng))]);
  return { points, labels };
}

/** The exclusive or: one class where the two variables share their sign, the other where they do not. */
export function exclusive(seed = 1, per = 10): Labelled {
  const rng = createRng(seed);
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  const points = corners.flatMap(([a, b]) => Array.from({ length: per }, () => [thousandth(a * (0.2 + 0.7 * rng())), thousandth(b * (0.2 + 0.7 * rng()))]));
  const labels = corners.flatMap(([a, b]) => Array.from({ length: per }, (): 1 | -1 => (a * b > 0 ? 1 : -1)));
  return { points, labels };
}

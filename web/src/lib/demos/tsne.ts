import { createRng, gaussian } from "../rng";
import { pca, scoreOf } from "./pca";
import { dmath } from "../dmath";

// t-SNE (van der Maaten and Hinton, 2008; beyond the course slides): a map in the
// plane of observations with many variables. Every point gives its neighbours a
// weight, with a bell whose width fits its surroundings; the map is then moved,
// step by step, until its own weights, read with a heavy-tailed curve, resemble
// the first ones.

const square = (p: number[], q: number[]) => p.reduce((t, v, i) => t + dmath.pow(v - q[i], 2), 0);

export const squaredDistances = (rows: number[][]): number[][] => rows.map((p) => rows.map((q) => square(p, q)));

// Exponentials, logarithms and cosines may differ in their last bit from one machine to another, in
// the data as in the weights, and the descent blows such a difference up into another map. What goes
// into it is therefore rounded to a shorter number, so that the map tested is the map every reader sees.
const settled = Math.fround;

export type Affinities = {
  /** The weight the i-th point gives each other one; they add up to one. */
  p: number[];
  /** The width of its bell. */
  sigma: number;
};

/** The perplexity, two to the power of the entropy, is the number of neighbours that count: the width is sought to match it. */
export function affinities(d2: number[][], i: number, perplexity: number): Affinities {
  const row = d2[i];
  const closest = Math.min(...row.filter((_, j) => j !== i));
  const target = dmath.log(perplexity);
  const p = row.map(() => 0);
  let beta = 1 / (row.reduce((a, b) => a + b, 0) / row.length || 1);
  let low = 0;
  let high = Infinity;
  for (let round = 0; round < 100; round++) {
    let sum = 0;
    let moment = 0;
    for (let j = 0; j < row.length; j++) {
      const w = j === i ? 0 : settled(dmath.exp(-beta * (row[j] - closest)));
      p[j] = w;
      sum += w;
      moment += w * (row[j] - closest);
    }
    for (let j = 0; j < row.length; j++) p[j] /= sum;
    const entropy = dmath.log(sum) + (beta * moment) / sum;
    if (Math.abs(entropy - target) < 1e-7) break;
    if (entropy > target) low = beta;
    else high = beta;
    beta = high === Infinity ? beta * 2 : (low + high) / 2;
  }
  return { p, sigma: Math.sqrt(1 / (2 * beta)) };
}

/** One weight per pair of points: the mean of what each gives the other, all adding up to one. */
export function joint(d2: number[][], perplexity: number): number[][] {
  const given = d2.map((_, i) => affinities(d2, i, perplexity).p);
  return given.map((row, i) => row.map((v, j) => (v + given[j][i]) / (2 * d2.length)));
}

/** Writes the slope in `slope` and returns the divergence; P is flat, positions are x, y, x, y… */
function descend(P: Float64Array, Y: Float64Array, slope: Float64Array, stretch: number, kernel: Float64Array): number {
  const n = Y.length / 2;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = Y[2 * i] - Y[2 * j];
      const dy = Y[2 * i + 1] - Y[2 * j + 1];
      // Student's curve with one degree of freedom: far points still weigh something.
      const w = 1 / (1 + dx * dx + dy * dy);
      kernel[i * n + j] = w;
      sum += 2 * w;
    }
  }
  slope.fill(0);
  let kl = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const w = kernel[i * n + j];
      const p = P[i * n + j];
      const q = Math.max(w / sum, 1e-300);
      if (p > 0) kl += 2 * p * dmath.log(p / q);
      const pull = 4 * (stretch * p - q) * w;
      const gx = pull * (Y[2 * i] - Y[2 * j]);
      const gy = pull * (Y[2 * i + 1] - Y[2 * j + 1]);
      slope[2 * i] += gx;
      slope[2 * i + 1] += gy;
      slope[2 * j] -= gx;
      slope[2 * j + 1] -= gy;
    }
  }
  return kl;
}

const pairs = (Y: Float64Array): number[][] => Array.from({ length: Y.length / 2 }, (_, i) => [Y[2 * i], Y[2 * i + 1]]);

/** How far the map's weights are from the original ones (Kullback–Leibler), and which way each point should move. */
export function divergence(P: number[][], points: number[][]): { kl: number; gradient: number[][] } {
  const n = points.length;
  const Y = Float64Array.from(points.flat());
  const slope = new Float64Array(2 * n);
  const kl = descend(Float64Array.from(P.flat()), Y, slope, 1, new Float64Array(n * n));
  return { kl, gradient: pairs(slope) };
}

/** The observations on their first two principal components. */
export function pcaMap(rows: number[][]): number[][] {
  const model = pca(rows);
  return rows.map((row) => [scoreOf(model, row, 0), scoreOf(model, row, 1)]);
}

export type Start = "random" | "pca";
export type TsneOptions = {
  perplexity: number;
  iterations: number;
  seed?: number;
  start?: Start;
  /** The step of the descent. */
  rate?: number;
  /** A frame is kept every so many iterations. */
  every?: number;
};
export type Frame = { step: number; points: number[][]; kl: number };
export type Tsne = { frames: Frame[]; points: number[][]; kl: number };

/** At first the original weights are inflated, which lets the groups form and pass each other. */
export const EXAGGERATION = 12;
export const EXAGGERATED = 100;

export function tsne(rows: number[][], { perplexity, iterations, seed = 1, start = "random", rate, every = iterations }: TsneOptions): Tsne {
  const n = rows.length;
  const P = Float64Array.from(joint(squaredDistances(rows), perplexity).flat());
  const Y = new Float64Array(2 * n);
  if (start === "pca") {
    const flat = pcaMap(rows);
    const spread = Math.sqrt(flat.reduce((t, p) => t + p[0] * p[0], 0) / n) || 1;
    flat.forEach((p, i) => { Y[2 * i] = 1e-4 * settled(p[0] / spread); Y[2 * i + 1] = 1e-4 * settled(p[1] / spread); });
  } else {
    const rng = createRng(seed);
    for (let k = 0; k < Y.length; k++) Y[k] = 1e-4 * settled(gaussian(rng));
  }
  const step = rate ?? Math.max(n / EXAGGERATION, 50);
  const speed = new Float64Array(2 * n);
  const gain = new Float64Array(2 * n).fill(1);
  const slope = new Float64Array(2 * n);
  const kernel = new Float64Array(n * n);
  const frames: Frame[] = [];
  for (let it = 0; ; it++) {
    const early = it < EXAGGERATED;
    const kl = descend(P, Y, slope, early ? EXAGGERATION : 1, kernel);
    if (it % every === 0 || it === iterations) frames.push({ step: it, points: pairs(Y), kl });
    if (it === iterations) break;
    let mx = 0;
    let my = 0;
    for (let k = 0; k < Y.length; k++) {
      // Each coordinate speeds up while its slope keeps its sign, and slows down when it turns.
      gain[k] = Math.max(0.01, Math.sign(slope[k]) === Math.sign(speed[k]) ? gain[k] * 0.8 : gain[k] + 0.2);
      speed[k] = (early ? 0.5 : 0.8) * speed[k] - step * gain[k] * slope[k];
      Y[k] += speed[k];
      if (k % 2) my += Y[k];
      else mx += Y[k];
    }
    for (let k = 0; k < Y.length; k++) Y[k] -= (k % 2 ? my : mx) / n;
  }
  const last = frames[frames.length - 1];
  return { frames, points: last.points, kl: last.kl };
}

/** The indices of the k closest other points of each point. */
const closestOf = (points: number[][], k: number): number[][] =>
  points.map((p, i) => points.map((q, j) => [square(p, q), j]).filter(([, j]) => j !== i).sort((a, b) => a[0] - b[0]).slice(0, k).map(([, j]) => j));

/** Share of the k nearest neighbours of each point that are still among its k nearest on the map. */
export function neighboursKept(rows: number[][], map: number[][], k: number): number {
  const before = closestOf(rows, k);
  const after = closestOf(map, k);
  return before.reduce((t, near, i) => t + near.filter((j) => after[i].includes(j)).length, 0) / (k * rows.length);
}

const centres = (points: number[][], truth: number[]): number[][] =>
  Array.from({ length: Math.max(...truth) + 1 }, (_, g) => {
    const own = points.filter((_, i) => truth[i] === g);
    return own[0].map((_, a) => own.reduce((t, p) => t + p[a], 0) / own.length);
  });

const ranks = (v: number[]) => {
  const order = v.map((_, i) => i).sort((a, b) => v[a] - v[b]);
  const rank = v.map(() => 0);
  order.forEach((i, r) => { rank[i] = r; });
  return rank;
};

/** Rank correlation between the distances separating the group centres before and on the map. */
export function orderKept(rows: number[][], map: number[][], truth: number[]): number {
  const gaps = (points: number[][]) => {
    const c = centres(points, truth);
    return c.flatMap((p, i) => c.slice(i + 1).map((q) => Math.sqrt(square(p, q))));
  };
  const a = ranks(gaps(rows));
  const b = ranks(gaps(map));
  const mean = (a.length - 1) / 2;
  const dot = (x: number[], y: number[]) => x.reduce((t, v, i) => t + (v - mean) * (y[i] - mean), 0);
  return dot(a, b) / dot(a, a);
}

/** Observations and, for each, the group it was drawn from. */
export type Cloud = { points: number[][]; truth: number[] };

const around = (rng: () => number, centre: number[], sd: number) => centre.map((v) => v + sd * gaussian(rng));

function drawn(rng: () => number, centres: number[][], per: number, sd = 1): Cloud {
  return {
    points: centres.flatMap((c) => Array.from({ length: per }, () => around(rng, c, sd))),
    truth: centres.flatMap((_, g) => Array<number>(per).fill(g)),
  };
}

/** Round groups of unit spread, their centres drawn at random in a space of many dimensions. */
export function spaceGroups(seed: number, groups: number, dimensions: number, per: number, apart = 2.5): Cloud {
  const rng = createRng(seed);
  const places = Array.from({ length: groups }, () => around(rng, Array<number>(dimensions).fill(0), apart));
  return drawn(rng, places, per);
}

/** Groups strung along a straight line in ten dimensions, evenly spaced: the first is farthest from the last. */
export function chainedGroups(seed = 3, per = 30, spacing = 6): Cloud {
  const rng = createRng(seed);
  const places = Array.from({ length: 5 }, (_, g) => Array<number>(10).fill((g * spacing) / Math.sqrt(10)));
  return drawn(rng, places, per);
}

/** A ball inside a hollow sphere, in three dimensions: no flat shadow can pull them apart. */
export function ballInShell(seed = 2): Cloud {
  const rng = createRng(seed);
  const ball = Array.from({ length: 60 }, () => around(rng, [0, 0, 0], 0.12));
  const shell = Array.from({ length: 120 }, () => {
    const v = around(rng, [0, 0, 0], 1);
    const length = dmath.hypot(...v);
    return around(rng, v.map((x) => x / length), 0.03);
  });
  return { points: [...ball, ...shell], truth: [...ball.map(() => 0), ...shell.map(() => 1)] };
}

/** A tight group, a loose one and three lonely observations, on the unit square. */
export function unevenPlane(seed = 6): Cloud {
  const rng = createRng(seed);
  const clamp = (v: number) => Math.max(0.02, Math.min(0.98, v));
  const tight = drawn(rng, [[0.28, 0.68]], 30, 0.035).points;
  const loose = drawn(rng, [[0.68, 0.38]], 24, 0.1).points;
  const lonely = [[0.88, 0.9], [0.12, 0.14], [0.47, 0.88]];
  return {
    points: [...tight, ...loose, ...lonely].map((p) => p.map(clamp)),
    truth: [...tight.map(() => 0), ...loose.map(() => 1), ...lonely.map(() => 2)],
  };
}

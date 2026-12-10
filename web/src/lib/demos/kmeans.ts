// k-means (séance 6): Lloyd's algorithm step by step, random starts, the
// 2-D clouds that break it, and 49 simulated industries.

import { createRng, gaussian } from "../rng";
import { covariance, symmetricEigen } from "./pca";
import { tr } from "../i18n";
import { dmath } from "../dmath";

export type Pt = number[];

const square = (a: Pt, b: Pt) => a.reduce((t, v, i) => t + dmath.pow(v - b[i], 2), 0);

export function nearest(point: Pt, centres: Pt[]): number {
  let best = 0;
  let least = Infinity;
  centres.forEach((c, k) => {
    const d = square(point, c);
    if (d < least) {
      least = d;
      best = k;
    }
  });
  return best;
}

export const assign = (points: Pt[], centres: Pt[]): number[] => points.map((p) => nearest(p, centres));

/** Each centre at the average of its points; a centre without points stays put. */
export function moveCentres(points: Pt[], labels: number[], centres: Pt[]): Pt[] {
  const sums = centres.map((c) => c.map(() => 0));
  const counts = centres.map(() => 0);
  points.forEach((p, i) => {
    counts[labels[i]]++;
    p.forEach((v, j) => { sums[labels[i]][j] += v; });
  });
  return centres.map((c, k) => (counts[k] > 0 ? sums[k].map((v) => v / counts[k]) : c));
}

export const wcss = (points: Pt[], labels: number[], centres: Pt[]): number =>
  points.reduce((t, p, i) => t + square(p, centres[labels[i]]), 0);

export type Frame = {
  phase: "start" | "assign" | "move";
  round: number;
  centres: Pt[];
  labels: number[] | null;
  wcss: number | null;
};

export type Run = { frames: Frame[]; centres: Pt[]; labels: number[]; wcss: number; rounds: number };

/** Alternates assignment and centre moves until no point changes group. */
export function lloyd(points: Pt[], start: Pt[], max = 60): Run {
  let centres = start.map((c) => [...c]);
  let labels: number[] | null = null;
  const frames: Frame[] = [{ phase: "start", round: 0, centres, labels, wcss: null }];
  let round = 0;
  while (round < max) {
    const next = assign(points, centres);
    if (labels && next.every((l, i) => l === labels![i])) break;
    round++;
    labels = next;
    frames.push({ phase: "assign", round, centres, labels, wcss: wcss(points, labels, centres) });
    centres = moveCentres(points, labels, centres);
    frames.push({ phase: "move", round, centres, labels, wcss: wcss(points, labels, centres) });
  }
  const final = labels ?? assign(points, centres);
  return { frames, centres, labels: final, wcss: wcss(points, final, centres), rounds: round };
}

/** k distinct observations drawn as starting centres. */
export function randomStart(points: Pt[], k: number, seed: number): Pt[] {
  const rng = createRng(seed * 7919 + k);
  const order = points.map((_, i) => i);
  for (let i = 0; i < k; i++) {
    const j = i + Math.floor(rng() * (order.length - i));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.slice(0, k).map((i) => [...points[i]]);
}

/** One run per seed 1…runs. */
export const manyStarts = (points: Pt[], k: number, runs: number): Run[] =>
  Array.from({ length: runs }, (_, i) => lloyd(points, randomStart(points, k, i + 1)));

export const best = (runs: Run[]): Run => runs.reduce((a, b) => (b.wcss < a.wcss ? b : a));

/** What one start is worth beside the best of `runs` random starts, in a sentence. `wcss` is null until points are assigned. */
export function startReading(wcss: number | null, finished: boolean, top: number, runs: number): string {
  if (wcss === null) return tr("Les points ne sont pas encore répartis.", "The points are not yet assigned.");
  if (!finished) return tr("En cours : l’algorithme n’a pas fini.", "In progress: the algorithm has not finished.");
  if (Math.abs(wcss - top) <= 1e-6 * Math.max(1, top)) return tr(`Aussi bien que le meilleur de ${runs} départs.`, `As good as the best of ${runs} starts.`);
  if (wcss > top) return tr(`Moins bon que le meilleur de ${runs} départs : un autre départ ferait mieux.`, `Worse than the best of ${runs} starts: another start would do better.`);
  return tr(`Mieux que le meilleur de ${runs} départs tirés au hasard.`, `Better than the best of ${runs} random starts.`);
}

/**
 * Share of points whose group matches the true one, under the best one-to-one
 * naming of the groups.
 */
export function agreement(labels: number[], truth: number[]): number {
  const groups = Math.max(...labels, ...truth) + 1;
  const table = Array.from({ length: groups }, () => Array<number>(groups).fill(0));
  labels.forEach((l, i) => { table[l][truth[i]]++; });
  const memo = new Map<number, number>();
  const match = (row: number, used: number): number => {
    if (row === groups) return 0;
    const known = memo.get(used);
    if (known !== undefined) return known;
    let top = 0;
    for (let c = 0; c < groups; c++) if (!(used & (1 << c))) top = Math.max(top, table[row][c] + match(row + 1, used | (1 << c)));
    memo.set(used, top);
    return top;
  };
  return match(0, 0) / labels.length;
}

// Clouds in the unit square

export type Cloud = { points: Pt[]; truth: number[] };

type Blob = { at: [number, number]; spread: [number, number]; n: number };

function cloud(seed: number, blobs: Blob[]): Cloud {
  const rng = createRng(seed);
  const clamp = (v: number) => Math.max(0.02, Math.min(0.98, v));
  const points: Pt[] = [];
  const truth: number[] = [];
  blobs.forEach((blob, k) => {
    for (let i = 0; i < blob.n; i++) {
      points.push([clamp(blob.at[0] + blob.spread[0] * gaussian(rng)), clamp(blob.at[1] + blob.spread[1] * gaussian(rng))]);
      truth.push(k);
    }
  });
  return { points, truth };
}

export const roundGroups = (seed: number): Cloud => cloud(seed, [
  { at: [0.24, 0.3], spread: [0.075, 0.075], n: 45 },
  { at: [0.74, 0.28], spread: [0.075, 0.075], n: 45 },
  { at: [0.5, 0.76], spread: [0.075, 0.075], n: 45 },
]);

export const longGroups = (seed: number): Cloud => cloud(seed, [
  { at: [0.5, 0.34], spread: [0.23, 0.025], n: 70 },
  { at: [0.5, 0.66], spread: [0.23, 0.025], n: 70 },
]);

export const unequalGroups = (seed: number): Cloud => cloud(seed, [
  { at: [0.4, 0.5], spread: [0.13, 0.13], n: 150 },
  { at: [0.84, 0.5], spread: [0.03, 0.03], n: 15 },
]);

/** Two neighbouring groups and one observation far from everything (its own truth group: the first). */
export function strayPoint(seed: number): Cloud {
  const two = cloud(seed, [
    { at: [0.14, 0.18], spread: [0.04, 0.04], n: 20 },
    { at: [0.38, 0.18], spread: [0.04, 0.04], n: 20 },
  ]);
  return { points: [...two.points, [0.97, 0.96]], truth: [...two.truth, 1] };
}

// Industries

export type Industries = {
  names: string[];
  truth: number[];
  families: string[];
  /** Standardized monthly return series, one per industry. */
  series: number[][];
};

/** Size, loading on the market and on the family's own factor. */
const FAMILIES = [
  { name: tr("Divers", "Misc"), n: 30, market: 0.72, own: 0.3 },
  { name: tr("Techno", "Tech"), n: 7, market: 0.72, own: 0.48 },
  { name: tr("Conso. de base", "Staples"), n: 6, market: 0.64, own: 0.5 },
  { name: tr("Santé", "Health"), n: 3, market: 0.64, own: 0.53 },
  { name: tr("Énergie", "Energy"), n: 2, market: 0.52, own: 0.7 },
  { name: tr("Or", "Gold"), n: 1, market: 0.14, own: 0.3 },
];

/** 49 simulated industries: a market factor, a factor per family and their own noise. */
export function industries(seed = 7, months = 687): Industries {
  const rng = createRng(seed);
  const market = Array.from({ length: months }, () => gaussian(rng));
  const own = FAMILIES.map(() => Array.from({ length: months }, () => gaussian(rng)));
  const names: string[] = [];
  const truth: number[] = [];
  const series: number[][] = [];
  FAMILIES.forEach((family, f) => {
    for (let i = 0; i < family.n; i++) {
      const m = Math.min(0.85, family.market * (0.85 + 0.3 * rng()));
      const o = family.own * (0.85 + 0.3 * rng());
      const noise = Math.sqrt(Math.max(0.05, 1 - m * m - o * o));
      const raw = market.map((v, t) => m * v + o * own[f][t] + noise * gaussian(rng));
      const mean = raw.reduce((t, v) => t + v, 0) / months;
      const sd = Math.sqrt(raw.reduce((t, v) => t + dmath.pow(v - mean, 2), 0) / (months - 1));
      series.push(raw.map((v) => (v - mean) / sd));
      names.push(family.n === 1 ? family.name : `${family.name} ${i + 1}`);
      truth.push(f);
    }
  });
  return { names, truth, families: FAMILIES.map((f) => f.name), series };
}

/**
 * The same points in as many coordinates as there are series: distances are
 * unchanged, and the first two coordinates are the first two components.
 */
export function compact(series: number[][]): Pt[] {
  const n = series.length;
  const means = series[0].map((_, t) => series.reduce((s, row) => s + row[t], 0) / n);
  const centred = series.map((row) => row.map((v, t) => v - means[t]));
  const gram = centred.map((a) => centred.map((b) => a.reduce((s, v, t) => s + v * b[t], 0)));
  const { values, vectors } = symmetricEigen(gram);
  return series.map((_, i) => values.map((value, k) => Math.sqrt(Math.max(0, value)) * vectors[k][i]));
}

/** Average correlation of pairs of series inside a group, and across groups. */
export function correlationSplit(series: number[][], labels: number[]): { within: number; between: number } {
  const { cov } = covariance(series[0].map((_, t) => series.map((s) => s[t])));
  const sums = { within: [0, 0], between: [0, 0] };
  for (let i = 0; i < series.length; i++) {
    for (let j = i + 1; j < series.length; j++) {
      const side = labels[i] === labels[j] ? sums.within : sums.between;
      side[0] += cov[i][j] / Math.sqrt(cov[i][i] * cov[j][j]);
      side[1]++;
    }
  }
  return { within: sums.within[1] ? sums.within[0] / sums.within[1] : NaN, between: sums.between[1] ? sums.between[0] / sums.between[1] : NaN };
}

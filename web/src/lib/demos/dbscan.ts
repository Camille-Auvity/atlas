import { createRng, gaussian } from "../rng";
import { dmath } from "../dmath";

// DBSCAN (Ester and others, 1996; beyond the course slides): a group is a region
// where observations are dense. A point with enough neighbours within a radius
// is at the core of a group, which spreads from core point to core point; a
// point merely within reach of a core point is on the border; the rest is noise.

const square = (p: number[], q: number[]) => p.reduce((t, v, i) => t + dmath.pow(v - q[i], 2), 0);

/** The points within the radius of the i-th one, itself included. */
export const neighbours = (points: number[][], i: number, eps: number): number[] =>
  points.flatMap((q, j) => (square(points[i], q) <= eps * eps * (1 + 1e-12) ? [j] : []));

export type Kind = "core" | "border" | "noise";

export type Dbscan = {
  /** The group of every point, −1 for noise. */
  labels: number[];
  kinds: Kind[];
  /** The points, in the order they join a group. */
  order: number[];
};

export function dbscan(points: number[][], eps: number, minPts: number): Dbscan {
  const near = points.map((_, i) => neighbours(points, i, eps));
  const core = near.map((n) => n.length >= minPts);
  const labels = points.map(() => -1);
  const order: number[] = [];
  let groups = 0;
  const join = (i: number, group: number) => {
    labels[i] = group;
    order.push(i);
  };
  for (let seed = 0; seed < points.length; seed++) {
    if (!core[seed] || labels[seed] >= 0) continue;
    const group = groups++;
    join(seed, group);
    const waiting = [seed];
    for (let at = 0; at < waiting.length; at++) {
      for (const j of near[waiting[at]]) {
        if (labels[j] >= 0) continue;
        join(j, group);
        if (core[j]) waiting.push(j);
      }
    }
  }
  const kinds = labels.map((l, i): Kind => (core[i] ? "core" : l >= 0 ? "border" : "noise"));
  return { labels, kinds, order };
}

/** For every point, the distance to its k-th closest point (itself the first), from the smallest to the largest. */
export const kDistances = (points: number[][], k: number): number[] =>
  points.map((p) => Math.sqrt(points.map((q) => square(p, q)).sort((a, b) => a - b)[k - 1])).sort((a, b) => a - b);

/**
 * Share of the points of a true group that are rightly grouped: each true group
 * takes one group found, no group twice, in the way that counts the most. Noise
 * is no group; a point whose truth is −1 belongs to none and is not counted.
 */
export function scored(labels: number[], truth: number[]): number {
  const groups = Math.max(...truth) + 1;
  const counts = Array.from({ length: groups }, () => new Map<number, number>());
  let total = 0;
  truth.forEach((t, i) => {
    if (t < 0) return;
    total++;
    if (labels[i] >= 0) counts[t].set(labels[i], (counts[t].get(labels[i]) ?? 0) + 1);
  });
  const taken = new Set<number>();
  const most = (t: number): number => {
    if (t === groups) return 0;
    let top = most(t + 1);
    for (const [label, n] of counts[t]) {
      if (taken.has(label)) continue;
      taken.add(label);
      top = Math.max(top, n + most(t + 1));
      taken.delete(label);
    }
    return top;
  };
  return most(0) / total;
}

/** `truth` is −1 for a point that belongs to no group. */
export type Cloud = { points: number[][]; truth: number[] };

function inside(draw: () => number[]): number[] {
  for (;;) {
    const p = draw();
    if (p.every((v) => v >= 0 && v <= 1)) return p;
  }
}

type Shape = { n: number; draw: (rng: () => number) => number[] };

function cloud(seed: number, shapes: Shape[], loose = 0): Cloud {
  const rng = createRng(seed);
  const points = shapes.flatMap((s) => Array.from({ length: s.n }, () => inside(() => s.draw(rng))));
  const truth = shapes.flatMap((s, k) => Array<number>(s.n).fill(k));
  for (let i = 0; i < loose; i++) {
    points.push([0.03 + 0.94 * rng(), 0.03 + 0.94 * rng()]);
    truth.push(-1);
  }
  return { points, truth };
}

const blob = (x: number, y: number, sx: number, sy = sx) => (rng: () => number) => [x + sx * gaussian(rng), y + sy * gaussian(rng)];

const arc = (x: number, y: number, radius: number, from: number, to: number, jitter: number) => (rng: () => number) => {
  const angle = from + (to - from) * rng();
  return [x + radius * dmath.cos(angle) + jitter * gaussian(rng), y + radius * dmath.sin(angle) + jitter * gaussian(rng)];
};

/** Two interlocking crescents. */
export const crescents = (seed = 1): Cloud => cloud(seed, [
  { n: 90, draw: arc(0.38, 0.44, 0.24, 0, Math.PI, 0.018) },
  { n: 90, draw: arc(0.62, 0.56, 0.24, Math.PI, 2 * Math.PI, 0.018) },
]);

/** A disk inside a ring. */
export const rings = (seed = 2): Cloud => cloud(seed, [
  { n: 60, draw: blob(0.5, 0.5, 0.04) },
  { n: 130, draw: arc(0.5, 0.5, 0.34, 0, 2 * Math.PI, 0.016) },
]);

/** Two tight groups side by side, and a loose one. */
export const threeDensities = (seed = 8): Cloud => cloud(seed, [
  { n: 70, draw: blob(0.16, 0.22, 0.025) },
  { n: 70, draw: blob(0.31, 0.22, 0.025) },
  { n: 60, draw: blob(0.68, 0.66, 0.12) },
]);

/** Two groups in a haze of observations that belong to neither. */
export const twoInNoise = (seed = 4): Cloud => cloud(seed, [
  { n: 70, draw: blob(0.29, 0.5, 0.055) },
  { n: 70, draw: blob(0.71, 0.5, 0.055) },
], 55);

/** A few observations, few enough to be looked at one by one. */
export const handful = (seed = 12): Cloud => cloud(seed, [
  { n: 32, draw: blob(0.3, 0.6, 0.065) },
  { n: 32, draw: blob(0.7, 0.38, 0.065) },
], 14);

const ODD = [[0.1, 0.86], [0.18, 0.7], [0.88, 0.9], [0.93, 0.66], [0.9, 0.14], [0.74, 0.07], [0.08, 0.12], [0.5, 0.93], [0.06, 0.45], [0.95, 0.42]];

/** Ordinary days, two measures that move together, and ten days that look like none of them. */
export function anomalies(seed = 5): Cloud {
  const usual = cloud(seed, [{ n: 220, draw: (rng) => {
    const a = gaussian(rng);
    return [0.5 + 0.085 * a, 0.47 + 0.055 * a + 0.055 * gaussian(rng)];
  } }]);
  return { points: [...usual.points, ...ODD], truth: [...usual.truth, ...ODD.map(() => -1)] };
}

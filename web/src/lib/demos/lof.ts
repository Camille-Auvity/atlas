import { dmath } from "../dmath";
import { createRng, gaussian } from "../rng";
import { auc, flagTop, hitsAtK } from "./isolation";
import type { Row } from "./cart";

// Local outlier factor (Breunig, Kriegel, Ng and Sander, 2000): a point is an outlier if it is much less dense than its
// own neighbours, whatever the density of the rest of the data. The density of a point is the inverse of the mean
// "reachability distance" to its k nearest neighbours: the distance to a neighbour, but never less than that
// neighbour's own k-distance, which smooths the density out. The factor is the mean density of the neighbours over
// the density of the point: about 1 for a point like its neighbours, well above 1 for a point in a sparser place.

export type Neighbours = {
  /** For every point, the others from the nearest to the farthest. */
  order: number[][];
  /** The distance from every point to every other one. */
  dist: number[][];
};

const euclid = (p: number[], q: number[]) => dmath.hypot(...p.map((v, i) => v - q[i]));

/** The distance between every pair of points, and each point's neighbours in order (itself left out). */
export function neighboursOf(points: number[][]): Neighbours {
  const dist = points.map((p) => points.map((q) => euclid(p, q)));
  const order = dist.map((row, i) => row.map((_, j) => j).filter((j) => j !== i).sort((a, b) => row[a] - row[b] || a - b));
  return { order, dist };
}

/** The distance from a point to its k-th nearest neighbour. */
export const kDistance = (nb: Neighbours, i: number, k: number): number => nb.dist[i][nb.order[i][k - 1]];

export type Lof = {
  k: number;
  /** The k-distance of every point. */
  kdist: number[];
  /** The local reachability density of every point. */
  density: number[];
  /** The local outlier factor of every point. */
  factor: number[];
};

/** The reachability distance from a to b: the distance, but never less than b's own k-distance. */
export const reach = (nb: Neighbours, a: number, b: number, k: number): number => Math.max(kDistance(nb, b, k), nb.dist[a][b]);

export function lof(nb: Neighbours, k: number): Lof {
  const n = nb.order.length;
  const size = Math.min(k, n - 1);
  const kdist = nb.order.map((_, i) => kDistance(nb, i, size));
  const density = nb.order.map((near, a) => {
    const sum = near.slice(0, size).reduce((s, b) => s + Math.max(kdist[b], nb.dist[a][b]), 0);
    return size / Math.max(sum, 1e-12);
  });
  const factor = nb.order.map((near, a) => near.slice(0, size).reduce((s, b) => s + density[b], 0) / size / density[a]);
  return { k: size, kdist, density, factor };
}

/** The factor and the k-distance of a point that is not in the data, against the data. */
export function lofOfNew(points: number[][], model: Lof, q: number[]): { factor: number; kdist: number } {
  const d = points.map((p) => euclid(p, q));
  const near = d.map((_, j) => j).sort((a, b) => d[a] - d[b] || a - b).slice(0, model.k);
  const sum = near.reduce((s, b) => s + Math.max(model.kdist[b], d[b]), 0);
  const density = model.k / Math.max(sum, 1e-12);
  return { factor: near.reduce((s, b) => s + model.density[b], 0) / model.k / density, kdist: d[near[model.k - 1]] };
}

/** The score of every point by the plain distance to its k-th neighbour (the global rule that LOF improves on), or by LOF. */
export type Method = "distance" | "lof";
export const scoresBy = (nb: Neighbours, k: number, method: Method): number[] => (method === "lof" ? lof(nb, k).factor : nb.order.map((_, i) => kDistance(nb, i, Math.min(k, nb.order.length - 1))));

/** The AUC of the scores by k, for k = 1..max. */
export const aucByK = (nb: Neighbours, anomalies: boolean[], method: Method, max: number): number[] =>
  Array.from({ length: max }, (_, i) => auc(scoresBy(nb, i + 1, method), anomalies));

export { auc, flagTop, hitsAtK };

// ——— Three worlds of unlabelled points in the unit square, with the anomalies the simulation planted ———

export type World = "round" | "densities" | "group";
export const WORLDS: World[] = ["round", "densities", "group"];
export const LOF_DATA = { seed: 7, anomalies: { round: 10, densities: 10, group: 10 } as Record<World, number> };

const clamp = (v: number) => Math.min(0.99, Math.max(0.01, v));

/** `y` is 1 for the planted anomalies; a real analyst would not have that column. */
export function sampleWorld(world: World, seed: number = LOF_DATA.seed): Row[] {
  const rng = createRng(seed);
  const rows: Row[] = [];
  const blob = (x: number, y: number, sd: number): number[] => [clamp(x + sd * gaussian(rng)), clamp(y + sd * gaussian(rng))];
  const add = (p: number[], y: 0 | 1) => rows.push({ x: p, y });
  if (world === "round") {
    for (let i = 0; i < 200; i++) add(blob(0.5, 0.5, 0.09), 0);
    for (let i = 0; i < 10; i++) {
      let p: number[];
      do p = [0.04 + 0.92 * rng(), 0.04 + 0.92 * rng()];
      while (euclid(p, [0.5, 0.5]) < 0.3);
      add(p, 1);
    }
  } else if (world === "densities") {
    for (let i = 0; i < 150; i++) add(blob(0.27, 0.5, 0.025), 0);
    for (let i = 0; i < 100; i++) add(blob(0.7, 0.5, 0.1), 0);
    // Close to the tight group, and far too far from it: ordinary for the loose group, anomalous for this one.
    for (let i = 0; i < 10; i++) {
      const angle = (2 * Math.PI * (i + 0.5)) / 10;
      const radius = 0.115 + 0.03 * rng();
      add([clamp(0.27 + radius * dmath.cos(angle)), clamp(0.5 + radius * dmath.sin(angle))], 1);
    }
  } else {
    for (let i = 0; i < 200; i++) add(blob(0.5, 0.55, 0.08), 0);
    // A tight little group, and a few scattered ones.
    for (let i = 0; i < 6; i++) add(blob(0.5, 0.12, 0.008), 1);
    for (let i = 0; i < 4; i++) add([i < 2 ? 0.1 + 0.05 * rng() : 0.85 + 0.05 * rng(), i % 2 === 0 ? 0.9 : 0.15 + 0.05 * rng()], 1);
  }
  for (let i = rows.length - 1; i > 0; i--) {
    const k = Math.floor(rng() * (i + 1));
    [rows[i], rows[k]] = [rows[k], rows[i]];
  }
  return rows;
}

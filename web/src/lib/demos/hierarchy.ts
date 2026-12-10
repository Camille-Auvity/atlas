import { tr } from "../i18n";
import { createRng, gaussian } from "../rng";
import { agreement } from "./kmeans";
import { dmath } from "../dmath";

// Hierarchical clustering (beyond the course slides): every observation starts
// alone, and the two closest groups are merged, again and again, until one is
// left. The record of the merges is a tree; cutting it gives as many groups as
// wanted, without choosing their number beforehand.

export const LINKAGES = ["single", "complete", "average", "ward"] as const;
export type Linkage = (typeof LINKAGES)[number];

/** Leaves are numbered 0 to n − 1; the group born of the i-th merge is n + i. */
export type Merge = { a: number; b: number; height: number; size: number };

const between = (p: number[], q: number[]) => Math.sqrt(p.reduce((t, v, i) => t + dmath.pow(v - q[i], 2), 0));
export const distances = (points: number[][]): number[][] => points.map((p) => points.map((q) => between(p, q)));

/** The distance from a third group to the two just merged, from the three distances known (Lance and Williams). */
const UPDATE: Record<Linkage, (ac: number, bc: number, ab: number, na: number, nb: number, nc: number) => number> = {
  single: (ac, bc) => Math.min(ac, bc),
  complete: (ac, bc) => Math.max(ac, bc),
  average: (ac, bc, _, na, nb) => (na * ac + nb * bc) / (na + nb),
  ward: (ac, bc, ab, na, nb, nc) => Math.sqrt(Math.max(0, (na + nc) * ac * ac + (nb + nc) * bc * bc - nc * ab * ab) / (na + nb + nc)),
};

export function agglomerate(d: number[][], linkage: Linkage): Merge[] {
  const n = d.length;
  // One slot per group still alive; a merged pair takes the first of its two slots.
  const gap = d.map((row) => [...row]);
  const id = d.map((_, i) => i);
  const size = d.map(() => 1);
  const alive = d.map(() => true);
  const merges: Merge[] = [];
  for (let step = 0; step < n - 1; step++) {
    let best: [number, number, number] = [-1, -1, Infinity];
    for (let i = 0; i < n; i++) {
      if (!alive[i]) continue;
      for (let j = i + 1; j < n; j++) if (alive[j] && gap[i][j] < best[2]) best = [i, j, gap[i][j]];
    }
    const [i, j, height] = best;
    for (let k = 0; k < n; k++) {
      if (!alive[k] || k === i || k === j) continue;
      gap[i][k] = gap[k][i] = UPDATE[linkage](gap[i][k], gap[j][k], height, size[i], size[j], size[k]);
    }
    merges.push({ a: Math.min(id[i], id[j]), b: Math.max(id[i], id[j]), height, size: size[i] + size[j] });
    size[i] += size[j];
    id[i] = n + step;
    alive[j] = false;
  }
  return merges;
}

/** The leaves under a node. */
export function members(merges: Merge[], node: number): number[] {
  const n = merges.length + 1;
  return node < n ? [node] : [...members(merges, merges[node - n].a), ...members(merges, merges[node - n].b)];
}

export const leafOrder = (merges: Merge[]): number[] => members(merges, 2 * merges.length);

/** The group of every leaf once the tree is cut into k, the groups numbered as the leaves of the tree are read. */
export function cutInto(merges: Merge[], k: number): number[] {
  const n = merges.length + 1;
  const root = Array.from({ length: n }, (_, i) => i);
  merges.slice(0, n - k).forEach((_, i) => {
    for (const leaf of members(merges, n + i)) root[leaf] = n + i;
  });
  const seen: number[] = [];
  for (const leaf of leafOrder(merges)) if (!seen.includes(root[leaf])) seen.push(root[leaf]);
  return root.map((r) => seen.indexOf(r));
}

/** How many groups are left when only the merges up to a height are made. */
export const cutAt = (merges: Merge[], height: number): number => merges.length + 1 - merges.filter((m) => m.height <= height).length;

/**
 * A colour number for every leaf after the first `done` merges, none for a leaf
 * still alone. A group keeps its colour as it grows; of two groups that join,
 * the larger gives its own.
 */
export function mergeColours(merges: Merge[], done: number): (number | null)[] {
  const n = merges.length + 1;
  const colour: (number | null)[] = Array(2 * n - 1).fill(null);
  const size = (node: number) => (node < n ? 1 : merges[node - n].size);
  let used = 0;
  for (let i = 0; i < done; i++) {
    const { a, b } = merges[i];
    const [large, small] = size(b) > size(a) ? [b, a] : [a, b];
    colour[n + i] = colour[large] ?? colour[small] ?? used++;
  }
  const leaves: (number | null)[] = Array(n).fill(null);
  // Later groups hold the earlier ones: their colour is written last.
  for (let i = 0; i < done; i++) for (const leaf of members(merges, n + i)) leaves[leaf] = colour[n + i];
  return leaves;
}

/** sqrt(2 (1 − correlation)): the straight-line distance of the course between standardized series, per month. */
export function correlationDistance(series: number[][]): number[][] {
  const unit = series.map((s) => {
    const mean = s.reduce((a, b) => a + b, 0) / s.length;
    const centred = s.map((v) => v - mean);
    const norm = Math.sqrt(centred.reduce((a, v) => a + v * v, 0)) || 1;
    return centred.map((v) => v / norm);
  });
  return unit.map((a, i) => unit.map((b, j) => (i === j ? 0 : Math.sqrt(Math.max(0, 2 * (1 - a.reduce((t, v, k) => t + v * b[k], 0)))))));
}

export type Returns = { names: string[]; sectors: string[]; sector: number[]; series: number[][] };

const SECTORS = tr(["Banque", "Énergie", "Santé", "Techno"], ["Banking", "Energy", "Health", "Tech"]);
/** Daily volatility of each stock, in per cent: it hides nothing from a correlation. */
const VOLATILITY = [1.6, 2.1, 1.2, 1.9, 2.6, 1.4, 0.9, 1.1, 1.7, 2.2, 1.5, 2.8];

/** Daily returns of twelve stocks, three per sector: a market factor, a factor per sector and their own noise. */
export function sectorReturns(seed: number, days: number, market = 0.55, own = 0.5): Returns {
  const rng = createRng(seed);
  const common: number[][] = Array.from({ length: days }, () => Array.from({ length: SECTORS.length + 1 }, () => gaussian(rng)));
  const sector = VOLATILITY.map((_, i) => Math.floor(i / 3));
  const noise = Math.sqrt(1 - market * market - own * own);
  return {
    names: sector.map((s, i) => `${SECTORS[s]} ${"ABC"[i % 3]}`),
    sectors: SECTORS,
    sector,
    series: sector.map((s, i) => common.map((day) => VOLATILITY[i] * (market * day[0] + own * day[s + 1] + noise * gaussian(rng)))),
  };
}

/** Share of the points of a known group that are rightly grouped, under the best one-to-one naming of the groups. */
export function found(labels: number[], truth: number[]): number {
  const kept = truth.flatMap((t, i) => (t < 0 ? [] : [i]));
  return agreement(kept.map((i) => labels[i]), kept.map((i) => truth[i]));
}

/** `truth` is −1 for a point that belongs to neither group. */
export type Scatter = { points: number[][]; truth: number[] };

function twoGroups(seed: number, centres: number[][], spread: number, n: number, others: number[][]): Scatter {
  const rng = createRng(seed);
  const clamp = (v: number) => Math.max(0.02, Math.min(0.98, v));
  const points = centres.flatMap((c) => Array.from({ length: n }, () => c.map((v) => clamp(v + spread * gaussian(rng)))));
  return { points: [...points, ...others], truth: [...centres.flatMap((_, k) => Array<number>(n).fill(k)), ...others.map(() => -1)] };
}

/** Two round groups, and a thin trail of observations from one to the other. */
export const bridgedGroups = (seed = 5): Scatter => twoGroups(seed, [[0.22, 0.5], [0.78, 0.5]], 0.065, 35,
  [0.355, 0.405, 0.455, 0.5, 0.545, 0.595, 0.645].map((x, i) => [x, 0.5 + (i % 2 ? 0.012 : -0.012)]));

/** Two neighbouring groups, and three observations far from everything. */
export const strayGroups = (seed = 2): Scatter => twoGroups(seed, [[0.2, 0.24], [0.46, 0.24]], 0.045, 30,
  [[0.9, 0.93], [0.07, 0.94], [0.95, 0.35]]);

import { dmath } from "../dmath";
import { createRng, gaussian } from "../rng";
import { best, manyStarts } from "./kmeans";
import { fuzzyGraph, components } from "./umap";

// Spectral clustering (Shi and Malik, 2000; Ng, Jordan and Weiss, 2001; beyond
// the course slides): first a graph, in which every point is linked to its
// nearest neighbours, each link weighed on the point's own scale (the graph
// UMAP builds); then the groups are the pieces that are weakly linked to each
// other. Finding them is done on the eigenvectors of the graph's Laplacian,
// where k-means, which could not follow a curved group, finds them straight.

export type Cloud = { points: number[][]; truth: number[] };
export type Shape = "crescents" | "rings" | "blobs";
export const SHAPES: Shape[] = ["crescents", "rings", "blobs"];

/** The points shown: the crescents are drawn from a seed whose two arms the graph tells apart, as it does for most seeds with the right neighbours. */
export const SEEDS: Record<Shape, number> = { crescents: 2, rings: 1, blobs: 1 };

const clamp = (v: number) => Math.max(0.02, Math.min(0.98, v));

/** Two interlocking crescents, a disk inside a ring, or three round groups; `seed` moves the points, not the shape. */
export function sampleShape(shape: Shape, seed = SEEDS[shape]): Cloud {
  const rng = createRng(seed);
  const points: number[][] = [];
  const truth: number[] = [];
  const add = (p: number[], t: number) => { points.push([clamp(p[0]), clamp(p[1])]); truth.push(t); };
  const arc = (cx: number, cy: number, r: number, from: number, to: number, jitter: number): number[] => {
    const a = from + (to - from) * rng();
    return [cx + r * dmath.cos(a) + jitter * gaussian(rng), cy + r * dmath.sin(a) + jitter * gaussian(rng)];
  };
  if (shape === "crescents") {
    for (let i = 0; i < 90; i++) add(arc(0.38, 0.44, 0.24, 0, Math.PI, 0.025), 0);
    for (let i = 0; i < 90; i++) add(arc(0.62, 0.56, 0.24, Math.PI, 2 * Math.PI, 0.025), 1);
  } else if (shape === "rings") {
    for (let i = 0; i < 30; i++) add([0.5 + 0.045 * gaussian(rng), 0.5 + 0.045 * gaussian(rng)], 0);
    for (let i = 0; i < 70; i++) add(arc(0.5, 0.5, 0.33, 0, 2 * Math.PI, 0.016), 1);
  } else {
    const centres = [[0.24, 0.3], [0.74, 0.28], [0.5, 0.76]];
    centres.forEach((c, t) => { for (let i = 0; i < 40; i++) add([c[0] + 0.07 * gaussian(rng), c[1] + 0.07 * gaussian(rng)], t); });
  }
  return { points, truth };
}

/** The graph of the nearest neighbours (the point itself counted), as UMAP weighs it. */
export const graphOf = (points: number[][], neighbours: number): number[][] => fuzzyGraph(points, neighbours).weights;

/** The share of the weight of the links that join points of different true groups. */
export function crossShare(weights: number[][], truth: number[]): number {
  let cross = 0;
  let total = 0;
  weights.forEach((row, i) => row.forEach((w, j) => {
    if (j <= i) return;
    total += w;
    if (truth[i] !== truth[j]) cross += w;
  }));
  return total ? cross / total : 0;
}

/** The number of links (counted once) with a weight. */
export const linkCount = (weights: number[][]): number => weights.reduce((t, row, i) => t + row.filter((w, j) => j > i && w > 0).length, 0);

/** The normalised cut: for each group, the weight leaving it over its total weight, added up. Low when groups are tight inside and weakly linked outside. */
export function normalisedCut(weights: number[][], labels: number[]): number {
  const groups = Math.max(...labels) + 1;
  const volume = new Array<number>(groups).fill(0);
  const leaving = new Array<number>(groups).fill(0);
  weights.forEach((row, i) => row.forEach((w, j) => {
    volume[labels[i]] += w;
    if (labels[i] !== labels[j]) leaving[labels[i]] += w;
  }));
  return volume.reduce((t, v, g) => t + (v ? leaving[g] / v : 0), 0);
}

/** The Laplacian I − D^(−1/2) W D^(−1/2): zero for a value constant on a piece of the graph, and larger the faster a value changes along the links. */
export function laplacian(weights: number[][]): number[][] {
  const root = weights.map((row) => Math.sqrt(row.reduce((a, b) => a + b, 0)) || 1);
  return weights.map((row, i) => row.map((w, j) => (i === j ? 1 : 0) - w / (root[i] * root[j])));
}

/** The eigenvalues of a symmetric matrix from the smallest, with their eigenvectors (rows of `vectors`), by Jacobi's rotations. */
export function eigen(matrix: number[][]): { values: number[]; vectors: number[][] } {
  const n = matrix.length;
  const A = matrix.map((r) => [...r]);
  const V: number[][] = A.map((_, i) => A.map((__, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 30; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += A[p][q] * A[p][q];
    if (off < 1e-18) break;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-14) continue;
        const theta = (A[q][q] - A[p][p]) / (2 * A[p][q]);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < n; k++) {
          const akp = A[k][p];
          const akq = A[k][q];
          A[k][p] = c * akp - s * akq;
          A[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = A[p][k];
          const aqk = A[q][k];
          A[p][k] = c * apk - s * aqk;
          A[q][k] = s * apk + c * aqk;
        }
        for (let k = 0; k < n; k++) {
          const vkp = V[k][p];
          const vkq = V[k][q];
          V[k][p] = c * vkp - s * vkq;
          V[k][q] = s * vkp + c * vkq;
        }
      }
    }
  }
  const order = A.map((_, i) => i).sort((a, b) => A[a][a] - A[b][b] || a - b);
  return {
    values: order.map((i) => Math.max(0, A[i][i])),
    // Each vector's sign is fixed by its largest entry, which is made positive.
    vectors: order.map((i) => {
      const v = V.map((row) => row[i]);
      const top = v.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0);
      return top < 0 ? v.map((x) => -x) : v;
    }),
  };
}

/** How many groups the eigenvalues suggest: the rank before the largest jump among the first `look` ones. */
export function eigengap(values: number[], look = 8): number {
  let top = 0;
  let at = 1;
  for (let i = 0; i + 1 < Math.min(look, values.length); i++) {
    const jump = values[i + 1] - values[i];
    if (jump > top) { top = jump; at = i + 1; }
  }
  return at;
}

export type Analysis = {
  weights: number[][];
  /** The eigenvalues of the Laplacian, from the smallest. */
  values: number[];
  /** The eigenvectors, one per row, in the order of the eigenvalues. */
  vectors: number[][];
  /** The pieces of the graph, when it falls apart. */
  pieces: number;
};

/** The graph of `neighbours` neighbours and the eigen-decomposition of its Laplacian. */
export function analyse(points: number[][], neighbours: number): Analysis {
  const weights = graphOf(points, neighbours);
  const { values, vectors } = eigen(laplacian(weights));
  return { weights, values, vectors, pieces: Math.max(...components(weights)) + 1 };
}

/** For each point, its coordinates on the first k eigenvectors, brought to length 1 (Ng, Jordan and Weiss). */
export const embed = (vectors: number[][], k: number): number[][] =>
  vectors[0].map((_, i) => {
    const row = vectors.slice(0, k).map((v) => v[i]);
    const length = Math.sqrt(row.reduce((t, x) => t + x * x, 0)) || 1;
    return row.map((x) => x / length);
  });

/** The groups of spectral clustering in `k` groups: k-means, best of 12 starts, on the embedding. */
export const groupsOf = (embedding: number[][], k: number): number[] => best(manyStarts(embedding, k, 12)).labels;

export type Spectral = Analysis & { embedding: number[][]; labels: number[] };

/** Spectral clustering in `k` groups from a graph of `neighbours` neighbours. */
export function spectral(points: number[][], neighbours: number, k: number): Spectral {
  const analysis = analyse(points, neighbours);
  const embedding = embed(analysis.vectors, k);
  return { ...analysis, embedding, labels: groupsOf(embedding, k) };
}

/** k-means on the points themselves, best of 12 starts. */
export const plainKMeans = (points: number[][], k: number): number[] => best(manyStarts(points, k, 12)).labels;


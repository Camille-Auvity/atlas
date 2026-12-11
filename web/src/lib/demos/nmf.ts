import { createRng, gaussian } from "../rng";
import { pca, rebuild, symmetricEigen } from "./pca";

// Non-negative matrix factorisation (Lee and Seung, 1999; beyond the course
// slides): a table of non-negative numbers (images, counts) is written as the
// product of two non-negative tables, so that every row is a sum, never a
// difference, of a few parts. Factor analysis (Spearman, 1904) is its cousin
// from PCA's side: a few hidden factors, and noise that belongs to each variable.

export const SIDE = 6;
export const PIXELS = SIDE * SIDE;

const bar = (cells: number[]): number[] => Array.from({ length: PIXELS }, (_, i) => (cells.includes(i) ? 1 : 0));
const row = (r: number) => Array.from({ length: SIDE }, (_, c) => r * SIDE + c);
const col = (c: number) => Array.from({ length: SIDE }, (_, r) => r * SIDE + c);
/** The four parts every image is made of: two horizontal bars and two vertical ones, crossing in four pixels. */
export const PARTS: number[][] = [bar(row(1)), bar(row(4)), bar(col(1)), bar(col(4))];

/** Images made of some of the parts, each present or not and at its own strength, with a little noise: n × 36, no value negative. */
export function images(n = 150, seed = 1): number[][] {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => {
    let on = PARTS.map(() => (rng() < 0.5 ? 0.4 + 0.6 * rng() : 0));
    if (on.every((a) => a === 0)) on = on.map((_, k) => (k === Math.floor(rng() * PARTS.length) ? 0.4 + 0.6 * rng() : 0));
    return Array.from({ length: PIXELS }, (_, p) => Math.max(0, on.reduce((t, a, k) => t + a * PARTS[k][p], 0) + 0.04 * gaussian(rng)));
  });
}

export const dot = (a: number[], b: number[]) => a.reduce((t, v, i) => t + v * b[i], 0);
export const norm = (a: number[]) => Math.sqrt(dot(a, a));
export const cosine = (a: number[], b: number[]) => dot(a, b) / ((norm(a) * norm(b)) || 1);

const EPS = 1e-9;

export type Nmf = {
  /** n × r: how much of each part every row uses. */
  W: number[][];
  /** r × p: the parts. */
  H: number[][];
  /** The norm of what is left, over the norm of the table. */
  error: number;
};

/** The error of a factorisation, relative to the norm of the table. */
export function relativeError(V: number[][], W: number[][], H: number[][]): number {
  let miss = 0;
  let total = 0;
  V.forEach((v, i) => v.forEach((x, p) => {
    const fit = H.reduce((t, h, k) => t + W[i][k] * h[p], 0);
    miss += (x - fit) * (x - fit);
    total += x * x;
  }));
  return Math.sqrt(miss / (total || 1));
}

/** The multiplicative updates of Lee and Seung, from a seeded start, `rounds` times: each one keeps every number non-negative and never raises the error. */
export function nmf(V: number[][], r: number, rounds: number, seed = 1): Nmf {
  const n = V.length;
  const p = V[0].length;
  const mean = V.reduce((t, v) => t + v.reduce((a, b) => a + b, 0), 0) / (n * p);
  const rng = createRng(seed * 7919 + r);
  const start = Math.sqrt(mean / r);
  const W = Array.from({ length: n }, () => Array.from({ length: r }, () => start * (0.2 + rng())));
  const H = Array.from({ length: r }, () => Array.from({ length: p }, () => start * (0.2 + rng())));
  for (let round = 0; round < rounds; round++) {
    // H ← H ⊙ (WᵀV) / (WᵀW H)
    const WtW = Array.from({ length: r }, (_, a) => Array.from({ length: r }, (_, b) => W.reduce((t, w) => t + w[a] * w[b], 0)));
    for (let k = 0; k < r; k++) {
      for (let q = 0; q < p; q++) {
        const top = V.reduce((t, v, i) => t + W[i][k] * v[q], 0);
        const bottom = WtW[k].reduce((t, g, b) => t + g * H[b][q], 0);
        H[k][q] *= top / (bottom + EPS);
      }
    }
    // W ← W ⊙ (V Hᵀ) / (W H Hᵀ)
    const HHt = Array.from({ length: r }, (_, a) => Array.from({ length: r }, (_, b) => dot(H[a], H[b])));
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < r; k++) {
        const top = dot(V[i], H[k]);
        const bottom = HHt[k].reduce((t, g, b) => t + g * W[i][b], 0);
        W[i][k] *= top / (bottom + EPS);
      }
    }
  }
  return { W, H, error: relativeError(V, W, H) };
}

/** Each part with its largest value brought to 1, to be drawn. */
export const scaled = (H: number[][]): number[][] => H.map((h) => { const top = Math.max(...h.map(Math.abs)) || 1; return h.map((x) => x / top); });

/** How alike a component and the true part it resembles most are, from 0 to 1 (its cosine). */
export const closest = (component: number[], parts: number[][] = PARTS): { part: number; cosine: number } =>
  parts.reduce((best, part, k) => { const c = Math.abs(cosine(component, part)); return c > best.cosine ? { part: k, cosine: c } : best; }, { part: 0, cosine: -1 });

/** The share of the components that are one part, read cleanly: each close to a single true part, and no part read twice. */
export function readable(components: number[][], threshold = 0.9, parts: number[][] = PARTS): number {
  const taken = new Set<number>();
  let clean = 0;
  // The best matches first, so that a part read twice counts for the better of the two copies.
  const order = components.map((c, i) => ({ i, ...closest(c, parts) })).sort((a, b) => b.cosine - a.cosine);
  for (const m of order) {
    if (m.cosine >= threshold && !taken.has(m.part)) { taken.add(m.part); clean++; }
  }
  return clean / components.length;
}

/** The share of the true parts that some component reads cleanly. */
export function recovered(components: number[][], threshold = 0.9, parts: number[][] = PARTS): number {
  const found = new Set(components.map((c) => closest(c, parts)).filter((m) => m.cosine >= threshold).map((m) => m.part));
  return found.size / parts.length;
}

export type PcaFit = {
  /** The first r components, signed. */
  components: number[][];
  error: number;
  /** The share of the weight of the components that is negative. */
  negative: number;
};

/** PCA on the same table, with r components: the best reconstruction there is for r numbers per row, with values of both signs. */
export function pcaFit(V: number[][], r: number): PcaFit {
  const model = pca(V);
  const components = model.vectors.slice(0, r).map((v) => [...v]);
  let miss = 0;
  let total = 0;
  V.forEach((v) => {
    const fit = rebuild(model, v, r);
    v.forEach((x, q) => { miss += (x - fit[q]) * (x - fit[q]); total += x * x; });
  });
  const weight = components.reduce((t, c) => t + c.reduce((a, b) => a + Math.abs(b), 0), 0);
  const below = components.reduce((t, c) => t + c.reduce((a, b) => a + (b < 0 ? -b : 0), 0), 0);
  return { components, error: Math.sqrt(miss / (total || 1)), negative: weight ? below / weight : 0 };
}

export type Factor = { loadings: number[]; uniqueness: number[] };

/** One common factor of a correlation matrix, by iterated principal axes: the diagonal is replaced by what the factor explains of each variable, until it settles. */
export function factorAnalysis(R: number[][], rounds = 2000): Factor {
  const p = R.length;
  let shared = R.map((_, i) => 1 - 1 / (invertDiagonal(R)[i]));
  let loadings: number[] = shared.map(Math.sqrt);
  for (let round = 0; round < rounds; round++) {
    const reduced = R.map((r, i) => r.map((x, j) => (i === j ? shared[i] : x)));
    const { values, vectors } = symmetricEigen(reduced);
    const top = Math.sqrt(Math.max(values[0], 0));
    const next = vectors[0].map((v) => Math.abs(v) * top);
    const change = Math.max(...next.map((l, i) => Math.abs(l - loadings[i])));
    loadings = next;
    shared = loadings.map((l) => Math.min(1, l * l));
    if (change < 1e-12) break;
  }
  return { loadings, uniqueness: Array.from({ length: p }, (_, i) => R[i][i] - loadings[i] * loadings[i]) };
}

/** The diagonal of the inverse of a correlation matrix, by Gauss–Jordan elimination. */
function invertDiagonal(R: number[][]): number[] {
  const p = R.length;
  const a = R.map((r, i) => [...r, ...Array.from({ length: p }, (_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < p; c++) {
    let top = c;
    for (let r = c + 1; r < p; r++) if (Math.abs(a[r][c]) > Math.abs(a[top][c])) top = r;
    [a[c], a[top]] = [a[top], a[c]];
    const pivot = a[c][c];
    a[c] = a[c].map((x) => x / pivot);
    for (let r = 0; r < p; r++) if (r !== c) { const f = a[r][c]; a[r] = a[r].map((x, j) => x - f * a[c][j]); }
  }
  return a.map((r, i) => r[p + i]);
}

/** The correlation matrix of variables that follow a one-factor model with these loadings: λλᵀ, and 1 − λ² on the diagonal. */
export const oneFactor = (loadings: number[]): number[][] => loadings.map((a, i) => loadings.map((b, j) => (i === j ? 1 : a * b)));

/** The first principal component of a correlation matrix, as loadings (the eigenvector times the root of its eigenvalue). */
export function pcaLoadings(R: number[][]): number[] {
  const { values, vectors } = symmetricEigen(R);
  return vectors[0].map((v) => Math.abs(v) * Math.sqrt(values[0]));
}

// Principal component analysis (séance 6): a general symmetric eigen-solver,
// the two-rate cloud of the course and a simulated 30-maturity yield curve.

import { createRng, gaussian } from "../rng";
import { dmath } from "../dmath";

export type Eig = {
  /** Eigenvalues, largest first. */
  values: number[];
  /** vectors[k] is the unit eigenvector of values[k]. */
  vectors: number[][];
};

const dot = (a: number[], b: number[]) => a.reduce((t, v, i) => t + v * b[i], 0);

/** Eigen-decomposition of a symmetric matrix by cyclic Jacobi rotations. */
export function symmetricEigen(matrix: number[][]): Eig {
  const p = matrix.length;
  const a = matrix.map((row) => [...row]);
  const v: number[][] = a.map((_, i) => a.map((_, j) => (i === j ? 1 : 0)));
  const scale = Math.max(1e-300, ...a.map((row, i) => Math.abs(row[i])));
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0;
    for (let i = 0; i < p; i++) for (let j = i + 1; j < p; j++) off = Math.max(off, Math.abs(a[i][j]));
    if (off < 1e-12 * scale) break;
    for (let i = 0; i < p; i++) {
      for (let j = i + 1; j < p; j++) {
        if (Math.abs(a[i][j]) < 1e-14 * scale) continue;
        const theta = (a[j][j] - a[i][i]) / (2 * a[i][j]);
        const t = (theta >= 0 ? 1 : -1) / (Math.abs(theta) + dmath.hypot(theta, 1));
        const c = 1 / dmath.hypot(t, 1);
        const s = t * c;
        for (let k = 0; k < p; k++) {
          const x = a[k][i];
          const y = a[k][j];
          a[k][i] = c * x - s * y;
          a[k][j] = s * x + c * y;
        }
        for (let k = 0; k < p; k++) {
          const x = a[i][k];
          const y = a[j][k];
          a[i][k] = c * x - s * y;
          a[j][k] = s * x + c * y;
          const vx = v[k][i];
          const vy = v[k][j];
          v[k][i] = c * vx - s * vy;
          v[k][j] = s * vx + c * vy;
        }
      }
    }
  }
  const order = a.map((_, i) => i).sort((i, j) => a[j][j] - a[i][i]);
  return { values: order.map((i) => a[i][i]), vectors: order.map((i) => v.map((row) => row[i])) };
}

/** Column means and sample covariance of observations × variables. */
export function covariance(rows: number[][]): { mean: number[]; cov: number[][] } {
  const n = rows.length;
  const p = rows[0].length;
  const mean = Array.from({ length: p }, (_, j) => rows.reduce((t, r) => t + r[j], 0) / n);
  const cov = Array.from({ length: p }, () => Array<number>(p).fill(0));
  for (const row of rows) {
    const d = row.map((v, j) => v - mean[j]);
    for (let i = 0; i < p; i++) for (let j = i; j < p; j++) cov[i][j] += (d[i] * d[j]) / (n - 1);
  }
  for (let i = 0; i < p; i++) for (let j = 0; j < i; j++) cov[i][j] = cov[j][i];
  return { mean, cov };
}

export type Pca = Eig & { mean: number[]; shares: number[] };

export function pca(rows: number[][]): Pca {
  const { mean, cov } = covariance(rows);
  const eig = symmetricEigen(cov);
  const total = eig.values.reduce((t, v) => t + Math.max(0, v), 0);
  // A component is defined up to its sign: pick the one whose weights sum upwards.
  const vectors = eig.vectors.map((v, k) => {
    const lean = k === 1 ? v[v.length - 1] - v[0] : k === 2 ? v[Math.floor(v.length / 4)] : v.reduce((t, x) => t + x, 0);
    return lean < 0 ? v.map((x) => -x) : v;
  });
  return { mean, values: eig.values, vectors, shares: eig.values.map((v) => (total > 0 ? Math.max(0, v) / total : 0)) };
}

export const scoreOf = (model: Pca, row: number[], component: number): number =>
  dot(row.map((v, j) => v - model.mean[j]), model.vectors[component]);

/** The observation rebuilt from its first `k` scores. */
export function rebuild(model: Pca, row: number[], k: number): number[] {
  const out = [...model.mean];
  for (let c = 0; c < k; c++) {
    const z = scoreOf(model, row, c);
    model.vectors[c].forEach((w, j) => { out[j] += z * w; });
  }
  return out;
}

/** Mean absolute gap between the observations and their k-component versions. */
export function rebuildError(model: Pca, rows: number[][], k: number): number {
  let total = 0;
  for (const row of rows) {
    const back = rebuild(model, row, k);
    row.forEach((v, j) => { total += Math.abs(v - back[j]); });
  }
  return total / (rows.length * rows[0].length);
}

// Two rates

export type Point2 = [number, number];

/** The course's covariance of monthly changes of the 2-year and 10-year yields, in bp². */
export const TWO_RATES = { variance: 757, covariance: 586 };

/** Monthly changes (2 years, 10 years) whose sample covariance is exactly the course's. */
export function rateCloud(seed = 4, n = 120): Point2[] {
  const rng = createRng(seed);
  const raw = Array.from({ length: n }, () => [gaussian(rng), gaussian(rng)]);
  const { mean, cov } = covariance(raw);
  const l11 = Math.sqrt(cov[0][0]);
  const l21 = cov[1][0] / l11;
  const l22 = Math.sqrt(cov[1][1] - l21 * l21);
  const sd = Math.sqrt(TWO_RATES.variance);
  const r = TWO_RATES.covariance / TWO_RATES.variance;
  return raw.map(([a, b]) => {
    const u = (a - mean[0]) / l11;
    const w = (b - mean[1] - l21 * u) / l22;
    return [sd * u, sd * (r * u + Math.sqrt(1 - r * r) * w)];
  });
}

export type Plane = {
  mean: Point2; a: number; b: number; d: number;
  big: number; small: number;
  /** Direction of PC1, in degrees between 0 and 180. */
  angle: number;
  share: number;
};

/** Closed-form PCA of a cloud in the plane: Σ = [[a, b], [b, d]]. */
export function planePca(points: Point2[]): Plane {
  const { mean, cov } = covariance(points);
  const [a, b, d] = [cov[0][0], cov[0][1], cov[1][1]];
  const radius = dmath.hypot((a - d) / 2, b);
  const big = (a + d) / 2 + radius;
  const small = (a + d) / 2 - radius;
  const angle = ((dmath.atan2(2 * b, a - d) / 2) * 180) / Math.PI;
  return { mean: [mean[0], mean[1]], a, b, d, big, small, angle: (angle + 180) % 180, share: a + d > 0 ? big / (a + d) : 0 };
}

/** Variance of the scores along the direction (cos θ, sin θ): φᵀΣφ. */
export function varianceAlong(plane: { a: number; b: number; d: number }, degrees: number): number {
  const t = (degrees * Math.PI) / 180;
  const [c, s] = [dmath.cos(t), dmath.sin(t)];
  return c * c * plane.a + 2 * c * s * plane.b + s * s * plane.d;
}

/** Each coordinate centred and divided by its standard deviation. */
export function standardizePlane(points: Point2[]): Point2[] {
  const { mean, a, d } = planePca(points);
  return points.map(([x, y]) => [(x - mean[0]) / Math.sqrt(a), (y - mean[1]) / Math.sqrt(d)]);
}

// The yield curve

export const MATURITIES = Array.from({ length: 30 }, (_, i) => i + 1);

/** Orthonormal shapes of the three movements the simulation is built from. */
const SHAPES: number[][] = (() => {
  const raw = [
    MATURITIES.map((m) => 1 - 0.45 * dmath.exp(-(m - 1) / 2.5) - 0.006 * Math.max(0, m - 10)),
    MATURITIES.map((m) => 1 - 2.3 * dmath.exp(-(m - 1) / 7)),
    MATURITIES.map((m) => dmath.exp(-(dmath.pow((m - 9) / 7, 2))) - 0.35),
  ];
  const out: number[][] = [];
  for (const shape of raw) {
    let v = [...shape];
    for (const u of out) {
      const along = dot(v, u);
      v = v.map((x, j) => x - along * u[j]);
    }
    const length = Math.sqrt(dot(v, v));
    out.push(v.map((x) => x / length));
  }
  return out;
})();

/** Standard deviation of each movement's score, and of the maturity-by-maturity noise (bp). */
const SPREAD = [132, 42.5, 21];
const NOISE = 3.5;

/**
 * Monthly changes of 30 zero-coupon yields, in bp: three common movements plus
 * a little noise, sized like the course's figures. In the "new" era the yields
 * of the first years hardly move (policy rate stuck at zero) and the very long
 * end takes on a life of its own.
 */
export function yieldChanges(seed: number, n = 492, era: "usual" | "new" = "usual"): number[][] {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => {
    const z = SPREAD.map((s) => s * gaussian(rng));
    const longEnd = era === "new" ? 28 * gaussian(rng) : 0;
    return MATURITIES.map((m, j) => {
      const change = z.reduce((t, v, k) => t + v * SHAPES[k][j], 0) + NOISE * gaussian(rng);
      if (era === "usual") return change;
      return change * Math.min(1, 0.08 + Math.max(0, m - 3) / 6) + longEnd * Math.max(0, (m - 18) / 12);
    });
  });
}

/**
 * Yield levels (bp): the cumulated changes, pulled towards a curve that itself
 * drifts down by six points over the sample.
 */
export function yieldLevels(changes: number[][]): number[][] {
  const base = MATURITIES.map((m) => 850 + 170 * (1 - dmath.exp(-(m - 1) / 6)));
  const level = [...base];
  return changes.map((row, t) => {
    row.forEach((v, j) => {
      const target = base[j] - (600 * t) / changes.length;
      level[j] += v - 0.03 * (level[j] - target);
    });
    return [...level];
  });
}

export function correlation(x: number[], y: number[]): number {
  const { cov } = covariance(x.map((v, i) => [v, y[i]]));
  return cov[0][1] / Math.sqrt(cov[0][0] * cov[1][1]);
}

// PCA & k-means demos for the Session 6 fiche (unsupervised learning, yield
// curve / industries / regime detection). Every number here is computed
// live in TypeScript from the generated points — never a precomputed or
// hardcoded illustration (project rule: never fake a computation).

import { createRng, gaussian } from "../rng";
import { dmath } from "../dmath";

/**
 * A synthetic 2D point cloud for the PCA demo: `n` points with a tunable
 * `correlation` in `[0, 1]` between their two coordinates.
 *
 * `correlation = 1`: every point is placed exactly on the diagonal
 * `y = x` — a single underlying standard-normal draw `t ~ N(0,1)` (scaled
 * by 5 for a visible spread) gives `(x, y) = (t, t)`, plus a second,
 * independent gaussian "jitter" added *along the diagonal only* (i.e. the
 * same amount added to both `x` and `y`), so the cloud still spreads out
 * along the line without ever leaving it. `correlation = 0`: `x` and `y`
 * are drawn independently (two unrelated `gaussian` draws). In between,
 * `x` and `y` share a common factor weighted by `sqrt(correlation)` and
 * each carries its own independent noise weighted by
 * `sqrt(1 - correlation)` — the standard one-factor construction: with
 * `common`, `noiseX`, `noiseY` i.i.d. unit-variance, this gives
 * `Var(x) = Var(y) = correlation + (1 - correlation) = 1` and
 * `Cov(x, y) = correlation` exactly, so `Corr(x, y) = correlation` for the
 * whole `[0, 1]` range (weighting both terms by `correlation`/
 * `sqrt(1 - correlation^2)` instead would achieve `Corr(x, y) =
 * correlation^2`, not `correlation` — only right at the `0`/`1` endpoints).
 * Deterministic for a given `seed`.
 */
export function generateCorrelatedCloud(seed: number, n: number, correlation: number): Array<[number, number]> {
  const rng = createRng(seed);
  const scale = 5;
  const points: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const common = gaussian(rng);
    if (correlation >= 1) {
      // Every point exactly on y = x: a shared draw, plus jitter added
      // identically to both coordinates (never off the diagonal).
      const jitter = gaussian(rng) * scale;
      const base = common * scale + jitter;
      points.push([base, base]);
      continue;
    }
    const noiseX = gaussian(rng);
    const noiseY = gaussian(rng);
    const sharedWeight = Math.sqrt(correlation);
    const noiseWeight = Math.sqrt(1 - correlation);
    const x = (sharedWeight * common + noiseWeight * noiseX) * scale;
    const y = (sharedWeight * common + noiseWeight * noiseY) * scale;
    points.push([x, y]);
  }
  return points;
}

/**
 * Principal component of a 2D point cloud: mean, dominant (unit) eigenvector
 * of the 2x2 covariance matrix, and the share of variance it explains.
 *
 * A 2x2 symmetric matrix [[a, b], [b, d]] has a closed-form
 * eigendecomposition (no need for a generic solver): eigenvalues
 * `lambda = (a + d)/2 +- sqrt(((a - d)/2)^2 + b^2)`, and for the larger
 * eigenvalue `lambda1`, the eigenvector solves `(a - lambda1) vx + b vy = 0`
 * — unless both `a - lambda1` and `b` are ~0 (covariance already diagonal),
 * in which case the dominant axis is whichever of x/y has the larger
 * variance.
 */
export function principalComponent(
  points: Array<[number, number]>,
): { mean: [number, number]; direction: [number, number]; explainedVarianceRatio: number } {
  const n = points.length;
  let sumX = 0;
  let sumY = 0;
  for (const [x, y] of points) {
    sumX += x;
    sumY += y;
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let a = 0; // Var(x)
  let d = 0; // Var(y)
  let b = 0; // Cov(x, y)
  for (const [x, y] of points) {
    const dx = x - meanX;
    const dy = y - meanY;
    a += dx * dx;
    d += dy * dy;
    b += dx * dy;
  }
  a /= n;
  d /= n;
  b /= n;

  // lambda1 + lambda2 = trace exactly (trace is invariant under the
  // eigendecomposition), so explainedVarianceRatio = lambda1 / trace below
  // needs only the larger eigenvalue, never lambda2 itself.
  const trace = a + d;
  const diff = (a - d) / 2;
  const radius = Math.sqrt(diff * diff + b * b);
  const lambda1 = trace / 2 + radius;

  let vx: number;
  let vy: number;
  if (Math.abs(b) < 1e-12 && Math.abs(a - lambda1) < 1e-12) {
    // Covariance matrix already diagonal: pick the axis with more variance.
    vx = a >= d ? 1 : 0;
    vy = a >= d ? 0 : 1;
  } else {
    vx = b;
    vy = lambda1 - a;
  }
  const norm = Math.sqrt(vx * vx + vy * vy);
  const direction: [number, number] = norm > 0 ? [vx / norm, vy / norm] : [1, 0];

  const explainedVarianceRatio = trace > 0 ? lambda1 / trace : 0;

  return { mean: [meanX, meanY], direction, explainedVarianceRatio };
}

/**
 * Generate a synthetic 2D dataset of `clustersCount` round clusters for the
 * k-means demo: centres placed evenly around a circle of radius 20 centred
 * on the origin, each cluster drawing `pointsPerCluster` points with
 * standard deviation 1 (`gaussian`) around its centre.
 *
 * Output is grouped contiguously by cluster: the first `pointsPerCluster`
 * points belong to cluster 0, the next `pointsPerCluster` to cluster 1, etc.
 * Deterministic for a given `seed`.
 */
export function generateClusterDataset(
  seed: number,
  clustersCount: number,
  pointsPerCluster: number,
): Array<[number, number]> {
  const rng = createRng(seed);
  const radius = 20;
  const std = 1;
  const points: Array<[number, number]> = [];
  for (let c = 0; c < clustersCount; c++) {
    const angle = (2 * Math.PI * c) / clustersCount;
    const cx = radius * dmath.cos(angle);
    const cy = radius * dmath.sin(angle);
    for (let i = 0; i < pointsPerCluster; i++) {
      points.push([cx + gaussian(rng) * std, cy + gaussian(rng) * std]);
    }
  }
  return points;
}

function squaredDistance(a: [number, number], b: [number, number]): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  return dx * dx + dy * dy;
}

/**
 * Lloyd's k-means algorithm: assigns each point to its nearest centroid,
 * then recomputes each centroid as the mean of its assigned points,
 * repeating until no assignment changes or `maxIterations` is reached.
 *
 * Deterministic initialisation by evenly-spaced indices: the initial
 * centroid `j` is `points[Math.floor(j * points.length / k)]` (more robust
 * than "the first k points", which would all land in the same cluster if
 * the points are grouped, as `generateClusterDataset`'s are).
 */
export function kMeans(
  points: Array<[number, number]>,
  k: number,
  maxIterations: number,
): { centroids: Array<[number, number]>; assignments: number[] } {
  let centroids: Array<[number, number]> = Array.from({ length: k }, (_, j) => {
    const idx = Math.floor((j * points.length) / k);
    const [x, y] = points[idx];
    return [x, y];
  });

  let assignments: number[] = new Array(points.length).fill(-1);

  for (let iter = 0; iter < maxIterations; iter++) {
    const newAssignments = points.map((p) => {
      let best = 0;
      let bestDist = Infinity;
      for (let c = 0; c < k; c++) {
        const dist = squaredDistance(p, centroids[c]);
        if (dist < bestDist) {
          bestDist = dist;
          best = c;
        }
      }
      return best;
    });

    const changed = newAssignments.some((a, i) => a !== assignments[i]);
    assignments = newAssignments;
    if (!changed) break;

    const sums: Array<[number, number]> = Array.from({ length: k }, () => [0, 0]);
    const counts = new Array(k).fill(0);
    for (let i = 0; i < points.length; i++) {
      const c = assignments[i];
      sums[c][0] += points[i][0];
      sums[c][1] += points[i][1];
      counts[c]++;
    }
    centroids = sums.map((sum, c) => (counts[c] > 0 ? [sum[0] / counts[c], sum[1] / counts[c]] : centroids[c]));
  }

  return { centroids, assignments };
}

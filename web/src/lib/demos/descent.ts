import { createRng, gaussian } from "../rng";
import { tr } from "../i18n";
import { dmath } from "../dmath";

// Gradient descent as taught in Session 5: one variable, then least squares on
// two predictors, where the eigenvalues of XᵀX/n set the largest step and the
// speed, then the stochastic version on mini-batches.

// ---- One variable: L(b) = (b − 3)² ----

export const TARGET = 3;
export const parabola = (b: number): number => dmath.pow(b - TARGET, 2);

export function parabolaPath(start: number, eta: number, steps: number): number[] {
  const path = [start];
  for (let k = 0; k < steps; k++) path.push(path[k] - eta * 2 * (path[k] - TARGET));
  return path;
}

/** Each step multiplies the distance to the minimum by 1 − 2η. */
export function regime(factor: number): string {
  if (Math.abs(factor) < 1e-9) return tr("direct", "direct");
  if (Math.abs(Math.abs(factor) - 1) < 1e-9) return tr("bloquée", "stuck");
  if (Math.abs(factor) > 1) return tr("explosive", "exploding");
  return factor > 0 ? tr("régulière", "smooth") : tr("oscillante", "oscillating");
}

// ---- Two predictors: L(β) = (1/n)‖y − Xβ‖² ----

export type Beta = [number, number];
export type Matrix = [number, number, number]; // symmetric: [a11, a12, a22]
export type Design = { x: Beta[]; y: number[]; A: Matrix; best: Beta; floor: number };

const TRUE_BETA: Beta = [1, 0.5];

function standardize(v: number[]): number[] {
  const mean = v.reduce((s, a) => s + a, 0) / v.length;
  const sd = Math.sqrt(v.reduce((s, a) => s + dmath.pow(a - mean, 2), 0) / v.length);
  return v.map((a) => (a - mean) / sd);
}

/**
 * Two predictors whose sample correlation is exactly `rho`; `scale` multiplies
 * the second one, as when a variable is left in its own units.
 */
export function makeDesign(rho: number, scale = 1, seed = 5, n = 400): Design {
  const rng = createRng(seed);
  const first = standardize(Array.from({ length: n }, () => gaussian(rng)));
  const raw = standardize(Array.from({ length: n }, () => gaussian(rng)));
  const overlap = raw.reduce((s, v, i) => s + v * first[i], 0) / n;
  const apart = standardize(raw.map((v, i) => v - overlap * first[i]));
  const x = first.map((a, i): Beta => [a, scale * (rho * a + Math.sqrt(1 - rho * rho) * apart[i])]);
  const noise = standardize(Array.from({ length: n }, () => gaussian(rng)));
  const target = x.map((row, i) => TRUE_BETA[0] * row[0] + (TRUE_BETA[1] / scale) * row[1] + noise[i]);
  const mean = target.reduce((s, v) => s + v, 0) / n;
  const y = target.map((v) => v - mean);
  const A: Matrix = [
    x.reduce((s, r) => s + r[0] * r[0], 0) / n,
    x.reduce((s, r) => s + r[0] * r[1], 0) / n,
    x.reduce((s, r) => s + r[1] * r[1], 0) / n,
  ];
  const c = [0, 1].map((j) => x.reduce((s, r, i) => s + r[j] * y[i], 0) / n);
  const det = A[0] * A[2] - A[1] * A[1];
  const best: Beta = [(A[2] * c[0] - A[1] * c[1]) / det, (A[0] * c[1] - A[1] * c[0]) / det];
  const partial = { x, y, A, best, floor: 0 };
  return { ...partial, floor: loss(partial, best) };
}

export const loss = (d: Pick<Design, "x" | "y">, beta: Beta): number =>
  d.x.reduce((s, r, i) => s + dmath.pow(d.y[i] - r[0] * beta[0] - r[1] * beta[1], 2), 0) / d.x.length;

/** −(2/b) Xᵀ(y − Xβ) over the observations in `rows`, all of them by default. */
export function gradient(d: Design, beta: Beta, rows?: number[]): Beta {
  if (!rows) {
    // On the whole sample the gradient is 2A(β − β̂).
    const u = beta[0] - d.best[0];
    const v = beta[1] - d.best[1];
    return [2 * (d.A[0] * u + d.A[1] * v), 2 * (d.A[1] * u + d.A[2] * v)];
  }
  let g0 = 0;
  let g1 = 0;
  for (const i of rows) {
    const residual = d.y[i] - d.x[i][0] * beta[0] - d.x[i][1] * beta[1];
    g0 -= 2 * d.x[i][0] * residual;
    g1 -= 2 * d.x[i][1] * residual;
  }
  return [g0 / rows.length, g1 / rows.length];
}

const move = (beta: Beta, g: Beta, eta: number): Beta => [beta[0] - eta * g[0], beta[1] - eta * g[1]];

export function descend(d: Design, start: Beta, eta: number, steps: number): Beta[] {
  const path = [start];
  for (let k = 0; k < steps; k++) path.push(move(path[k], gradient(d, path[k]), eta));
  return path;
}

export type Eigen = { big: number; small: number; steep: Beta; flat: Beta };

export function eigen([a, b, c]: Matrix): Eigen {
  const middle = (a + c) / 2;
  const radius = dmath.hypot((a - c) / 2, b);
  const big = middle + radius;
  const steep: Beta = Math.abs(b) < 1e-12
    ? (a >= c ? [1, 0] : [0, 1])
    : [b / dmath.hypot(b, big - a), (big - a) / dmath.hypot(b, big - a)];
  return { big, small: middle - radius, steep, flat: [-steep[1], steep[0]] };
}

/** The factor applied each step to the slowest eigen direction; 1 or more means no convergence. */
export const worstFactor = (eta: number, e: Pick<Eigen, "big" | "small">): number =>
  Math.max(Math.abs(1 - 2 * eta * e.big), Math.abs(1 - 2 * eta * e.small));

/** Steps needed to get `times` closer to the OLS solution, from the worst direction. */
export function stepsToShrink(eta: number, e: Pick<Eigen, "big" | "small">, times = 1000): number {
  const factor = worstFactor(eta, e);
  if (factor >= 1) return Infinity;
  return factor <= 0 ? 1 : Math.ceil(dmath.log(1 / times) / dmath.log(factor));
}

export const distance = (a: Beta, b: Beta): number => dmath.hypot(a[0] - b[0], a[1] - b[1]);

/** Points where L(β) exceeds its minimum by `level`: an ellipse along the eigenvectors. */
export function contour(d: Pick<Design, "A" | "best">, level: number, count = 72): Beta[] {
  const e = eigen(d.A);
  const long = Math.sqrt(level / Math.max(e.small, 1e-9));
  const short = Math.sqrt(level / e.big);
  return Array.from({ length: count + 1 }, (_, i) => {
    const t = (2 * Math.PI * i) / count;
    return [
      d.best[0] + short * dmath.cos(t) * e.steep[0] + long * dmath.sin(t) * e.flat[0],
      d.best[1] + short * dmath.cos(t) * e.steep[1] + long * dmath.sin(t) * e.flat[1],
    ] as Beta;
  });
}

export type Sgd = { batch: number; eta: number; epochs: number; decay?: boolean; sorted?: boolean; seed?: number };

/**
 * Mini-batch descent. `sorted` leaves the observations in the order of y and
 * never reshuffles them, breaking the random-draw assumption. With `decay` the
 * step shrinks as η / (1 + epochs elapsed). `gaps` is the loss above its
 * minimum at the start and after each epoch.
 */
export function stochastic(d: Design, start: Beta, { batch, eta, epochs, decay = false, sorted = false, seed = 17 }: Sgd): { path: Beta[]; gaps: number[]; perEpoch: number } {
  const n = d.x.length;
  const rng = createRng(seed);
  const order = Array.from({ length: n }, (_, i) => i);
  if (sorted) order.sort((a, b) => d.y[a] - d.y[b]);
  const perEpoch = Math.ceil(n / batch);
  const path = [start];
  const gaps = [loss(d, start) - d.floor];
  let beta = start;
  let step = 0;
  for (let epoch = 0; epoch < epochs; epoch++) {
    if (!sorted) {
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
    }
    for (let k = 0; k < perEpoch; k++) {
      const rows = order.slice(k * batch, (k + 1) * batch);
      const size = decay ? eta / (1 + step / perEpoch) : eta;
      beta = move(beta, gradient(d, beta, batch >= n ? undefined : rows), size);
      path.push(beta);
      step += 1;
    }
    gaps.push(loss(d, beta) - d.floor);
  }
  return { path, gaps, perEpoch };
}

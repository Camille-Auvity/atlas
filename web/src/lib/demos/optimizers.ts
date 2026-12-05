import { createRng } from "../rng";
import { gradient, loss, makeDesign, type Beta, type Matrix } from "./descent";

// Three ways down the same slope. Session 5 gives the descent, its largest step
// on a narrow valley and the stochastic version on mini-batches, and names Adam
// as the usual optimiser of networks. The momentum (Polyak, 1964) and the
// formulas of Adam (Kingma and Ba, 2015) are not in the slides.

export type Optimizer = "sgd" | "momentum" | "adam";

export const ADAM = { first: 0.9, second: 0.999, tiny: 1e-8 };

/**
 * One optimiser with its memory: given the settings and the slope there, the next settings.
 * `mu` is the share of its speed the momentum keeps. `size` replaces η for one step.
 */
export function stepper(kind: Optimizer, eta: number, mu = 0.9): (at: number[], slope: number[], size?: number) => number[] {
  let speed: number[] = [];
  let square: number[] = [];
  let first = 1; // β₁ and β₂ to the power of the number of steps taken
  let second = 1;
  return (at, slope, size = eta) => {
    if (kind !== "adam") {
      const keep = kind === "momentum" ? mu : 0;
      speed = slope.map((g, j) => keep * (speed[j] ?? 0) + g);
      return at.map((v, j) => v - size * speed[j]);
    }
    first *= ADAM.first;
    second *= ADAM.second;
    speed = slope.map((g, j) => ADAM.first * (speed[j] ?? 0) + (1 - ADAM.first) * g);
    square = slope.map((g, j) => ADAM.second * (square[j] ?? 0) + (1 - ADAM.second) * g * g);
    return at.map((v, j) => v - (size * (speed[j] / (1 - first))) / (Math.sqrt(square[j] / (1 - second)) + ADAM.tiny));
  };
}

/** A bowl L(θ) = (θ − best)ᵀ A (θ − best), and where the walk starts. */
export type Surface = { A: Matrix; best: Beta; start: Beta };

/** The least squares of Session 5 on two standardized predictors of correlation `rho`. */
export const valley = (rho: number): Surface => ({ A: [1, rho, 1], best: [1, 0.5], start: [-1.5, 2] });

/** A bowl `k` times steeper along the second setting, both started 2 away from their answer. */
export const uneven = (k: number): Surface => ({ A: [1, 0, k], best: [1, 1], start: [-1, -1] });

/** The step of the course on a valley: 85 % of the largest stable one, 1 / λmax = 1 / (1 + ρ). */
export const courseStep = (rho: number): number => Math.round(850 / (1 + rho)) / 1000;

export function slopeAt({ A, best }: Surface, at: Beta): Beta {
  const u = at[0] - best[0];
  const v = at[1] - best[1];
  return [2 * (A[0] * u + A[1] * v), 2 * (A[1] * u + A[2] * v)];
}

export const HORIZON = 500;
/** A setting this close to its answer counts as there. */
export const NEAR = 0.01;

export function walk(surface: Surface, kind: Optimizer, eta: number, mu = 0.9, steps = HORIZON): Beta[] {
  const next = stepper(kind, eta, mu);
  const path = [surface.start];
  for (let k = 0; k < steps; k++) path.push(next(path[k], slopeAt(surface, path[k])) as Beta);
  return path;
}

/** At each step, how far the setting furthest from its answer still is. */
export const away = ({ best }: Surface, path: Beta[]): number[] =>
  path.map((p) => Math.max(Math.abs(p[0] - best[0]), Math.abs(p[1] - best[1])));

/** The step from which every setting stays within NEAR of its answer, or never. */
export function arrival(distances: number[]): number {
  let last = distances.length - 1;
  while (last >= 0 && distances[last] <= NEAR) last--;
  return last === distances.length - 1 ? Infinity : last + 1;
}

/**
 * The arrival within HORIZON steps. The walk is followed twice as long, so that
 * one still swinging around its answer is not counted for being close at the end.
 */
export function settled(surface: Surface, kind: Optimizer, eta: number, mu = 0.9): number {
  const steps = arrival(away(surface, walk(surface, kind, eta, mu, 2 * HORIZON)));
  return steps <= HORIZON ? steps : Infinity;
}

/** The step sizes tried when each optimiser is given its best one. */
export const ETAS = [0.0001, 0.0002, 0.0005, 0.001, 0.002, 0.003, 0.005, 0.007, 0.01, 0.02, 0.03, 0.05, 0.07, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];

export type Tuned = { eta: number; path: Beta[]; steps: number };

/** The offered step that arrives soonest; when none arrives, the one that ends closest. */
export function tuned(surface: Surface, kind: Optimizer, mu = 0.9): Tuned {
  let best: Tuned = { eta: ETAS[0], path: [], steps: Infinity };
  let end = Infinity;
  for (const eta of ETAS) {
    const path = walk(surface, kind, eta, mu);
    const last = away(surface, [path[HORIZON]])[0];
    const steps = settled(surface, kind, eta, mu);
    if (best.path.length === 0 || steps < best.steps || (best.steps === Infinity && steps === Infinity && last < end)) {
      best = { eta, path, steps };
      end = last;
    }
  }
  return best;
}

/** The shares of speed tried when the momentum may choose its own. */
export const MUS = [0, 0.3, 0.5, 0.7, 0.8, 0.9, 0.95];

/** The momentum with both of its settings chosen: the pair that arrives soonest. */
export function tunedBoth(surface: Surface): Tuned & { mu: number } {
  return MUS.map((mu) => ({ ...tuned(surface, "momentum", mu), mu })).reduce((a, b) => (b.steps < a.steps ? b : a));
}

export const EPOCHS = 10;
/** The epochs over which a walk in the noise is judged: the last ones. */
export const LATE = 5;
export const latest = (gaps: number[]): number => Math.max(...gaps.slice(-LATE));

let observations: ReturnType<typeof makeDesign> | undefined;
export type Batches = { batch: number; eta: number; mu?: number; decay?: boolean };

/**
 * The same walk on random mini-batches of 400 observations, drawn as in the
 * gradient descent fiche. With `decay` the step shrinks as η / (1 + epochs
 * elapsed). Returns the loss above its minimum at the start and after each epoch.
 */
export function noisy(kind: Optimizer, { batch, eta, mu = 0.9, decay = false }: Batches): number[] {
  const d = (observations ??= makeDesign(0.5));
  const n = d.x.length;
  const rng = createRng(17);
  const order = Array.from({ length: n }, (_, i) => i);
  const perEpoch = Math.ceil(n / batch);
  const next = stepper(kind, eta, mu);
  let at: Beta = [-1.5, 2];
  let taken = 0;
  const gaps = [loss(d, at) - d.floor];
  for (let epoch = 0; epoch < EPOCHS; epoch++) {
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (let k = 0; k < perEpoch; k++) {
      const rows = order.slice(k * batch, (k + 1) * batch);
      at = next(at, gradient(d, at, rows), decay ? eta / (1 + taken / perEpoch) : eta) as Beta;
      taken += 1;
    }
    gaps.push(loss(d, at) - d.floor);
  }
  return gaps;
}

/** The offered step whose largest gap over the last epochs is smallest. */
export function tunedNoise(kind: Optimizer, batch: number, decay: boolean): { eta: number; gaps: number[] } {
  return ETAS.map((eta) => ({ eta, gaps: noisy(kind, { batch, eta, decay }) }))
    .reduce((a, b) => (latest(b.gaps) < latest(a.gaps) ? b : a));
}

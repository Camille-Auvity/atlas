// Two-regime switching model (séance 6): simulation, Hamilton's filter, Kim's
// smoother, maximum likelihood by EM and the backtest of the course.

import { createRng, gaussian } from "../rng";
import { dmath } from "../dmath";

/** Index 0 is the calm regime, index 1 the turbulent one. */
export type Params = { mu: [number, number]; sigma: [number, number]; stay: [number, number] };

/** The values estimated in the course on US monthly excess returns, 1947–2026. */
export const COURSE: Params = { mu: [1.16, -0.23], sigma: [3.1, 5.8], stay: [0.958, 0.917] };

export const transition = ({ stay }: Params): number[][] => [[stay[0], 1 - stay[0]], [1 - stay[1], stay[1]]];

/** Long-run share of each regime. */
export function longRun({ stay }: Params): [number, number] {
  const out = [1 - stay[0], 1 - stay[1]];
  const total = out[0] + out[1];
  return total > 0 ? [out[1] / total, out[0] / total] : [0.5, 0.5];
}

export const duration = (stay: number): number => 1 / (1 - stay);

/** The same regimes drawn afresh each month: yesterday tells nothing. */
export function memoryless(params: Params): Params {
  const [calm, turbulent] = longRun(params);
  return { ...params, stay: [calm, turbulent] };
}

export function simulate(params: Params, n: number, seed: number): { returns: number[]; states: number[] } {
  const rng = createRng(seed);
  const returns: number[] = [];
  const states: number[] = [];
  let state = rng() < longRun(params)[0] ? 0 : 1;
  for (let t = 0; t < n; t++) {
    if (t > 0 && rng() > params.stay[state]) state = 1 - state;
    states.push(state);
    returns.push(params.mu[state] + params.sigma[state] * gaussian(rng));
  }
  return { returns, states };
}

/** One regime only, with fat tails: Student returns with the course's overall mean and spread. */
export function fatTails(n: number, seed: number, freedom = 4): number[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => {
    const z = gaussian(rng);
    let chi = 0;
    for (let i = 0; i < freedom; i++) chi += dmath.pow(gaussian(rng), 2);
    return 0.7 + 4.3 * (z / Math.sqrt(chi / freedom)) * Math.sqrt((freedom - 2) / freedom);
  });
}

export const density = (x: number, mu: number, sigma: number): number =>
  dmath.exp(-(dmath.pow((x - mu) / sigma, 2)) / 2) / (sigma * Math.sqrt(2 * Math.PI));

/** One month of Bayes' rule, from yesterday's probability of turbulence. */
export function step(r: number, previous: number, params: Params): { predicted: number; calm: number; turbulent: number; filtered: number; likelihood: number } {
  const predicted = (1 - previous) * (1 - params.stay[0]) + previous * params.stay[1];
  const calm = (1 - predicted) * density(r, params.mu[0], params.sigma[0]);
  const turbulent = predicted * density(r, params.mu[1], params.sigma[1]);
  const likelihood = calm + turbulent;
  return { predicted, calm, turbulent, likelihood, filtered: likelihood > 0 ? turbulent / likelihood : r > 0 ? predicted : 1 };
}

/** Probability of turbulence at each month using the returns up to that month. */
export function filter(returns: number[], params: Params): { predicted: number[]; filtered: number[]; loglik: number } {
  const predicted: number[] = [];
  const filtered: number[] = [];
  let loglik = 0;
  // Before the first month the chain is at its long-run shares, which the transition keeps.
  let previous = longRun(params)[1];
  for (const r of returns) {
    const s = step(r, previous, params);
    predicted.push(s.predicted);
    filtered.push(s.filtered);
    loglik += dmath.log(Math.max(s.likelihood, 1e-300));
    previous = s.filtered;
  }
  return { predicted, filtered, loglik };
}

/** Probability of turbulence at each month using every return, later ones included. */
export function smooth(returns: number[], params: Params): number[] {
  const { predicted, filtered } = filter(returns, params);
  const out = [...filtered];
  for (let t = returns.length - 2; t >= 0; t--) {
    const f = filtered[t];
    const next = out[t + 1];
    const q = Math.min(1 - 1e-12, Math.max(1e-12, predicted[t + 1]));
    const turbulent = f * ((params.stay[1] * next) / q + ((1 - params.stay[1]) * (1 - next)) / (1 - q));
    out[t] = Math.max(0, Math.min(1, turbulent));
  }
  return out;
}

function em(returns: number[], start: Params, iterations: number): { params: Params; loglik: number } {
  let params = start;
  let last = -Infinity;
  for (let it = 0; it < iterations; it++) {
    const { predicted, filtered, loglik } = filter(returns, params);
    const smoothed = smooth(returns, params);
    if (loglik - last < 1e-7) return { params, loglik };
    last = loglik;
    const pairs = [0, 0];
    const from = [0, 0];
    for (let t = 0; t + 1 < returns.length; t++) {
      for (const i of [0, 1]) {
        const here = i === 1 ? filtered[t] : 1 - filtered[t];
        const ahead = i === 1 ? predicted[t + 1] : 1 - predicted[t + 1];
        const then = i === 1 ? smoothed[t + 1] : 1 - smoothed[t + 1];
        pairs[i] += (here * params.stay[i] * then) / Math.max(ahead, 1e-12);
        from[i] += i === 1 ? smoothed[t] : 1 - smoothed[t];
      }
    }
    const moments = [0, 1].map((i) => {
      const weight = smoothed.map((p) => (i === 1 ? p : 1 - p));
      const total = Math.max(1e-12, weight.reduce((a, b) => a + b, 0));
      const mean = returns.reduce((a, r, t) => a + weight[t] * r, 0) / total;
      const variance = returns.reduce((a, r, t) => a + weight[t] * dmath.pow(r - mean, 2), 0) / total;
      return { mean, sd: Math.max(0.4, Math.sqrt(variance)) };
    });
    const keep = (i: number) => Math.max(0.01, Math.min(0.995, pairs[i] / Math.max(1e-12, from[i])));
    params = { mu: [moments[0].mean, moments[1].mean], sigma: [moments[0].sd, moments[1].sd], stay: [keep(0), keep(1)] };
  }
  return { params, loglik: filter(returns, params).loglik };
}

/** The calm regime is by definition the less volatile one. */
const ordered = (p: Params): Params =>
  p.sigma[0] <= p.sigma[1] ? p : { mu: [p.mu[1], p.mu[0]], sigma: [p.sigma[1], p.sigma[0]], stay: [p.stay[1], p.stay[0]] };

/** Maximum likelihood estimate of the six parameters, from several starting points. */
export function fit(returns: number[], warm?: Params, iterations = 150): { params: Params; loglik: number } {
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const sd = Math.sqrt(returns.reduce((a, r) => a + dmath.pow(r - mean, 2), 0) / returns.length);
  const starts: Params[] = warm ? [warm] : [
    { mu: [mean + 0.3, mean - 0.8], sigma: [0.7 * sd, 1.4 * sd], stay: [0.95, 0.9] },
    { mu: [mean, mean], sigma: [0.9 * sd, 2 * sd], stay: [0.98, 0.7] },
    { mu: [mean + 0.5, mean - 0.5], sigma: [0.5 * sd, 1.2 * sd], stay: [0.8, 0.8] },
  ];
  const found = starts.map((s) => em(returns, s, iterations)).reduce((a, b) => (b.loglik > a.loglik ? b : a));
  return { params: ordered(found.params), loglik: found.loglik };
}

/**
 * Filtered probabilities an investor could have computed: parameters
 * re-estimated every `every` months on past returns only.
 */
export function realTime(returns: number[], from = 240, every = 12): number[] {
  const out = Array<number>(returns.length).fill(NaN);
  let params: Params | undefined;
  for (let start = from; start < returns.length; start += every) {
    params = fit(returns.slice(0, start), params, params ? 15 : 80).params;
    const end = Math.min(returns.length, start + every);
    const { filtered } = filter(returns.slice(0, end), params);
    // The first block also supplies the month just before it, which decides the first position.
    for (let t = start === from ? from - 1 : start; t < end; t++) out[t] = filtered[t];
  }
  return out;
}

/** Mean excess return over its standard deviation, per year. */
export function sharpe(returns: number[]): number {
  const n = returns.length;
  const mean = returns.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(returns.reduce((a, r) => a + dmath.pow(r - mean, 2), 0) / (n - 1));
  return sd > 0 ? (mean / sd) * Math.sqrt(12) : 0;
}

export type Backtest = { wealth: number[]; sharpe: number; invested: number };

/**
 * From month `from`: stay in the market when, at the end of the previous month,
 * the calm regime was the more likely one; otherwise hold T-bills (excess
 * return zero). Without probabilities, always in the market.
 */
export function backtest(returns: number[], turbulent: number[] | null, from: number): Backtest {
  const earned: number[] = [];
  const wealth = [1];
  let months = 0;
  for (let t = from; t < returns.length; t++) {
    const inside = !turbulent || turbulent[t - 1] <= 0.5;
    if (inside) months++;
    earned.push(inside ? returns[t] : 0);
    wealth.push(wealth[wealth.length - 1] * (1 + earned[earned.length - 1] / 100));
  }
  return { wealth, sharpe: sharpe(earned), invested: months / earned.length };
}

/** Number of times the more likely regime changes. */
export const switches = (turbulent: number[]): number =>
  turbulent.reduce((n, p, t) => (t > 0 && (p > 0.5) !== (turbulent[t - 1] > 0.5) ? n + 1 : n), 0);

/** Share of months whose more likely regime is the true one. */
export const accuracy = (turbulent: number[], states: number[]): number =>
  turbulent.filter((p, t) => (p > 0.5 ? 1 : 0) === states[t]).length / states.length;

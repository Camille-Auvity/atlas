import { createRng } from "../rng";
import { fitTree, treeValue, type Pair } from "./boosting";

// The bootstrap and bagging, as in Session 4: draw with replacement, fit the
// same model on every draw, average. The bias and variance measured over many
// samples, drawing without replacement and the lengths of blocks go beyond the
// slides.
//
// Nothing here calls a function whose last bit differs from one browser to
// another, so every visitor reads the same figures.

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const mean = (values: number[]) => sum(values) / values.length;

/** `1, 2, … size` positions out of n, each free to come back. */
const withReplacement = (rng: () => number, n: number, size: number) => Array.from({ length: size }, () => Math.floor(rng() * n));

/** `size` positions out of n, none twice. */
function without(rng: () => number, n: number, size: number): number[] {
  const all = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all.slice(0, size);
}

// ---- The bootstrap of a share of defaults ----

/** The share of defaults of the course's credit data, to two decimals. */
export const RATE = 0.22;

/** n clients, 1 for a default, in an order that does not change from one visit to the next. */
export function clients(n: number): number[] {
  const defaults = Math.round(RATE * n);
  return without(createRng(11), n, n).map((place) => (place < defaults ? 1 : 0));
}

/** How many times each of the n clients enters draw number b. */
export function drawTimes(n: number, b: number): number[] {
  const times = Array<number>(n).fill(0);
  for (const i of withReplacement(createRng(5000 + b), n, n)) times[i] += 1;
  return times;
}

const deviation = (values: number[]) => {
  const centre = mean(values);
  return Math.sqrt(sum(values.map((v) => (v - centre) * (v - centre))) / (values.length - 1));
};

export type Resampling = {
  sample: number[];
  /** The share of defaults of the sample itself. */
  observed: number;
  /** The share of defaults of each draw. */
  estimates: number[];
  /** The standard deviation of those shares. */
  spread: number;
  /** √(p(1 − p)/n), the spread a formula gives for a share. */
  formula: number;
};

const resampled = new Map<string, Resampling>();

export function resample(n: number, draws: number): Resampling {
  const key = `${n} ${draws}`;
  let found = resampled.get(key);
  if (!found) {
    const sample = clients(n);
    const observed = mean(sample);
    const estimates = Array.from({ length: draws }, (_, b) => sum(drawTimes(n, b).map((k, i) => k * sample[i])) / n);
    found = { sample, observed, estimates, spread: deviation(estimates), formula: Math.sqrt((observed * (1 - observed)) / n) };
    resampled.set(key, found);
  }
  return found;
}

/** The probability that a given observation is missing from a draw: (1 − 1/n)ⁿ. */
export function unseen(n: number): number {
  let p = 1;
  for (let i = 0; i < n; i++) p *= 1 - 1 / n;
  return p;
}

/** The four draws of six houses shown on the slides, and what each never saw. */
export const SLIDE_DRAWS = ["AACDFF", "BCCDEE", "ABBDEF", "ACDDEF"].map((drawn) => ({
  drawn: [...drawn].join(", "),
  missed: [..."ABCDEF"].filter((house) => !drawn.includes(house)).join(", "),
}));

// ---- Averaging the same model over many draws ----

/** The relation behind the simulated points: one wave up and down, then up again. */
export const truth = (x: number): number => 0.5 + 16 * (x - 0.2) * (x - 0.55) * (x - 0.85);
export const NOISE = 0.3;
export const SIZE = 60;

/** Twelve uniform draws, summed and centred: close to a normal draw, and the same on every machine. */
function normal(rng: () => number): number {
  let total = 0;
  for (let i = 0; i < 12; i++) total += rng();
  return total - 6;
}

export function sample(seed: number, n: number): Pair[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => {
    const x = rng();
    return { x, y: truth(x) + NOISE * normal(rng) };
  });
}

export const TRAIN = sample(1, SIZE);
export const FRESH = sample(900, 1000);

/** A straight line, or a tree of at most so many questions in a row. */
export type Base = "line" | number;
/** Deep enough to give every point its own leaf. */
export const FULL = 30;
export const BASES: Base[] = ["line", 1, 3, 6, FULL];

export type Model = (x: number) => number;

export function fit(rows: Pair[], base: Base): Model {
  if (base === "line") {
    const mx = mean(rows.map((r) => r.x));
    const my = mean(rows.map((r) => r.y));
    const slope = sum(rows.map((r) => (r.x - mx) * (r.y - my))) / sum(rows.map((r) => (r.x - mx) * (r.x - mx)));
    return (x) => my + slope * (x - mx);
  }
  const tree = fitTree(rows.map((r) => r.x), rows.map((r) => r.y), { depth: base, lambda: 0, gamma: 0 });
  return (x) => treeValue(tree, x);
}

export const average = (models: Model[]): Model => (x) => {
  let total = 0;
  for (const model of models) total += model(x);
  return total / models.length;
};

/** How each model gets its points: with or without replacement, and which share of the sample. */
export type Draw = { replace: boolean; share: number };
export const BOOTSTRAP: Draw = { replace: true, share: 1 };

/** `count` models, each fitted on its own draw from `rows`. */
function models(rows: Pair[], base: Base, count: number, seed: number, { replace, share }: Draw): Model[] {
  const rng = createRng(seed);
  const size = Math.round(share * rows.length);
  return Array.from({ length: count }, () =>
    fit((replace ? withReplacement : without)(rng, rows.length, size).map((i) => rows[i]), base));
}

const grown = new Map<string, Model[]>();
/** The largest number of models any setting asks for. */
export const MOST = 200;

/** The first `count` models fitted on draws from the fiche's points, and their average. */
export function bagged(base: Base, count: number, draw: Draw = BOOTSTRAP): { models: Model[]; value: Model } {
  const key = `${base} ${draw.replace} ${draw.share}`;
  let all = grown.get(key);
  if (!all) grown.set(key, (all = models(TRAIN, base, MOST, 7, draw)));
  const first = all.slice(0, count);
  return { models: first, value: average(first) };
}

/** The mean squared error of a model on points it has never seen. */
export const error = (model: Model, rows: Pair[] = FRESH): number =>
  sum(rows.map((r) => (model(r.x) - r.y) * (model(r.x) - r.y))) / rows.length;

export const GRID = Array.from({ length: 101 }, (_, i) => i / 100);

/** How many of these models differ from one another somewhere along x. */
export const distinct = (list: Model[]): number => new Set(list.map((model) => GRID.map(model).join(" "))).size;

/** The average correlation between the answers of two of the first thirty models, on new points. */
export function correlation(list: Model[]): number {
  const columns = list.slice(0, 30).map((model) => {
    const answers = FRESH.map((r) => model(r.x));
    const centre = mean(answers);
    const centred = answers.map((v) => v - centre);
    const length = Math.sqrt(sum(centred.map((v) => v * v)));
    return centred.map((v) => v / length);
  });
  let total = 0;
  let pairs = 0;
  for (let a = 0; a < columns.length; a++) {
    for (let b = a + 1; b < columns.length; b++) {
      total += sum(columns[a].map((v, i) => v * columns[b][i]));
      pairs += 1;
    }
  }
  return total / pairs;
}

// ---- Bias and variance over many samples ----

export const SETS = 200;
/** How many of those curves a chart draws: more would hide one another. */
export const SHOWN = 40;

export type Spread = {
  /** One curve along GRID for each sample. */
  curves: number[][];
  /** The mean of the curves. */
  centre: number[];
  /**
   * The squared gap between that mean and the truth, averaged along x. A mean of
   * SETS curves is still partly chance, which would count as bias: its expected
   * share, variance / (SETS − 1), is taken off.
   */
  bias2: number;
  /** The variance of the curves around their mean, averaged along x. */
  variance: number;
};

const spreads = new Map<string, Spread>();

/** The same recipe on SETS fresh samples: one model each (count 1), or the average of `count` draws. */
export function spread(base: Base, count: number): Spread {
  const key = `${base} ${count}`;
  let found = spreads.get(key);
  if (!found) {
    const curves = Array.from({ length: SETS }, (_, s) => {
      const rows = sample(100 + s, SIZE);
      return GRID.map(count === 1 ? fit(rows, base) : average(models(rows, base, count, 7 + s, BOOTSTRAP)));
    });
    const centre = GRID.map((_, k) => mean(curves.map((c) => c[k])));
    const gap = mean(GRID.map((x, k) => (centre[k] - truth(x)) * (centre[k] - truth(x))));
    const variance = mean(GRID.map((_, k) => mean(curves.map((c) => (c[k] - centre[k]) * (c[k] - centre[k])))));
    found = { curves, centre, bias2: Math.max(0, gap - variance / (SETS - 1)), variance };
    spreads.set(key, found);
  }
  return found;
}

// ---- Months that remember the previous one ----

/** How much of a month is carried into the next. */
export const PHI = 0.7;
export const MONTHS = 240;
export const BLOCKS = [1, 3, 6, 12, 24];
export const BLOCK_DRAWS = 1000;

/** A simulated monthly series of variance 1, each month PHI times the previous one plus chance. */
export function series(): number[] {
  const rng = createRng(1);
  const shock = Math.sqrt(1 - PHI * PHI);
  let level = 0;
  const out: number[] = [];
  // The first hundred months are left out, so that the start at zero is forgotten.
  for (let t = -100; t < MONTHS; t++) {
    level = PHI * level + normal(rng) * shock;
    if (t >= 0) out.push(level);
  }
  return out;
}

/** The true standard deviation of the mean of MONTHS such months, from the formula of this kind of series. */
export function trueSpread(): number {
  let power = 1;
  for (let t = 0; t < MONTHS; t++) power *= PHI;
  const gap = 1 - PHI;
  return Math.sqrt(((1 + PHI) / gap - (2 * PHI * (1 - power)) / (MONTHS * gap * gap)) / MONTHS);
}

/** The months of one draw: runs of `length` neighbouring months, placed end to end until there are MONTHS. */
function drawRuns(rng: () => number, length: number): number[] {
  const out: number[] = [];
  while (out.length < MONTHS) {
    const first = Math.floor(rng() * (MONTHS - length + 1));
    for (let k = 0; k < length && out.length < MONTHS; k++) out.push(first + k);
  }
  return out;
}

export function blockDraw(length: number, b: number): number[] {
  const rng = createRng(3);
  for (let before = 0; before < b; before++) drawRuns(rng, length);
  return drawRuns(rng, length);
}

const blocked = new Map<number, number[]>();

/** The mean of each of the BLOCK_DRAWS draws by blocks of `length` months. */
export function blockMeans(length: number): number[] {
  let found = blocked.get(length);
  if (!found) {
    const months = series();
    const rng = createRng(3);
    found = Array.from({ length: BLOCK_DRAWS }, () => mean(drawRuns(rng, length).map((i) => months[i])));
    blocked.set(length, found);
  }
  return found;
}

/** The standard deviation of the mean, as the bootstrap by blocks announces it. */
export const blockSpread = (length: number): number => deviation(blockMeans(length));

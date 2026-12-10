import { createRng, gaussian } from "../rng";
import { grow, probabilityOf, type Row } from "./cart";
import { errorsByK, standardiser } from "./knn";
import { solveLinear } from "./penalized";
import { fitLogistic, predictProba, sigmoid } from "./regression";
import { dmath } from "../dmath";

// Rewriting columns before a model sees them (Session 1, step 3b): which methods
// mind it, what one client far from the others does, and whose numbers new
// clients are written with. The clients are simulated: a yearly income in euros
// and a debt ratio, from which their true risk of default is known.

/** The true risk of default of a client: higher with debt, lower with income. */
export const trueRisk = ([income, ratio]: number[]): number => sigmoid(-1.8 + (1.8 * (ratio - 0.35)) / 0.1 - (1.8 * (income - 39000)) / 17000);

/** Simulated clients; `rise` is added to every debt ratio. */
export function borrowers(seed: number, n: number, rise = 0): Row[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => {
    const income = Math.round(dmath.exp(10.5 + 0.4 * gaussian(rng)) / 100) * 100;
    const ratio = Math.round(Math.min(0.9, Math.max(0.02, 0.35 + 0.1 * gaussian(rng) + rise)) * 1000) / 1000;
    const x = [income, ratio];
    return { x, y: rng() < trueRisk(x) ? 1 : 0 };
  });
}

export const TRAIN = borrowers(3, 300);
export const TEST = borrowers(103, 2000);

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const defaultShare = (rows: Row[]) => mean(rows.map((r) => r.y));
/** The error of answering "no default" to every test client. */
export const BASELINE = defaultShare(TEST);

/** The value below which a share `q` of the values lie, drawn straight between the two nearest ones. */
export function quantile(values: number[], q: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (sorted.length - 1) * q;
  const below = Math.floor(at);
  return sorted[below] + (at - below) * ((sorted[below + 1] ?? sorted[below]) - sorted[below]);
}

// ——— The ways of writing a column ———

export const WRITINGS = ["raw", "zscore", "minmax", "clipped"] as const;
export type Writing = (typeof WRITINGS)[number];

/** A value is first held between floor and ceiling, then shifted and divided. */
export type Column = { floor: number; ceiling: number; shift: number; scale: number };
export type Fitted = { columns: Column[]; write: (rows: Row[]) => Row[] };

const CLIP = 0.01;
const held = (v: number, { floor, ceiling }: Pick<Column, "floor" | "ceiling">) => Math.min(ceiling, Math.max(floor, v));

function columnOf(values: number[], writing: Writing): Column {
  const open = { floor: -Infinity, ceiling: Infinity };
  if (writing === "raw") return { ...open, shift: 0, scale: 1 };
  if (writing === "minmax") {
    const low = Math.min(...values);
    return { ...open, shift: low, scale: Math.max(...values) - low || 1 };
  }
  const bounds = writing === "clipped" ? { floor: quantile(values, CLIP), ceiling: quantile(values, 1 - CLIP) } : open;
  const kept = values.map((v) => held(v, bounds));
  const centre = mean(kept);
  return { ...bounds, shift: centre, scale: Math.sqrt(mean(kept.map((v) => dmath.pow(v - centre, 2)))) || 1 };
}

/** The numbers of a writing, estimated on the training rows, and applied as they are to any rows. */
export function fitWriting(train: Row[], writing: Writing): Fitted {
  const columns = train[0].x.map((_, j) => columnOf(train.map((r) => r.x[j]), writing));
  return { columns, write: (rows) => rows.map((r) => ({ y: r.y, x: r.x.map((v, j) => (held(v, columns[j]) - columns[j].shift) / columns[j].scale) })) };
}

// ——— One client far from all the others ———

/** The yearly income of a client added to the training rows; 0 adds nobody. */
export const EXTREMES = [0, 200_000, 500_000, 2_000_000, 10_000_000];
/** An ordinary income, followed from one writing to the next. */
export const TYPICAL = 36_000;

export const withExtreme = (extreme: number): Row[] => (extreme ? [...TRAIN, { x: [extreme, 0.35], y: 0 }] : TRAIN);

export type Written = {
  column: Column;
  /** The training incomes as written, the added client last. */
  values: number[];
  /** Where the added client is, in `values`'s units. */
  far: number | null;
  low: number;
  high: number;
  /** Nine clients out of ten, the middle ones, lie between these two. */
  mid: [number, number];
  /** The share of the axis, from the lowest to the highest value, that those nine take. */
  share: number;
  /** An ordinary income as written. */
  typical: number;
};

export function column(writing: Writing, extreme: number): Written {
  const rows = withExtreme(extreme);
  const fitted = fitWriting(rows, writing);
  const values = fitted.write(rows).map((r) => r.x[0]);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const mid: [number, number] = [quantile(values, 0.05), quantile(values, 0.95)];
  return {
    column: fitted.columns[0], values, low, high, mid,
    far: extreme ? values[values.length - 1] : null,
    share: (mid[1] - mid[0]) / (high - low),
    typical: fitted.write([{ x: [TYPICAL, 0.35], y: 0 }])[0].x[0],
  };
}

export const K = 15;
const errors = new Map<string, number>();

/** The test error of the nearest neighbours, both columns written the same way. */
export function nearestError(writing: Writing, extreme: number): number {
  const key = `${writing} ${extreme}`;
  let found = errors.get(key);
  if (found === undefined) {
    const rows = withExtreme(extreme);
    const { write } = fitWriting(rows, writing);
    found = errorsByK(write(rows), write(TEST), [K])[0];
    errors.set(key, found);
  }
  return found;
}

// ——— Who minds the unit ———

/** The income is written in euros, in thousands or in millions. */
export const UNITS = [1, 1000, 1_000_000] as const;
export type Unit = (typeof UNITS)[number];

export const LAMBDA = 10;
export const DEPTH = 3;

export type Method = "knn" | "ridge" | "ols" | "tree";
export type Methods = {
  /** The share of the 2 000 test clients each method gets wrong. */
  errors: Record<Method, number>;
  /** What the risk gains for 10 000 euros of income more, and for 10 points of debt more. */
  ridge: [number, number];
  ols: [number, number];
};

/** A straight line through the defaults (0 or 1), with a penalty λ on the squares of its slopes; the intercept is free. */
function line(rows: Row[], lambda: number) {
  const centre = rows[0].x.map((_, j) => mean(rows.map((r) => r.x[j])));
  const level = defaultShare(rows);
  const off = rows.map((r) => r.x.map((v, j) => v - centre[j]));
  const A = centre.map((_, i) => centre.map((_, j) => off.reduce((t, v) => t + v[i] * v[j], 0) + (i === j ? lambda : 0)));
  const b = centre.map((_, i) => off.reduce((t, v, n) => t + v[i] * (rows[n].y - level), 0));
  const slopes = solveLinear(A, b);
  return { slopes, value: (x: number[]) => level + slopes.reduce((t, w, j) => t + w * (x[j] - centre[j]), 0) };
}

const wrong = (rows: Row[], says: (x: number[]) => number) => rows.filter((r) => (says(r.x) > 0.5 ? 1 : 0) !== r.y).length / rows.length;
const compared = new Map<string, Methods>();

export function methods(unit: Unit, standard: boolean): Methods {
  const key = `${unit} ${standard}`;
  let found = compared.get(key);
  if (!found) {
    const inUnit = (rows: Row[]) => rows.map((r) => ({ y: r.y, x: [r.x[0] / unit, r.x[1]] }));
    const scale = standard ? standardiser(inUnit(TRAIN)) : (rows: Row[]) => rows;
    const train = scale(inUnit(TRAIN));
    const test = scale(inUnit(TEST));
    const ridge = line(train, LAMBDA);
    const ols = line(train, 0);
    const tree = grow(train, { maxDepth: DEPTH, minLeaf: 5 });
    // A slope on a standardised column is per standard deviation of the column.
    const spread = [0, 1].map((j) => {
      if (!standard) return 1;
      const values = inUnit(TRAIN).map((r) => r.x[j]);
      const centre = mean(values);
      return Math.sqrt(mean(values.map((v) => dmath.pow(v - centre, 2))));
    });
    const per = (slopes: number[]): [number, number] => [(slopes[0] / spread[0]) * (10000 / unit), (slopes[1] / spread[1]) * 0.1];
    found = {
      errors: { knn: errorsByK(train, test, [K])[0], ridge: wrong(test, ridge.value), ols: wrong(test, ols.value), tree: wrong(test, (x) => probabilityOf(tree, x)) },
      ridge: per(ridge.slopes),
      ols: per(ols.slopes),
    };
    compared.set(key, found);
  }
  return found;
}

// ——— New clients, written with whose numbers ———

export const SOURCES = ["train", "own", "both"] as const;
export type Source = (typeof SOURCES)[number];
export const SIZES = [1, 5, 20, 100, 500];
export const LARGEST = SIZES[SIZES.length - 1];

export type Batch = {
  /** The average risk the model gives the new clients, written with the chosen numbers. */
  announced: number;
  /** Their average true risk, known because they are simulated. */
  real: number;
  /** The share of them that default. */
  observed: number;
  /** The debt ratios as the model reads them: the new clients, and those it learnt from. */
  seen: number[];
  learnt: number[];
};

let credit: number[] | null = null;
/** A logistic regression learnt on the standardised training rows. */
function creditModel(): number[] {
  const rows = standardiser(TRAIN)(TRAIN);
  return (credit ??= fitLogistic(rows.map((r) => [1, ...r.x]), rows.map((r) => r.y), 1, 1000));
}

const batches = new Map<string, Batch>();
/** The debt ratios of the training clients, as the model learnt them. */
const LEARNT = standardiser(TRAIN)(TRAIN).map((r) => r.x[1]);

/** `n` new clients, all `rise` more indebted than usual, written with the numbers of `source`. */
export function batch(rise: number, n: number, source: Source): Batch {
  const key = `${rise} ${n} ${source}`;
  let found = batches.get(key);
  if (!found) {
    const rows = borrowers(203, LARGEST, rise).slice(0, n);
    const reference = source === "train" ? TRAIN : source === "own" ? rows : [...TRAIN, ...rows];
    const written = standardiser(reference)(rows);
    const coefficients = creditModel();
    found = {
      announced: mean(written.map((r) => predictProba(coefficients, [1, ...r.x]))),
      real: mean(rows.map((r) => trueRisk(r.x))),
      observed: defaultShare(rows),
      seen: written.map((r) => r.x[1]),
      learnt: LEARNT,
    };
    batches.set(key, found);
  }
  return found;
}

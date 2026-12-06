import { cellMap } from "../cells";
import { createRng } from "../rng";
import { errorRate, forestProbability, grow, growForest, probabilityOf, sampleRows, WORLDS, type Row, type World } from "./cart";
import { shareAmong } from "./knn";
import { predict, train } from "./net";
import { solveLinear } from "./penalized";
import { sigmoid } from "./regression";
import { decision, fitSvm } from "./svm";

// Decision boundaries, compared: six models learn the same clients, and each
// cuts the plane with the shapes it is able to draw. Everything here is fitted
// in the browser, on simulated clients whose true rule is known.

export const WORLD_IDS: World[] = ["diagonal", "disk", "blocks"];
export const MODELS = ["line", "knn", "tree", "forest", "kernel", "net"] as const;
export type Model = (typeof MODELS)[number];

export const CLIENTS = 200;
export const K = 15;
export const DEPTH = 4;
export const LEAF = 5;
export const TREES = 100;
export const GAMMA = 10;
export const PRICE = 1;
export const HIDDEN = [8, 8];
export const EPOCHS = 200;
/** How far along x₁ the training clients may go. */
export const LIMITS = [0.4, 0.5, 0.6, 0.8, 1];

/** Positive where the model answers "default". */
export type Field = (x: number[]) => number;

const seen = new Map<string, unknown>();
function once<T>(key: string, make: () => T): T {
  if (!seen.has(key)) seen.set(key, make());
  return seen.get(key) as T;
}

/** The training clients; with a limit below 1, none of them lies beyond it. */
export const trainRows = (world: World, limit = 1): Row[] =>
  once(`train ${world} ${limit}`, () => sampleRows(world, 1, 5 * CLIENTS).filter((r) => r.x[0] <= limit).slice(0, CLIENTS));
export const testRows = (world: World): Row[] => once(`test ${world}`, () => sampleRows(world, 901, 2000));

const wrong = (rows: Row[], field: Field) => errorRate(rows, (x) => (field(x) > 0 ? 1 : 0));

/** What the true rule itself gets wrong on the test clients: no model can count on doing better. */
export const bestError = (world: World): number => once(`best ${world}`, () => errorRate(testRows(world), (x) => WORLDS[world](x[0], x[1])));

/** What the true rule gets wrong among the test clients beyond a limit of the data. */
export const bestBeyond = (world: World, limit: number): number | undefined =>
  limit < 1 ? once(`best ${world} ${limit}`, () => errorRate(testRows(world).filter((r) => r.x[0] > limit), (x) => WORLDS[world](x[0], x[1]))) : undefined;

// ——— The six models ———

/** Logistic regression by Newton's method; the two columns are centred, and a very small penalty keeps it finite. */
function logistic(rows: Row[], columns: (a: number, b: number) => number[]): { field: Field; weights: number[] } {
  const design = (x: number[]) => columns(x[0] - 0.5, x[1] - 0.5);
  const size = design(rows[0].x).length;
  let weights = Array<number>(size).fill(0);
  for (let pass = 0; pass < 40; pass++) {
    const slope = weights.map((w) => -0.01 * w);
    const curve = weights.map((_, i) => weights.map((_, j) => (i === j ? 0.01 : 0)));
    for (const r of rows) {
      const z = design(r.x);
      const p = sigmoid(z.reduce((t, v, i) => t + v * weights[i], 0));
      for (let i = 0; i < size; i++) {
        slope[i] += (r.y - p) * z[i];
        for (let j = 0; j < size; j++) curve[i][j] += p * (1 - p) * z[i] * z[j];
      }
    }
    const step = solveLinear(curve, slope);
    weights = weights.map((w, i) => w + step[i]);
  }
  return { field: (x) => design(x).reduce((t, v, i) => t + v * weights[i], 0), weights };
}

const straight = (a: number, b: number) => [1, a, b];
/** The inputs of the network, spread like a standard variable. */
const encoded = (x: number[]) => x.map((v) => (v - 0.5) * Math.sqrt(12));

type Learnt = { field: Field; line?: [number, number, number] };

function learn(model: Model, rows: Row[]): Learnt {
  if (model === "line") {
    const { field, weights: [w0, w1, w2] } = logistic(rows, straight);
    return { field, line: [w0 - 0.5 * (w1 + w2), w1, w2] };
  }
  if (model === "knn") return { field: (x) => shareAmong(rows, x, K) - 0.5 };
  if (model === "tree") {
    const tree = grow(rows, { maxDepth: DEPTH, minLeaf: LEAF });
    return { field: (x) => probabilityOf(tree, x) - 0.5 };
  }
  if (model === "forest") {
    const forest = growForest(rows, TREES, { tries: 1, minLeaf: LEAF, seed: 1 });
    return { field: (x) => forestProbability(forest, TREES, x) - 0.5 };
  }
  if (model === "kernel") {
    const machine = fitSvm(rows, { kind: "rbf", gamma: GAMMA }, PRICE);
    return { field: (x) => decision(machine, x) };
  }
  const samples = rows.map((r) => ({ x: encoded(r.x), y: r.y }));
  const { net } = train(samples, samples.slice(0, 1), "classification", { hidden: HIDDEN, seed: 1, epochs: EPOCHS, eta: 0.03, batch: 16 });
  return { field: (x) => predict(net, encoded(x), "classification") - 0.5 };
}

export type Run = Learnt & {
  rows: Row[];
  /** The share of the test clients it gets wrong. */
  error: number;
  /** The share of its own training clients it gets wrong. */
  train: number;
  /** The test error on each side of the limit of the data; `far` only when there is a limit. */
  near: number;
  far?: number;
};

export function fitted(world: World, model: Model, limit = 1): Run {
  return once(`fit ${world} ${model} ${limit}`, () => {
    const rows = trainRows(world, limit);
    const learnt = learn(model, rows);
    const test = testRows(world);
    return {
      ...learnt,
      rows,
      error: wrong(test, learnt.field),
      train: wrong(rows, learnt.field),
      near: wrong(test.filter((r) => r.x[0] <= limit), learnt.field),
      far: limit < 1 ? wrong(test.filter((r) => r.x[0] > limit), learnt.field) : undefined,
    };
  });
}

// ——— The map ———

export type CellRun = { column: number; row: number; length: number; kind: number };

/** The cells of the unit square cut in side × side, neighbours of one kind joined along each line. */
export function runsOf(kind: (x: number[]) => number, side: number): CellRun[] {
  const cells = cellMap(side, kind);
  const runs: CellRun[] = [];
  cells.forEach((k, c) => {
    const column = c % side;
    const last = runs[runs.length - 1];
    if (column && last.kind === k) last.length++;
    else runs.push({ column, row: Math.floor(c / side), length: 1, kind: k });
  });
  return runs;
}

export const mapRuns = (field: Field, side: number): CellRun[] => runsOf((x) => (field(x) > 0 ? 1 : 0), side);

export type Alone = "default" | "repaid";

/** The only answer the model gives over the square, when its boundary does not cross it. */
export function oneAnswer(field: Field): Alone | undefined {
  const cells = cellMap(60, (x) => field(x) > 0);
  return cells.every((c) => c === cells[0]) ? (cells[0] ? "default" : "repaid") : undefined;
}

// ——— Two models side by side ———

export type Pair = {
  /** The share of the test clients the two models answer differently, and their number. */
  apart: number;
  clients: number;
  errors: [number, number];
  /** Among those clients, the share the first model gets right. */
  firstRight: number;
};

export function compared(world: World, a: Model, b: Model): Pair {
  return once(`pair ${world} ${a} ${b}`, () => {
    const [first, second] = [fitted(world, a), fitted(world, b)];
    const test = testRows(world);
    const differ = test.filter((r) => (first.field(r.x) > 0) !== (second.field(r.x) > 0));
    return {
      apart: differ.length / test.length,
      clients: differ.length,
      errors: [first.error, second.error],
      firstRight: differ.length ? 1 - wrong(differ, first.field) : 0,
    };
  });
}

// ——— The challenges ———

export const CURVES = ["plain", "product", "squares"] as const;
export type Curve = (typeof CURVES)[number];
const CURVE_COLUMNS: Record<Curve, (a: number, b: number) => number[]> = {
  plain: straight,
  product: (a, b) => [1, a, b, a * b],
  squares: (a, b) => [1, a, b, a * a, b * b],
};

export type Judged = { rows: Row[]; field: Field; error: number };

/** A logistic regression on the disk, with the columns it is given. */
export function curved(columns: Curve): Judged {
  return once(`curve ${columns}`, () => {
    const rows = trainRows("disk");
    const { field } = logistic(rows, CURVE_COLUMNS[columns]);
    return { rows, field, error: wrong(testRows("disk"), field) };
  });
}

export type Axes = "plain" | "turned";
/** The difference and the sum of the two columns: the axes turned by an eighth of a turn. */
const turn = (x: number[]) => [x[1] - x[0], x[1] + x[0]];

/** A tree on the diagonal, asked at most `depth` questions in a row about the columns as given. */
export function stairs(columns: Axes, depth: number): Judged {
  return once(`stairs ${columns} ${depth}`, () => {
    const view = columns === "turned" ? turn : (x: number[]) => x;
    const rows = trainRows("diagonal");
    const tree = grow(rows.map((r) => ({ y: r.y, x: view(r.x) })), { maxDepth: depth, minLeaf: LEAF });
    const field: Field = (x) => probabilityOf(tree, view(x)) - 0.5;
    return { rows, field, error: wrong(testRows("diagonal"), field) };
  });
}

/** Beyond this value of x₁ the trend turns round. */
export const BEND_EDGE = 0.65;
/** The client the third challenge follows, far beyond the last training client. */
export const FAR_CLIENT = [0.9, 0.5];
export const COLLECTED = [0, 10, 30, 100];
/** The true risk: it rises with x₁, and falls back beyond the edge. */
export const bendRisk = (a: number): number => (a < BEND_EDGE ? sigmoid(12 * (a - 0.35)) : 0.06);

export function bentRows(seed: number, n: number, low: number, high: number): Row[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => {
    const a = low + (high - low) * rng();
    const b = rng();
    return { x: [a, b], y: rng() < bendRisk(a) ? 1 : 0 };
  });
}

export type Unseen = {
  rows: Row[];
  field: Field;
  /** The test errors below and beyond the edge. */
  near: number;
  far: number;
  /** The risk announced for the far client, for the models that announce one. */
  said?: number;
  truth: number;
};

/** A model learnt on 200 clients below the edge, and on those collected beyond it. */
export function unseen(model: Model, collected: number): Unseen {
  return once(`unseen ${model} ${collected}`, () => {
    const rows = [...bentRows(1, CLIENTS, 0, BEND_EDGE), ...bentRows(51, collected, BEND_EDGE, 1)];
    const { field } = learn(model, rows);
    return {
      rows,
      field,
      near: wrong(bentRows(801, 1000, 0, BEND_EDGE), field),
      far: wrong(bentRows(901, 1000, BEND_EDGE, 1), field),
      said: model === "kernel" ? undefined : model === "line" ? sigmoid(field(FAR_CLIENT)) : field(FAR_CLIENT) + 0.5,
      truth: bendRisk(FAR_CLIENT[0]),
    };
  });
}

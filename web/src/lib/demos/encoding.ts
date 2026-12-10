import { createRng, gaussian } from "../rng";
import { tr } from "../i18n";
import { dmath } from "../dmath";

// Writing a category as numbers before a model sees it (Session 1, step 3b: a sector with K
// values becomes K binary columns; Sessions 4 and 5: categories one-hot encoded for the
// logistic regression and the network; an empty cell is a category "None"). The sales are
// simulated: a price in thousands of euros that depends only on the neighbourhood, so the
// best any model can do is known, and equals the noise.

// In English the names stay in alphabetical order too, as the fiche says: the numbers 0 to 5 follow it.
export const CATEGORIES = tr(
  ["Bord de mer", "Campagne", "Centre", "Gare", "Île", "Université"],
  ["Beachfront", "Countryside", "Downtown", "Rail station", "River island", "University"],
);
/** The true mean price of a sale in each neighbourhood, in thousands of euros: not in the order of the names. */
export const MEANS = [460, 170, 390, 250, 540, 310];
/** What no model can remove: the spread of the prices inside one neighbourhood. */
export const NOISE = 45;
/** The neighbourhood with few sales (part 3), and the one nobody has sold in (the challenge). */
export const RARE = 4;
export const UNSEEN = 5;

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const sd = (v: number[]) => Math.sqrt(mean(v.map((x) => dmath.pow(x - mean(v), 2))));
const rmse = (errors: number[]) => Math.sqrt(mean(errors.map((e) => e * e)));

export type Sale = { cat: number; price: number };

/** Sales in each neighbourhood, `counts[k]` of them in neighbourhood k, mixed in the order drawn. */
export function rowsOf(seed: number, counts: number[]): Sale[] {
  const rng = createRng(seed);
  const rows = counts.flatMap((n, cat) => Array.from({ length: n }, () => ({ cat, price: MEANS[cat] + NOISE * gaussian(rng) })));
  return rows.sort(() => rng() - 0.5);
}

export const TRAIN_COUNTS = [34, 28, 66, 48, 30, 34];
export const TRAIN_ROWS = rowsOf(11, TRAIN_COUNTS);
/** The same number of new sales in each neighbourhood, so that none weighs more than another in the error. */
export const TEST_ROWS = rowsOf(12, CATEGORIES.map(() => 100));

// ——— Least squares, with columns that may repeat one another ———

export type Fit = { beta: number[]; rank: number };

/** The least-squares coefficients; a column already in the span of the earlier ones gets a coefficient of zero. */
export function fit(X: number[][], y: number[]): Fit {
  const p = X[0].length;
  const basis: number[][] = [];
  const kept: number[] = [];
  for (let j = 0; j < p; j++) {
    const column = X.map((row) => row[j]);
    const residual = [...column];
    for (const b of basis) {
      const dot = residual.reduce((t, v, i) => t + v * b[i], 0);
      residual.forEach((_, i) => { residual[i] -= dot * b[i]; });
    }
    const norm = Math.sqrt(residual.reduce((t, v) => t + v * v, 0));
    if (norm > 1e-9 * Math.max(1, Math.sqrt(column.reduce((t, v) => t + v * v, 0)))) {
      basis.push(residual.map((v) => v / norm));
      kept.push(j);
    }
  }
  const r = kept.length;
  // Normal equations on the independent columns, solved by elimination with the largest pivot.
  const A = kept.map((a) => kept.map((b) => X.reduce((t, row) => t + row[a] * row[b], 0)));
  const rhs = kept.map((a) => X.reduce((t, row, i) => t + row[a] * y[i], 0));
  for (let c = 0; c < r; c++) {
    let top = c;
    for (let i = c + 1; i < r; i++) if (Math.abs(A[i][c]) > Math.abs(A[top][c])) top = i;
    [A[c], A[top]] = [A[top], A[c]];
    [rhs[c], rhs[top]] = [rhs[top], rhs[c]];
    for (let i = c + 1; i < r; i++) {
      const f = A[i][c] / A[c][c];
      for (let j = c; j < r; j++) A[i][j] -= f * A[c][j];
      rhs[i] -= f * rhs[c];
    }
  }
  const solved = Array<number>(r).fill(0);
  for (let i = r - 1; i >= 0; i--) {
    solved[i] = (rhs[i] - A[i].slice(i + 1).reduce((t, v, j) => t + v * solved[i + 1 + j], 0)) / A[i][i];
  }
  const beta = Array<number>(p).fill(0);
  kept.forEach((j, i) => { beta[j] = solved[i]; });
  return { beta, rank: r };
}

// ——— The ways of writing a neighbourhood ———

export const SCHEMES = ["codes", "onehot", "drop", "trap"] as const;
export type Scheme = (typeof SCHEMES)[number];
export const ORDERS = ["alphabetical", "price", "shuffled"] as const;
export type Order = (typeof ORDERS)[number];

/** The codes given to the neighbourhoods when the order is chosen at random: it happens to follow no price. */
const SHUFFLED = [4, 1, 5, 2, 0, 3];

const codeOf = (order: Order, cat: number): number => {
  if (order === "alphabetical") return cat;
  if (order === "shuffled") return SHUFFLED[cat];
  return [...CATEGORIES.keys()].sort((a, b) => MEANS[a] - MEANS[b]).indexOf(cat);
};

export type Columns = { names: string[]; row: (cat: number) => number[] };

/** How a neighbourhood becomes the columns of the model. */
export function columnsOf(scheme: Scheme, order: Order = "alphabetical"): Columns {
  const unit = (cat: number, from: number) => CATEGORIES.slice(from).map((_, i) => (i + from === cat ? 1 : 0));
  if (scheme === "codes") return { names: [tr("constante", "constant"), tr("code du quartier", "neighborhood code")], row: (cat) => [1, codeOf(order, cat)] };
  if (scheme === "onehot") return { names: [...CATEGORIES], row: (cat) => unit(cat, 0) };
  if (scheme === "drop") return { names: [tr("constante", "constant"), ...CATEGORIES.slice(1)], row: (cat) => [1, ...unit(cat, 1)] };
  return { names: [tr("constante", "constant"), ...CATEGORIES], row: (cat) => [1, ...unit(cat, 0)] };
}

export type Trial = {
  /** Root mean squared error, in thousands of euros, on the sales the model was fitted on and on new ones. */
  train: number;
  test: number;
  /** The price the model gives each neighbourhood. */
  predicted: number[];
  beta: number[];
  names: string[];
  columns: number;
  /** How many of the columns say something the others do not. */
  rank: number;
};

const answer = (beta: number[], row: number[]) => row.reduce((t, v, j) => t + v * beta[j], 0);

/** Write the neighbourhood, fit on the training sales, judge on 600 new ones. */
export function trial(scheme: Scheme, order: Order = "alphabetical"): Trial {
  const cols = columnsOf(scheme, order);
  const f = fit(TRAIN_ROWS.map((r) => cols.row(r.cat)), TRAIN_ROWS.map((r) => r.price));
  const error = (rows: Sale[]) => rmse(rows.map((r) => answer(f.beta, cols.row(r.cat)) - r.price));
  return {
    train: error(TRAIN_ROWS), test: error(TEST_ROWS),
    predicted: CATEGORIES.map((_, k) => answer(f.beta, cols.row(k))),
    beta: f.beta, names: cols.names, columns: cols.names.length, rank: f.rank,
  };
}

/** The trap: the same predictions from other coefficients, the constant raised by `c` and every neighbourhood lowered by it. */
export const shifted = (beta: number[], c: number): number[] => beta.map((b, j) => (j === 0 ? b + c : b - c));

// ——— A neighbourhood nobody has sold in ———

export const HANDLINGS = ["zeros", "reference", "overall"] as const;
export type Handling = (typeof HANDLINGS)[number];

/** Sales of the neighbourhood left out, and what the model says of it when it has never seen one. */
export function unseenTrial(handling: Handling): { said: number; truth: number; error: number } {
  const train = TRAIN_ROWS.filter((r) => r.cat !== UNSEEN);
  const rows = TEST_ROWS.filter((r) => r.cat === UNSEEN);
  const overall = mean(train.map((r) => r.price));
  let said: number;
  if (handling === "overall") said = overall;
  else {
    // The column of the stranger is all zeros in training: its coefficient is zero whatever the model.
    const cols = columnsOf(handling === "zeros" ? "onehot" : "drop");
    const f = fit(train.map((r) => cols.row(r.cat)), train.map((r) => r.price));
    said = answer(f.beta, cols.row(UNSEEN));
  }
  return { said, truth: mean(rows.map((r) => r.price)), error: rmse(rows.map((r) => said - r.price)) };
}

// ——— A neighbourhood with a few sales ———

export const DRAWS = 30;

/** The mean price of the rare neighbourhood, estimated on `n` of its sales and pulled toward the overall mean as if by `pull` sales of it. */
export function rareEstimates(n: number, pull: number): { estimates: number[]; truth: number; bias: number; spread: number; rmse: number } {
  const estimates = Array.from({ length: DRAWS }, (_, d) => {
    const rows = rowsOf(1000 + d, TRAIN_COUNTS.map((c, k) => (k === RARE ? n : c)));
    const overall = mean(rows.map((r) => r.price));
    const own = rows.filter((r) => r.cat === RARE);
    return n + pull === 0 ? overall : (own.reduce((t, r) => t + r.price, 0) + pull * overall) / (n + pull);
  });
  const truth = MEANS[RARE];
  return { estimates, truth, bias: mean(estimates) - truth, spread: sd(estimates), rmse: rmse(estimates.map((e) => e - truth)) };
}

// ——— A name that is nearly unique ———

const COMMUNES = 120;
/** How far the mean price of a commune is from the others, against NOISE inside one. */
const BETWEEN = 40;

export type CommuneSale = { cat: number; price: number };

/** Few sales in each of many communes: the name of the commune says a little of the price, and is nearly unique. */
export function communes(): { train: CommuneSale[]; test: CommuneSale[] } {
  const rng = createRng(21);
  const effects = Array.from({ length: COMMUNES }, () => BETWEEN * gaussian(rng));
  const draw = (n: number) => Array.from({ length: n }, () => {
    const cat = Math.floor(rng() * COMMUNES);
    return { cat, price: 300 + effects[cat] + NOISE * gaussian(rng) };
  });
  return { train: draw(240), test: draw(600) };
}

export const SALES = communes();

export const TARGET_SCHEMES = ["naive", "folds", "smooth"] as const;
export type TargetScheme = (typeof TARGET_SCHEMES)[number];
const FOLDS = 5;

export type Encoded = { train: number; test: number; baseline: number; slope: number };

/** The mean price of a commune over `rows`, pulled toward `overall` as if by `pull` sales of the commune. */
function communeMean(rows: CommuneSale[], cat: number, overall: number, pull: number): number {
  const own = rows.filter((r) => r.cat === cat);
  return own.length + pull === 0 ? overall : (own.reduce((t, r) => t + r.price, 0) + pull * overall) / (own.length + pull);
}

/**
 * The commune replaced by its mean price, then one slope fitted on that single column. "naive": the mean
 * includes the sale it describes. "folds": the mean comes from the other folds of the training sales.
 * "smooth": the same mean as the naive one, pulled toward the overall mean as if by `pull` sales.
 */
export function targetEncoded(scheme: TargetScheme, pull: number): Encoded {
  const { train, test } = SALES;
  const overall = mean(train.map((r) => r.price));
  const feature = train.map((r, i) => {
    if (scheme === "folds") {
      const others = train.filter((_, j) => j % FOLDS !== i % FOLDS);
      return communeMean(others, r.cat, mean(others.map((o) => o.price)), pull);
    }
    return communeMean(train, r.cat, overall, scheme === "smooth" ? pull : 0);
  });
  const f = fit(feature.map((v) => [1, v]), train.map((r) => r.price));
  const known = (cat: number) => communeMean(train, cat, overall, scheme === "naive" ? 0 : pull);
  return {
    train: rmse(train.map((r, i) => f.beta[0] + f.beta[1] * feature[i] - r.price)),
    test: rmse(test.map((r) => f.beta[0] + f.beta[1] * known(r.cat) - r.price)),
    baseline: rmse(test.map((r) => overall - r.price)),
    slope: f.beta[1],
  };
}

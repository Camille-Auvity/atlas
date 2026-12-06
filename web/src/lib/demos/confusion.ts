import type { Example, Image } from "./cnn";
import type { Digits } from "./digits";
import { clients, fitModel, POPULATION, scored, SEPARATION, type Cells, type Scored } from "./roc";
import { tr } from "../i18n";

// The confusion matrix: its two directions of reading (Session 5, part G), at ten
// classes on the digits of MNIST, and group by group (the audit of Session 2).
// The ten-class matrix, its classifier and the order of scikit-learn go beyond
// the slides.

// ——— Two hundred clients, one square each ———

/** The model is fitted on the population of the ROC fiche, then applied to 200 other clients of whom 44 default, the share of that population. */
const SMALL = { seed: 55, n: 200 };

const populationModel = fitModel(clients(POPULATION.seed, POPULATION.n, SEPARATION.start, POPULATION.rate));

export const smallSample = (): Scored[] => scored(clients(SMALL.seed, SMALL.n, SEPARATION.start, POPULATION.rate), populationModel);

// ——— The course's matrix, and the ways to read it ———

/** The matrix of the course (Session 5): a network on 9 000 test clients, flagged above 0,5. */
export const COURSE_MATRIX: Cells = { tp: 687, fn: 1304, fp: 333, tn: 6676 };

/** The same four numbers as scikit-learn prints them: [[6676, 333], [1304, 687]]. */
export const PRINTED = [COURSE_MATRIX.tn, COURSE_MATRIX.fp, COURSE_MATRIX.fn, COURSE_MATRIX.tp];

type Name = keyof Cells;
/** What each printed number is taken to be, in order of printing: top left, top right, bottom left, bottom right. */
export const LAYOUTS = {
  sklearn: ["tn", "fp", "fn", "tp"],
  slide: ["tp", "fn", "fp", "tn"],
  columns: ["tp", "fp", "fn", "tn"],
  mirror: ["tn", "fn", "fp", "tp"],
} satisfies Record<string, [Name, Name, Name, Name]>;
export type Layout = keyof typeof LAYOUTS;

export function read(layout: Layout): Cells {
  const cells: Cells = { tp: 0, fn: 0, fp: 0, tn: 0 };
  LAYOUTS[layout].forEach((name, i) => {
    cells[name as Name] = PRINTED[i];
  });
  return cells;
}

// ——— Matrices of any size: rows are what was written, columns what was answered ———

export type Matrix = number[][];
export type View = "count" | "row" | "column";
export type Place = { truth: number; answered: number };

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const columnTotal = (m: Matrix, j: number) => sum(m.map((line) => line[j]));
export const total = (m: Matrix): number => sum(m.map(sum));

/** The share of its line a cell holds; none if the line is empty. */
export const rowShare = (m: Matrix, i: number, j: number): number | null => {
  const all = sum(m[i]);
  return all ? m[i][j] / all : null;
};
/** The share of its column a cell holds; none if nothing was answered that way. */
export const columnShare = (m: Matrix, i: number, j: number): number | null => {
  const all = columnTotal(m, j);
  return all ? m[i][j] / all : null;
};
export const recallOf = (m: Matrix, k: number): number | null => rowShare(m, k, k);
export const precisionOf = (m: Matrix, k: number): number | null => columnShare(m, k, k);

export const accuracy = (m: Matrix): number => sum(m.map((line, k) => line[k])) / total(m);
/** The mean of the recalls: every class weighs the same, however many cases it has. */
export const macroRecall = (m: Matrix): number => sum(m.map((_, k) => recallOf(m, k) ?? 0)) / m.length;

/** One class against all the others: the matrix folded back into four cells. */
export function oneVsRest(m: Matrix, k: number): Cells {
  const tp = m[k][k];
  const fn = sum(m[k]) - tp;
  const fp = columnTotal(m, k) - tp;
  return { tp, fn, fp, tn: total(m) - tp - fn - fp };
}

/** The matrix of a test in which every case of one class is there `times` times. */
export const weighted = (m: Matrix, k: number, times: number): Matrix => m.map((line, i) => (i === k ? line.map((v) => v * times) : [...line]));

/** What a cell shows in a view: a number of cases, or a share of its line or column. */
export const shown = (m: Matrix, view: View, i: number, j: number): number =>
  view === "count" ? m[i][j] : ((view === "row" ? rowShare : columnShare)(m, i, j) ?? 0);

/** The error that stands out in a view: the largest cell off the diagonal, the first in reading order when two tie. */
export function topError(m: Matrix, view: View): Place {
  let best = { truth: 0, answered: 1 };
  m.forEach((line, i) => line.forEach((_, j) => {
    if (i !== j && shown(m, view, i, j) > shown(m, view, best.truth, best.answered)) best = { truth: i, answered: j };
  }));
  return best;
}

export function mostConfused(m: Matrix): Place & { count: number } {
  const place = topError(m, "count");
  return { ...place, count: m[place.truth][place.answered] };
}

// ——— The digits, read by the nearest average image ———

export type DigitReading = {
  /** The average of the images learnt from, one per digit. */
  means: Image[];
  matrix: Matrix;
  /** The images never shown that were written `truth` and answered `answered`. */
  cell: (truth: number, answered: number) => Example[];
};

const flat = (image: Image) => Float64Array.from(image.flat());

/**
 * Learns the average image of each digit, then answers, for every image never
 * shown, the digit whose average is closest (squares of the differences, pixel by
 * pixel). Only sums and products: every browser finds the same matrix.
 */
export function readDigits({ train, test }: Digits): DigitReading {
  const side = train[0].image.length;
  const sums = Array.from({ length: 10 }, () => new Float64Array(side * side));
  const seen = Array<number>(10).fill(0);
  for (const { image, label } of train) {
    seen[label]++;
    flat(image).forEach((v, i) => {
      sums[label][i] += v;
    });
  }
  sums.forEach((s, k) => s.forEach((v, i) => {
    s[i] = v / Math.max(1, seen[k]);
  }));

  const answers = test.map(({ image }) => {
    const x = flat(image);
    let best = 0;
    let closest = Infinity;
    sums.forEach((s, k) => {
      let away = 0;
      for (let i = 0; i < x.length; i++) away += (x[i] - s[i]) * (x[i] - s[i]);
      if (away < closest) [best, closest] = [k, away];
    });
    return best;
  });

  const matrix = Array.from({ length: 10 }, () => Array<number>(10).fill(0));
  test.forEach(({ label }, n) => {
    matrix[label][answers[n]]++;
  });

  return {
    means: sums.map((s) => Array.from({ length: side }, (_, r) => Array.from(s.subarray(r * side, (r + 1) * side)))),
    matrix,
    cell: (truth, answered) => test.filter((e, n) => e.label === truth && answers[n] === answered),
  };
}

// ——— Two groups of clients ———

/**
 * Simulated clients: group A defaults twice as often as group B, and all its
 * clients score a little higher too, so that the score carries a trace of the
 * group, as other variables can stand in for a protected one. A model fitted per
 * group absorbs that shift; only the one that cannot see the group feels it.
 */
export const GROUPS = { n: 4000, a: { seed: 21, rate: 0.3, shift: 0.3 }, b: { seed: 22, rate: 0.15, shift: 0 } };

const members = ({ seed, rate, shift }: { seed: number; rate: number; shift: number }) =>
  clients(seed, GROUPS.n, SEPARATION.start, rate).map((o) => ({ s: o.s + shift, y: o.y }));

export type Pair = { a: Scored[]; b: Scored[] };
const scoredGroups = new Map<boolean, Pair>();

/** The probabilities each group gets: from one model fitted per group when the model knows the group, from one model for everybody otherwise. */
export function groups(knows: boolean): Pair {
  let found = scoredGroups.get(knows);
  if (!found) {
    const [a, b] = [members(GROUPS.a), members(GROUPS.b)];
    const one = knows ? null : fitModel([...a, ...b]);
    found = { a: scored(a, one ?? fitModel(a)), b: scored(b, one ?? fitModel(b)) };
    scoredGroups.set(knows, found);
  }
  return found;
}

/** The audit of the course (Session 2): error rates of its credit model at the threshold 0,22, in per cent. */
export const COURSE_AUDIT = [
  { model: tr("avec le sexe", "with sex"), falsePositive: { men: 16.2, women: 14.0 }, falseNegative: { men: 44.3, women: 50.6 } },
  { model: tr("sans le sexe", "without sex"), falsePositive: { men: 13.8, women: 14.3 }, falseNegative: { men: 46.9, women: 50.2 } },
];

/** The two thresholds of the course on the same test set of 10 000 clients (Session 2). */
export const COURSE_THRESHOLDS = [
  { threshold: 0.5, caught: 672, refused: 313, accuracy: 81.8 },
  { threshold: 0.22, caught: 1138, refused: 1160, accuracy: 78.0 },
];

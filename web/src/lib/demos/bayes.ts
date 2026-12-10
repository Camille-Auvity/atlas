import { createRng, gaussian } from "../rng";
import type { Row } from "./cart";
import type { Scored } from "./roc";
import { tr } from "../i18n";
import { dmath } from "../dmath";

// Naive Bayes: Bayes' rule, with the columns taken to be independent inside
// each class. The probability of a class is its prior times one factor per
// clue, so each factor can be estimated on its own. Not in the course slides.

const sigmoid = (z: number) => 1 / (1 + dmath.exp(-z));
const logit = (p: number) => dmath.log(p / (1 - p));

// Words in headlines

export const VOCABULARY = tr(
  ["record", "contrat", "dividende", "hausse", "trimestre", "groupe", "recul", "perte", "dette", "avertissement", "enquête", "grève"],
  ["record", "contract", "dividend", "rise", "quarter", "group", "decline", "loss", "debt", "warning", "inquiry", "strike"],
) as readonly string[];
export const BAD_SHARE = 0.4;
export const WORDS_PER_HEADLINE = 4;
/** How often each word is used, in good news and in bad news; each list sums to 1. */
const USE = {
  good: [0.16, 0.17, 0.15, 0.17, 0.12, 0.12, 0.03, 0.02, 0.03, 0.01, 0.01, 0.01],
  bad: [0.01, 0.03, 0.03, 0.03, 0.12, 0.12, 0.15, 0.17, 0.13, 0.11, 0.05, 0.05],
};

export type Headline = { words: number[]; bad: 0 | 1 };

function draw(shares: number[], u: number): number {
  let total = 0;
  for (let i = 0; i < shares.length; i++) {
    total += shares[i];
    if (u < total) return i;
  }
  return shares.length - 1;
}

/** Simulated headlines: first whether the news is bad, then its words, drawn one by one. */
export function headlines(seed: number, n: number): Headline[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => {
    const bad = rng() < BAD_SHARE ? 1 : 0;
    const shares = bad ? USE.bad : USE.good;
    return { bad, words: Array.from({ length: WORDS_PER_HEADLINE }, () => draw(shares, rng())) };
  });
}

type ByClass<T> = { good: T; bad: T };
export type WordModel = {
  alpha: number;
  /** The share of bad news among the training headlines. */
  prior: number;
  counts: ByClass<number[]>;
  totals: ByClass<number>;
  /** The probability of each word in each class. */
  p: ByClass<number[]>;
};

/** Counts the words of each class; alpha is added to every count (Laplace smoothing). */
export function fitWords(docs: Headline[], alpha: number): WordModel {
  const counts = { good: VOCABULARY.map(() => 0), bad: VOCABULARY.map(() => 0) };
  for (const doc of docs) for (const w of doc.words) counts[doc.bad ? "bad" : "good"][w]++;
  const sum = (a: number[]) => a.reduce((t, v) => t + v, 0);
  const totals = { good: sum(counts.good), bad: sum(counts.bad) };
  const share = (c: "good" | "bad") => counts[c].map((v) => (v + alpha) / (totals[c] + alpha * VOCABULARY.length));
  return { alpha, prior: docs.filter((d) => d.bad === 1).length / docs.length, counts, totals, p: { good: share("good"), bad: share("bad") } };
}

export type Verdict = {
  /** The log-odds of bad news before reading any word. */
  prior: number;
  /** What each word adds to them: the log of its likelihood ratio. */
  weights: number[];
  total: number;
  /** The probability of bad news; not a number when both classes have been ruled out. */
  p: number;
};

export function badness(model: WordModel, words: number[]): Verdict {
  const prior = logit(model.prior);
  const weights = words.map((w) => (model.p.bad[w] === 0 && model.p.good[w] === 0 ? 0 : dmath.log(model.p.bad[w] / model.p.good[w])));
  const total = weights.reduce((t, v) => t + v, prior);
  return { prior, weights, total, p: sigmoid(total) };
}

/** The share of headlines misclassified; one the model cannot decide on counts as read as good news. */
export const wordError = (model: WordModel, docs: Headline[]): number =>
  docs.filter((d) => (badness(model, d.words).p > 0.5 ? 1 : 0) !== d.bad).length / docs.length;

// Measured columns: one bell curve per column and per class

export type Bell = { mean: number; sd: number };
export type GaussianModel = { prior: number; classes: [Bell[], Bell[]] };

export const density = ({ mean, sd }: Bell, v: number): number => dmath.exp(-(dmath.pow((v - mean) / sd, 2)) / 2) / (sd * Math.sqrt(2 * Math.PI));

/** The prior is the share of class 1 in the training rows, unless another one is given. */
export function fitGaussian(rows: Row[], prior?: number): GaussianModel {
  const bells = (y: 0 | 1): Bell[] => {
    const own = rows.filter((r) => r.y === y);
    return rows[0].x.map((_, j) => {
      const mean = own.reduce((t, r) => t + r.x[j], 0) / own.length;
      return { mean, sd: Math.sqrt(own.reduce((t, r) => t + dmath.pow(r.x[j] - mean, 2), 0) / own.length) };
    });
  };
  return { prior: prior ?? rows.filter((r) => r.y === 1).length / rows.length, classes: [bells(0), bells(1)] };
}

const logDensity = ({ mean, sd }: Bell, v: number) => -(dmath.pow((v - mean) / sd, 2)) / 2 - dmath.log(sd);

/** Summed in logarithms: with many columns the product of the densities would underflow. */
export const gaussianProbability = (model: GaussianModel, x: number[]): number =>
  sigmoid(x.reduce((t, v, j) => t + logDensity(model.classes[1][j], v) - logDensity(model.classes[0][j], v), logit(model.prior)));

export const gaussianError = (model: GaussianModel, rows: Row[]): number =>
  rows.filter((r) => (gaussianProbability(model, r.x) > 0.5 ? 1 : 0) !== r.y).length / rows.length;

// Announced probabilities against what happens

export type Bin = { mean: number; share: number; n: number };

/** Groups the predictions by announced probability; the gap is the average distance between announced and observed, weighted by the bins' sizes. */
export function calibration(predictions: Scored[], bins = 10): { bins: Bin[]; gap: number } {
  const groups = Array.from({ length: bins }, () => ({ total: 0, ones: 0, n: 0 }));
  for (const { p, y } of predictions) {
    const g = groups[Math.min(bins - 1, Math.floor(p * bins))];
    g.total += p;
    g.ones += y;
    g.n++;
  }
  const filled = groups.filter((g) => g.n > 0).map((g) => ({ mean: g.total / g.n, share: g.ones / g.n, n: g.n }));
  return { bins: filled, gap: filled.reduce((t, b) => t + (b.n / predictions.length) * Math.abs(b.mean - b.share), 0) };
}

/** Clients described by several financial ratios that all measure the same underlying fragility, each with a little noise of its own. */
export function ratios(seed: number, n: number, columns: number, rate: number): Row[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => {
    const y = rng() < rate ? 1 : 0;
    const fragility = gaussian(rng) + 1.5 * y;
    return { y, x: Array.from({ length: columns }, () => fragility + 0.3 * gaussian(rng)) };
  });
}

/** Keeps every row of the rarer class and as many of the other, as is often done before training. */
export function balanced(rows: Row[]): Row[] {
  const keep = Math.min(rows.filter((r) => r.y === 1).length, rows.filter((r) => r.y === 0).length);
  const taken = [0, 0];
  return rows.filter((r) => taken[r.y]++ < keep);
}

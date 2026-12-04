import { createRng, gaussian } from "../rng";
import type { Row } from "./cart";

// k nearest neighbours (Session 1): no shape is imposed. A new case gets what
// its k most similar past cases got. It assumes only that close inputs give
// close outputs, so it depends entirely on what "close" means.

export type Neighbour = { index: number; distance: number };
type Located = { x: number[] };

const squared = (a: number[], b: number[]) => {
  let total = 0;
  for (let j = 0; j < a.length; j++) total += (a[j] - b[j]) ** 2;
  return total;
};

/** Every row, by increasing straight-line distance to the point. */
const ranked = (rows: Located[], point: number[]) =>
  rows.map((r, index) => ({ index, d: squared(r.x, point) })).sort((a, b) => a.d - b.d || a.index - b.index);

export const nearest = (rows: Located[], point: number[], k: number): Neighbour[] =>
  ranked(rows, point).slice(0, k).map(({ index, d }) => ({ index, distance: Math.sqrt(d) }));

/** The share of defaults among the k nearest rows: the estimated probability of default. */
export const shareAmong = (rows: Row[], point: number[], k: number): number => {
  const close = nearest(rows, point, k);
  return close.reduce((t, n) => t + rows[n.index].y, 0) / close.length;
};

/** The share of rows misclassified, for each k of an increasing list. A tie goes to "no default". */
export function errorsByK(train: Row[], rows: Row[], ks: number[]): number[] {
  const wrong = ks.map(() => 0);
  for (const row of rows) {
    const order = ranked(train, row.x);
    let ones = 0;
    let taken = 0;
    ks.forEach((k, i) => {
      for (; taken < Math.min(k, order.length); taken++) ones += train[order[taken].index].y;
      if ((ones / taken > 0.5 ? 1 : 0) !== row.y) wrong[i]++;
    });
  }
  return wrong.map((w) => w / rows.length);
}

/** The error of each k on folds held out one at a time; the rows are taken to be in no particular order. */
export function crossValidatedErrors(rows: Row[], ks: number[], folds: number): number[] {
  const parts = Array.from({ length: folds }, (_, f) =>
    errorsByK(rows.filter((_, i) => i % folds !== f), rows.filter((_, i) => i % folds === f), ks));
  return ks.map((_, i) => parts.reduce((t, p) => t + p[i], 0) / folds);
}

/** Shifts and scales every column by the mean and the spread it has in the training rows. */
export function standardiser<T extends Located>(train: T[]): (rows: T[]) => T[] {
  const columns = train[0].x.map((_, j) => {
    const mean = train.reduce((t, r) => t + r.x[j], 0) / train.length;
    const sd = Math.sqrt(train.reduce((t, r) => t + (r.x[j] - mean) ** 2, 0) / train.length) || 1;
    return { mean, sd };
  });
  return (rows) => rows.map((r) => ({ ...r, x: r.x.map((v, j) => (v - columns[j].mean) / columns[j].sd) }));
}

/** Adds columns of pure chance, on the same scale as the others. */
export function withNoise(rows: Row[], extra: number, seed: number): Row[] {
  const rng = createRng(seed);
  return rows.map((r) => ({ y: r.y, x: [...r.x, ...Array.from({ length: extra }, () => rng())] }));
}

/** On average over the new rows: the distance to the nearest training row, as a share of the typical distance. */
export function nearness(train: Row[], rows: Row[]): number {
  let total = 0;
  for (const row of rows) {
    let closest = Infinity;
    let sum = 0;
    for (const other of train) {
      const d = Math.sqrt(squared(other.x, row.x));
      sum += d;
      if (d < closest) closest = d;
    }
    total += closest / (sum / train.length);
  }
  return total / rows.length;
}

// A history that drifts

export type Month = { x: number[]; y: number };

/** Months of a price index and a long rate, and the level of a stock index that grows with prices. */
export function history(seed: number, n: number): Month[] {
  const rng = createRng(seed);
  let prices = 100;
  let rate = 6;
  return Array.from({ length: n }, () => {
    prices *= 1 + 0.003 + 0.002 * gaussian(rng);
    rate += 0.04 * (5 - rate) + 0.25 * gaussian(rng);
    const level = 8 * prices - 25 * rate + 25 * gaussian(rng);
    return { x: [prices, rate], y: level };
  });
}

export type Split<T> = { train: T[]; test: T[] };

/** The last share of the months is the test: only the past is used to predict. */
export function chronological<T>(months: T[], share: number): Split<T> {
  const cut = months.length - Math.round(months.length * share);
  return { train: months.slice(0, cut), test: months.slice(cut) };
}

/** The test months are drawn anywhere in the history, as for independent observations. */
export function shuffled<T>(months: T[], share: number, seed: number): Split<T> {
  const rng = createRng(seed);
  const order = months.map((m) => ({ m, u: rng() })).sort((a, b) => a.u - b.u).map((e) => e.m);
  const held = Math.round(months.length * share);
  return { train: order.slice(held), test: order.slice(0, held) };
}

/** Predicts a number: the average over the k nearest training months. */
export const regressNearest = (train: Month[], point: number[], k: number): number => {
  const close = nearest(train, point, k);
  return close.reduce((t, n) => t + train[n.index].y, 0) / close.length;
};

/** The share of the variance of the test values that the predictions explain; negative when worse than their mean. */
export function r2(actual: number[], predicted: number[]): number {
  const mean = actual.reduce((a, b) => a + b, 0) / actual.length;
  const missed = actual.reduce((t, v, i) => t + (v - predicted[i]) ** 2, 0);
  const total = actual.reduce((t, v) => t + (v - mean) ** 2, 0);
  return 1 - missed / total;
}

/** What the vote answers at the centre of each cell of the unit square cut in side × side, row by row from the bottom. */
export function voteMap(train: Row[], k: number, side: number, view: (x: number[]) => number[] = (x) => x): boolean[] {
  return Array.from({ length: side * side }, (_, c) =>
    shareAmong(train, view([((c % side) + 0.5) / side, (Math.floor(c / side) + 0.5) / side]), k) > 0.5);
}

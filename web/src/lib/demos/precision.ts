import { clients, countsAt, fitModel, POPULATION, scored, SEPARATION, type Cells, type Scored } from "./roc";

// Precision, recall and F1 (Session 5, part G), on the simulated credit clients of
// the ROC fiche. The model is fitted once, on the population where 22 % default,
// then applied unchanged to test sets with another share of defaulters.

const model = fitModel(clients(POPULATION.seed, POPULATION.n, SEPARATION.start, POPULATION.rate));

/** A test set in which the given share of clients default, scored by the same model. */
export const evaluation = (rate: number): Scored[] => scored(clients(POPULATION.seed, POPULATION.n, SEPARATION.start, rate), model);

/** The harmonic mean of precision and recall: it stays close to the weaker of the two. */
export const f1 = (precision: number, recall: number): number => (precision + recall ? (2 * precision * recall) / (precision + recall) : 0);

/** The same number read from the confusion matrix: the true negatives do not enter it. */
export const f1FromCells = ({ tp, fp, fn }: Cells): number => (tp ? (2 * tp) / (2 * tp + fp + fn) : 0);

/** Bayes' rule: the share of flagged clients who default, from the two rates and the share of defaulters. */
export const precisionFromRates = (recall: number, falsePositiveRate: number, share: number): number => {
  const flagged = share * recall + (1 - share) * falsePositiveRate;
  return flagged ? (share * recall) / flagged : 0;
};

export type PrPoint = { recall: number; precision: number; /** The lowest probability flagged at this point. */ threshold: number };

/** One point per distinct probability, from the fewest clients flagged to all of them. */
export function prCurve(clientsScored: Scored[]): PrPoint[] {
  const events = clientsScored.filter((c) => c.y === 1).length;
  const sorted = [...clientsScored].sort((a, b) => b.p - a.p);
  const curve: PrPoint[] = [];
  let tp = 0;
  sorted.forEach((c, i) => {
    if (c.y === 1) tp++;
    if (i === sorted.length - 1 || sorted[i + 1].p !== c.p) curve.push({ recall: events ? tp / events : 0, precision: tp / (i + 1), threshold: c.p });
  });
  return curve;
}

/** The highest F1 any threshold reaches on these clients, found by trying every distinct probability. */
export function bestF1(clientsScored: Scored[]): PrPoint & { f1: number } {
  return prCurve(clientsScored)
    .map((p) => ({ ...p, f1: f1(p.precision, p.recall) }))
    .reduce((best, p) => (p.f1 > best.f1 ? p : best));
}

/** The clients counted by probability band, each band split into the four cells the threshold makes. */
export function scoreBins(clientsScored: Scored[], threshold: number, bins: number): Cells[] {
  const inside = Array.from({ length: bins }, () => [] as Scored[]);
  for (const c of clientsScored) inside[Math.min(bins - 1, Math.floor(c.p * bins))].push(c);
  return inside.map((group) => {
    if (group.length === 0) return { tp: 0, fn: 0, fp: 0, tn: 0 };
    const { tp, fn, fp, tn } = countsAt(group, threshold);
    return { tp, fn, fp, tn };
  });
}

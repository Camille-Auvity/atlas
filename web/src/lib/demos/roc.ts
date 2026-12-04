import { createRng, gaussian } from "../rng";
import { newtonPath, probability, type Logit, type Obs } from "./logit";

// Evaluating a classifier (Session 5, part G): the confusion matrix, the
// threshold chosen from the costs, the ROC curve and the AUC. The clients are
// simulated: each has a risk score, shifted upwards for defaulters. A logistic
// regression turns that score into a probability, and everything below is
// computed from those probabilities.

export const POPULATION = { seed: 7, n: 4000, rate: 0.22 };
/** The distance between the two groups, in standard deviations of the score. */
export const SEPARATION = { min: 0, max: 3, start: 1.1 };

/** Clients with a risk score `s`; defaulters (y = 1) score `separation` higher on average. */
export function clients(seed: number, n: number, separation: number, rate: number): Obs[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => {
    const y = rng() < rate ? 1 : 0;
    return { s: gaussian(rng) + separation * y, y };
  });
}

export type Scored = { p: number; y: 0 | 1 };

/** The logistic regression that turns a risk score into a probability of default, fitted on these clients. */
export function fitModel(obs: Obs[]): Logit {
  const path = newtonPath(obs, { b0: 0, b1: 0 }, 40);
  return path[path.length - 1];
}

/** The probability of default each client gets, from a model fitted on them unless one is given. */
export function scored(obs: Obs[], model: Logit = fitModel(obs)): Scored[] {
  return obs.map((o) => ({ p: probability(model, o.s), y: o.y }));
}

export type Cells = { tp: number; fn: number; fp: number; tn: number };
export type Counts = Cells & {
  accuracy: number;
  /** The true-positive rate: the share of defaulters detected. */
  recall: number;
  /** The share of the flagged clients who default. */
  precision: number;
  falsePositiveRate: number;
  /** The accuracy of never flagging anybody, or of flagging everybody. */
  baseline: number;
};

export function rates({ tp, fn, fp, tn }: Cells): Counts {
  const n = tp + fn + fp + tn;
  return {
    tp, fn, fp, tn,
    accuracy: (tp + tn) / n,
    recall: tp + fn ? tp / (tp + fn) : 0,
    precision: tp + fp ? tp / (tp + fp) : 0,
    falsePositiveRate: fp + tn ? fp / (fp + tn) : 0,
    baseline: Math.max(tp + fn, fp + tn) / n,
  };
}

/** Flags every client whose probability exceeds the threshold, and counts what happens. */
export function countsAt(clientsScored: Scored[], threshold: number): Counts {
  const cells = { tp: 0, fn: 0, fp: 0, tn: 0 };
  for (const c of clientsScored) {
    const flagged = c.p > threshold;
    if (c.y === 1) cells[flagged ? "tp" : "fn"]++;
    else cells[flagged ? "fp" : "tn"]++;
  }
  return rates(cells);
}

export type RocPoint = { fpr: number; tpr: number; /** The lowest probability flagged at this point. */ threshold: number };

/** One point per distinct probability, from flagging nobody (0, 0) to flagging everybody (1, 1). */
export function rocCurve(clientsScored: Scored[]): RocPoint[] {
  const events = clientsScored.filter((c) => c.y === 1).length;
  const calm = clientsScored.length - events;
  const sorted = [...clientsScored].sort((a, b) => b.p - a.p);
  const curve: RocPoint[] = [{ fpr: 0, tpr: 0, threshold: 1 }];
  let tp = 0;
  let fp = 0;
  sorted.forEach((c, i) => {
    if (c.y === 1) tp++;
    else fp++;
    if (i === sorted.length - 1 || sorted[i + 1].p !== c.p) curve.push({ fpr: calm ? fp / calm : 0, tpr: events ? tp / events : 0, threshold: c.p });
  });
  return curve;
}

/** Keeps a point only once it is visibly away from the last one kept: a 4,000-client curve has thousands of steps. */
export function thin(curve: RocPoint[], gap = 0.004): RocPoint[] {
  const kept: RocPoint[] = [];
  curve.forEach((p, i) => {
    const last = kept[kept.length - 1];
    if (!last || i === curve.length - 1 || Math.abs(p.fpr - last.fpr) + Math.abs(p.tpr - last.tpr) > gap) kept.push(p);
  });
  return kept;
}

/** The area under the ROC curve, by trapezoids. */
export function auc(curve: RocPoint[]): number {
  let area = 0;
  for (let i = 1; i < curve.length; i++) area += ((curve[i].fpr - curve[i - 1].fpr) * (curve[i].tpr + curve[i - 1].tpr)) / 2;
  return area;
}

/** The same area read as a probability: a random defaulter outscores a random good client, a tie counting for half. */
export function rankAuc(clientsScored: Scored[]): number {
  const sorted = [...clientsScored].sort((a, b) => a.p - b.p);
  let rankSum = 0;
  let events = 0;
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (j < sorted.length && sorted[j].p === sorted[i].p) j++;
    const rank = (i + 1 + j) / 2;
    for (let k = i; k < j; k++) {
      if (sorted[k].y === 1) {
        rankSum += rank;
        events++;
      }
    }
    i = j;
  }
  const calm = sorted.length - events;
  return events && calm ? (rankSum - (events * (events + 1)) / 2) / (events * calm) : 0.5;
}

/** Flagging a client with probability p costs (1 − p)·cFP on average, not flagging costs p·cFN: flag when p exceeds this. */
export const costThreshold = (cFN: number, cFP: number): number => cFP / (cFP + cFN);

/** A missed defaulter costs cFN, a good client refused costs cFP. */
export const totalCost = ({ fn, fp }: Pick<Cells, "fn" | "fp">, cFN: number, cFP: number): number => cFN * fn + cFP * fp;

/** The threshold that minimises the total cost on these clients, found by trying every distinct probability. */
export function cheapest(clientsScored: Scored[], cFN: number, cFP: number): { threshold: number; cost: number } {
  const events = clientsScored.filter((c) => c.y === 1).length;
  const calm = clientsScored.length - events;
  let best = { threshold: 1, cost: cFN * events };
  for (const point of rocCurve(clientsScored)) {
    const cost = cFN * (1 - point.tpr) * events + cFP * point.fpr * calm;
    if (cost < best.cost) best = { threshold: point.threshold, cost };
  }
  return best;
}

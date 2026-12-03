import { fitPolynomial, makeSample, meanLoss } from "./foundations";
import type { Point } from "./penalized";

/** Polynomial regression on the landing page: the visitor's points against points the model never sees. */

const NOISE = 0.18;
export const MAX_DEGREE = 12;

export const startPoints = (): Point[] => makeSample(12, 15, NOISE);
export const unseenPoints = (): Point[] => makeSample(97, 60, NOISE);

export type Score = { degree: number; train: number; test: number };

/** One least-squares fit per degree, scored on both sets of points. */
export const scores = (points: Point[], unseen: Point[]): Score[] =>
  Array.from({ length: MAX_DEGREE }, (_, i) => {
    const f = fitPolynomial(points, i + 1);
    return { degree: i + 1, train: meanLoss(f, points), test: meanLoss(f, unseen) };
  });

export type Reading = "rigide" | "juste" | "souple";

/** A degree within 20 % of the best error on unseen points is a fair one; otherwise it is on one side of the best. */
export function reading(all: Score[], degree: number): Reading {
  const best = all.reduce((a, b) => (b.test < a.test ? b : a));
  if (all[degree - 1].test <= 1.2 * best.test) return "juste";
  return degree < best.degree ? "rigide" : "souple";
}

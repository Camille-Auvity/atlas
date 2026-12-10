import { createRng, gaussian } from "../rng";
import { fitPolynomial, type Model } from "./foundations";
import type { Point } from "./penalized";
import { tr } from "../i18n";
import { dmath } from "../dmath";

// What a model is: a rule with knobs (here a line, a parabola, a curve) whose knobs are found by
// making the rule's error on known cases as small as it can be. The cases are rents of flats, a
// surface and a rent; the real law is known to the simulation and never to the rule.

export type { Model };

/** A flat: its surface (m²), the number of its street (unrelated to its rent), and its monthly rent (€). */
export type Home = { size: number; street: number; rent: number };

export const SIZES: [number, number] = [25, 95];
/** The spread of the rent of flats of the same surface, in euros: what no rule can explain. */
export const NOISE = 60;
export const TRAIN_COUNT = 14;
export const NEW_COUNT = 300;

/** The real mean rent of a flat of this surface: a rent per m² that falls as the flat gets bigger. */
export const truth = (size: number): number => 120 * Math.sqrt(size);

/** n flats, their surfaces spread over the range one per slice, with the same random draws whatever the noise. */
export function makeHomes(seed: number, n: number, noise: number): Home[] {
  const rng = createRng(seed);
  const [from, to] = SIZES;
  return Array.from({ length: n }, (_, i) => {
    const size = from + ((to - from) * (i + 0.15 + 0.7 * rng())) / n;
    const street = 1 + Math.floor(70 * rng());
    return { size, street, rent: truth(size) + noise * gaussian(rng) };
  });
}

export type Input = "size" | "street";
export const INPUT_NAMES: Record<Input, string> = { size: tr("la surface", "the floor area"), street: tr("le numéro de la rue", "the street number") };

/** The cases as a model sees them: the chosen information, then the rent to guess. */
export const view = (homes: Home[], input: Input = "size"): Point[] => homes.map((h) => ({ x: h[input], y: h.rent }));

export const TRAIN_SEED = 4;
export const NEW_SEED = 99;

export const trainHomes = (noise = NOISE): Home[] => makeHomes(TRAIN_SEED, TRAIN_COUNT, noise);
export const newHomes = (noise = NOISE): Home[] => makeHomes(NEW_SEED, NEW_COUNT, noise);

/* --- Rules and their knobs --- */

/** The number of times the rule bends: 0 a constant, 1 a line, 2 a parabola. */
export type Degree = 0 | 1 | 2 | 7;
export const DEGREES: Degree[] = [0, 1, 2, 7];
export const FAMILY_NAMES: Record<Degree, string> = { 0: tr("une constante", "a constant"), 1: tr("une droite", "a line"), 2: tr("une parabole", "a parabola"), 7: tr("une courbe à huit boutons", "a curve with eight knobs") };
export const knobs = (degree: Degree): number => degree + 1;

const average = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;

/** The line a·x + b with its two knobs, the slope and the start. */
export type Line = { slope: number; start: number };
export const lineOf = ({ slope, start }: Line): Model => (x) => slope * x + start;

/** The slope and start with the smallest sum of squared errors: the closed form for a line. */
export function bestLine(points: Point[]): Line {
  const mx = average(points.map((p) => p.x));
  const my = average(points.map((p) => p.y));
  const sxy = points.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0);
  const sxx = points.reduce((s, p) => s + dmath.pow(p.x - mx, 2), 0);
  const slope = sxx === 0 ? 0 : sxy / sxx;
  return { slope, start: my - slope * mx };
}

/** The best rule of a family on these points: the knobs that make its squared error smallest. */
export function fitFamily(points: Point[], degree: Degree): Model {
  if (degree === 0) {
    const mean = average(points.map((p) => p.y));
    return () => mean;
  }
  if (degree === 1) return lineOf(bestLine(points));
  const xs = points.map((p) => p.x);
  const low = Math.min(...xs);
  const high = Math.max(...xs);
  const middle = (low + high) / 2;
  const half = (high - low) / 2 || 1;
  const scaled = fitPolynomial(points.map((p) => ({ x: (p.x - middle) / half, y: p.y })), degree);
  return (x) => scaled((x - middle) / half);
}

/** The root mean squared error of a rule on cases, in euros. */
export const rmse = (rule: Model, points: Point[]): number => Math.sqrt(average(points.map((p) => dmath.pow(p.y - rule(p.x), 2))));

/** The error of the best constant: always answering the mean rent of the cases it was made on. */
export const baselineRule = (points: Point[]): Model => fitFamily(points, 0);

/* --- One trial: a family fitted on the training flats, judged on new ones --- */

export type Trial = {
  degree: Degree;
  rule: Model;
  train: number;
  fresh: number;
  /** The error of always answering the mean training rent, on the same new flats. */
  baseline: number;
  /** The same answer, judged on the training flats it was averaged from. */
  baselineTrain: number;
};

export function trial(degree: Degree, input: Input = "size", noise = NOISE): Trial {
  const seen = view(trainHomes(noise), input);
  const fresh = view(newHomes(noise), input);
  const rule = fitFamily(seen, degree);
  const simplest = baselineRule(seen);
  return { degree, rule, train: rmse(rule, seen), fresh: rmse(rule, fresh), baseline: rmse(simplest, fresh), baselineTrain: rmse(simplest, seen) };
}

/* --- Turning the knobs by hand --- */

export const SLOPE_RANGE = { min: 0, max: 20, step: 0.1 };
export const START_RANGE = { min: 0, max: 1000, step: 10 };

/** The error of a hand-set line on the training flats. */
export const lineError = (line: Line, noise = NOISE): number => rmse(lineOf(line), view(trainHomes(noise)));

/** The error for every setting of the knobs the sliders reach, for drawing the map of errors. */
export function errorMap(cells: number, noise = NOISE): number[][] {
  const seen = view(trainHomes(noise));
  const at = (range: { min: number; max: number }, i: number) => range.min + ((range.max - range.min) * (i + 0.5)) / cells;
  return Array.from({ length: cells }, (_, row) => Array.from({ length: cells }, (_, col) => rmse(lineOf({ slope: at(SLOPE_RANGE, col), start: at(START_RANGE, row) }), seen)));
}

/** The settings of the sliders nearest the best line. */
export function snapped(line: Line): Line {
  const snap = (v: number, r: { min: number; max: number; step: number }) => Math.min(r.max, Math.max(r.min, Math.round((v - r.min) / r.step) * r.step + r.min));
  return { slope: Number(snap(line.slope, SLOPE_RANGE).toFixed(1)), start: snap(line.start, START_RANGE) };
}

/* --- A case beyond the cases seen --- */

export const PREDICT_RANGE = { min: 10, max: 200, step: 5 };

export type Prediction = { said: number; real: number; inside: boolean };

/** What a rule fitted on the training flats says of a flat of this surface, and what such flats really rent for. */
export function predict(degree: Degree, size: number, noise = NOISE): Prediction {
  const rule = fitFamily(view(trainHomes(noise)), degree);
  return { said: rule(size), real: truth(size), inside: size >= SIZES[0] && size <= SIZES[1] };
}

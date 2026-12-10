import { repaired, type Challenge } from "../challenge";
import { fitCurve, fresh, meanError, NOISE, sample, trueGap, wave, type Fitted, type Kind } from "../demos/splines";
import type { Point } from "../demos/penalized";
import { num, powers } from "../format";
import { tr } from "../i18n";

// The broken curves of the polynomials and splines fiche, each on the data its fiche opens with.

export const CURVES = { seed: 3, n: 24 };
/** Where the curve is read beyond the data, which stop at ±0.72. */
export const BEYOND = 0.9;
/** The error on fresh points under which a curve is called good: the noise alone leaves 0.04, and a fit on 24 points never quite reaches it. */
export const GOOD = 0.08;
/** How far from the true curve, beyond the data, a curve may stray. */
export const STRAY = 1;
export const MOST = 22;
/** The sizes of the training set a reader can choose. */
export const SIZES = [14, 24, 60];

export type CurveKnobs = { kind: Kind; size: number; points: number };
export type CurveId = "blowup" | "beyond" | "exact";
export type CurveChallenge = Challenge<CurveKnobs> & { id: CurveId; offers: (keyof CurveKnobs)[] };

const samples = new Map<number, Point[]>();
/** The training points of a given size, drawn once. */
export const pointsOf = (n: number, seed: number = CURVES.seed): Point[] => {
  const key = seed * 1000 + n;
  if (!samples.has(key)) samples.set(key, sample(seed, n));
  return samples.get(key)!;
};
const freshOf = new Map<number, Point[]>();
const freshPoints = (seed: number) => {
  if (!freshOf.has(seed)) freshOf.set(seed, fresh(seed));
  return freshOf.get(seed)!;
};

export type CurveRun = { points: Point[]; fit: Fitted; size: number; train: number; fresh: number; gap: number; beyond: number };

/** A curve of `size` coefficients fitted on the points, and what it gets wrong: on the training points, on fresh ones, and where there are no data. */
export function curveRun(kind: Kind, size: number, n: number = CURVES.n, seed: number = CURVES.seed): CurveRun {
  const points = pointsOf(n, seed);
  const fit = fitCurve(points, kind, size);
  return {
    points, fit, size: Math.min(size, points.length),
    train: meanError(fit.f, points), fresh: meanError(fit.f, freshPoints(seed)), gap: trueGap(fit.f), beyond: Math.abs(fit.f(BEYOND) - wave(BEYOND)),
  };
}

const error = (v: number) => (v >= 100 ? powers(v) : num(v, 3));
export const errorText = error;
const family = (k: Kind) => (k === "polynomial" ? tr("un polynôme", "a polynomial") : k === "cubic" ? tr("une spline cubique", "a cubic spline") : tr("une spline naturelle", "a natural spline"));

const BASE: CurveKnobs = { kind: "polynomial", size: 18, points: CURVES.n };

export const CURVE_CHALLENGES: CurveChallenge[] = [
  {
    id: "blowup", name: tr("Le polynôme qui se tord", "The polynomial that twists"), offers: ["kind", "size"], broken: BASE,
    goal: tr(`Ramenez l’erreur sur des points neufs sous ${num(GOOD, 2)}.`, `Bring the error on fresh points under ${num(GOOD, 2)}.`),
    story: () => {
      const run = curveRun(BASE.kind, BASE.size);
      return tr(`Avec ${BASE.size} coefficients, ${family(BASE.kind)} passe tout près des ${CURVES.n} points (erreur ${error(run.train)}) mais se tord entre eux : sur 200 points neufs, son erreur monte à ${error(run.fresh)}. Le bruit seul en laisserait ${num(NOISE * NOISE, 2)}.`,
        `With ${BASE.size} coefficients, ${family(BASE.kind)} passes close to all ${CURVES.n} points (error ${error(run.train)}) but twists between them: on 200 fresh points its error climbs to ${error(run.fresh)}. The noise alone would leave ${num(NOISE * NOISE, 2)}.`);
    },
    judge: (k) => {
      const run = curveRun(k.kind, k.size);
      const met = run.fresh <= GOOD;
      return {
        measure: [tr("Erreur sur des points neufs", "Error on fresh points"), error(run.fresh)],
        figures: [[tr("Erreur d’entraînement", "Training error"), error(run.train)], [tr("Erreur du bruit seul", "Error of the noise alone"), num(NOISE * NOISE, 2)]],
        repaired: met,
        status: repaired(met, tr(`avec ${run.size} coefficients, ${family(k.kind)} reste proche des points neufs (${error(run.fresh)}).`, `with ${run.size} coefficients, ${family(k.kind)} stays close to fresh points (${error(run.fresh)}).`),
          tr(`l’erreur sur des points neufs vaut encore ${error(run.fresh)}, pour ${num(GOOD, 2)} demandé.`, `the error on fresh points is still ${error(run.fresh)}, against ${num(GOOD, 2)} asked.`)),
      };
    },
  },
  {
    id: "beyond", name: tr("Une courbe qui s’envole hors des données", "A curve that flies off beyond the data"), offers: ["kind", "size"], broken: { ...BASE, size: 8 },
    goal: tr(`Gardez la courbe à moins de ${num(STRAY)} de la vraie courbe en x = ${num(BEYOND, 1)}, où il n’y a plus de points.`,
      `Keep the curve within ${num(STRAY)} of the true curve at x = ${num(BEYOND, 1)}, where there are no more points.`),
    story: () => {
      const run = curveRun("polynomial", 8);
      return tr(`Les points s’arrêtent à x = 0,72. Plus loin, le polynôme à 8 coefficients vaut ${num(run.fit.f(BEYOND), 1)} en x = ${num(BEYOND, 1)}, alors que la vraie courbe y vaut ${num(wave(BEYOND), 1)} : rien ne le retient.`,
        `The points stop at x = 0.72. Further out, the 8-coefficient polynomial is ${num(run.fit.f(BEYOND), 1)} at x = ${num(BEYOND, 1)}, while the true curve is ${num(wave(BEYOND), 1)} there: nothing holds it back.`);
    },
    judge: (k) => {
      const run = curveRun(k.kind, k.size);
      const met = run.beyond <= STRAY;
      return {
        measure: [tr(`Écart à la vraie courbe en x = ${num(BEYOND, 1)}`, `Gap to the true curve at x = ${num(BEYOND, 1)}`), num(run.beyond, 2)],
        figures: [[tr("Valeur de la courbe", "Value of the curve"), num(run.fit.f(BEYOND), 2)], [tr("Vraie valeur", "True value"), num(wave(BEYOND), 2)]],
        repaired: met,
        status: repaired(met, tr(`en x = ${num(BEYOND, 1)}, la courbe ne s’écarte que de ${num(run.beyond, 2)}.`, `at x = ${num(BEYOND, 1)}, the curve strays by only ${num(run.beyond, 2)}.`),
          tr(`la courbe s’écarte encore de ${num(run.beyond, 2)} de la vraie courbe en x = ${num(BEYOND, 1)}.`, `the curve still strays by ${num(run.beyond, 2)} from the true curve at x = ${num(BEYOND, 1)}.`)),
      };
    },
  },
  {
    id: "exact", name: tr("Autant de coefficients que de points", "As many coefficients as points"), offers: ["size", "points"], broken: { kind: "polynomial", size: 14, points: 14 },
    goal: tr(`Ramenez l’erreur sur des points neufs sous ${num(GOOD, 2)}, en changeant le nombre de coefficients ou celui de points.`,
      `Bring the error on fresh points under ${num(GOOD, 2)}, by changing the number of coefficients or the number of points.`),
    story: () => {
      const run = curveRun("polynomial", 14, 14);
      return tr(`14 points et 14 coefficients : le polynôme passe exactement par chaque point (erreur d’entraînement ${error(run.train)}), et se tord entre eux. Sur des points neufs, son erreur est ${error(run.fresh)}.`,
        `14 points and 14 coefficients: the polynomial goes exactly through every point (training error ${error(run.train)}), and twists between them. On fresh points its error is ${error(run.fresh)}.`);
    },
    judge: (k) => {
      const run = curveRun(k.kind, k.size, k.points);
      const met = run.fresh <= GOOD;
      return {
        measure: [tr("Erreur sur des points neufs", "Error on fresh points"), error(run.fresh)],
        figures: [[tr("Erreur d’entraînement", "Training error"), error(run.train)], [tr("Coefficients pour points", "Coefficients for points"), `${run.size} / ${k.points}`]],
        repaired: met,
        status: repaired(met, tr(`${run.size} coefficients pour ${k.points} points : l’erreur sur du neuf tombe à ${error(run.fresh)}.`, `${run.size} coefficients for ${k.points} points: the error on fresh data falls to ${error(run.fresh)}.`),
          tr(`avec ${run.size} coefficients pour ${k.points} points, l’erreur sur du neuf reste à ${error(run.fresh)}.`, `with ${run.size} coefficients for ${k.points} points, the error on fresh data stays at ${error(run.fresh)}.`)),
      };
    },
  },
];

/** The numbers of coefficients the error chart walks through. */
export const COEFFICIENTS = Array.from({ length: MOST - 1 }, (_, i) => i + 2);
export type ByCoefficients = Record<Kind, { train: number[]; fresh: number[] }>;
const walked = new Map<number, ByCoefficients>();

/** The error of every family, on its training points and on fresh ones, for each number of coefficients. */
export function byCoefficients(seed: number = CURVES.seed, n: number = CURVES.n): ByCoefficients {
  const key = seed * 1000 + n;
  if (!walked.has(key)) {
    const out = {} as ByCoefficients;
    for (const kind of ["polynomial", "cubic", "natural"] as const) {
      const runs = COEFFICIENTS.map((m) => curveRun(kind, m, n, seed));
      out[kind] = { train: runs.map((r) => r.train), fresh: runs.map((r) => r.fresh) };
    }
    walked.set(key, out);
  }
  return walked.get(key)!;
}

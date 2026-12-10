import { repaired, type Challenge } from "../challenge";
import { fitLine, lineAt } from "../demos/linear";
import { coverage, DISPERSED, fitPoisson, fresh, meanSquaredError, sample, TRUE, type Obs, type PoissonFit } from "../demos/poisson";
import { num, percentOf } from "../format";
import { tr } from "../i18n";

// The broken count models, each on the data its fiche opens with.

export const COUNTS = { seed: 3, n: 60 };
/** How far left the chart reaches, past the first observation. */
export const LEFT = -1.04;
const TRIALS = 200;
const SLOPE_TOLERANCE = 0.25;
const COVER = 0.9;
const percent = (v: number) => percentOf(v, 0);

export type Model = "linear" | "poisson";
export type CountKnobs = { model: Model; scaled: boolean; offset: boolean };
export type CountId = "negative" | "overdispersed" | "exposure";
export type CountChallenge = Challenge<CountKnobs> & { id: CountId; offers: (keyof CountKnobs)[] };

const cache = new Map<string, Obs[]>();
/** A training sample, drawn once. */
export function obsOf(seed: number, n: number, noise = 0, exposure = false): Obs[] {
  const key = `${seed}/${n}/${noise}/${exposure}`;
  if (!cache.has(key)) cache.set(key, sample(seed, n, { noise, exposure }));
  return cache.get(key)!;
}
const freshCache = new Map<string, Obs[]>();
export function freshOf(seed: number, noise = 0, exposure = false): Obs[] {
  const key = `${seed}/${noise}/${exposure}`;
  if (!freshCache.has(key)) freshCache.set(key, fresh(seed, { noise, exposure }));
  return freshCache.get(key)!;
}

/** A model fitted on a sample: a prediction rule per unit of time, and the fit behind it. */
export type Fitted = { f: (x: number) => number; poisson?: PoissonFit; slope: number };
export function fitModel(model: Model, obs: Obs[], offset = false): Fitted {
  if (model === "linear") {
    const line = fitLine(obs);
    return { f: (x) => lineAt(line, x), slope: line.b };
  }
  const fit = fitPoisson(obs, offset);
  return { f: fit.f, poisson: fit, slope: fit.b };
}

/** The lowest value a model predicts across the chart (from the left edge to x = 1). */
export function lowest(fit: Fitted): number {
  return Math.min(...Array.from({ length: 53 }, (_, i) => fit.f(LEFT + (i * (1 - LEFT)) / 52)));
}
/** The mean squared error of a model on fresh counts. */
export const errorOf = (fit: Fitted, seed: number, noise = 0, exposure = false): number => meanSquaredError(freshOf(seed, noise, exposure), fit.f);

const coverCache = new Map<string, number>();
/** The share of 200 simulated samples whose 95 % interval for the slope holds the true one. */
export function covers(scaled: boolean, n = COUNTS.n, noise = DISPERSED): number {
  const key = `${scaled}/${n}/${noise}`;
  if (!coverCache.has(key)) coverCache.set(key, coverage(TRIALS, n, { noise }, scaled));
  return coverCache.get(key)!;
}

const BASE: CountKnobs = { model: "linear", scaled: false, offset: false };
const name = (m: Model) => (m === "linear" ? tr("une droite", "a straight line") : tr("une régression de Poisson", "a Poisson regression"));

export const COUNT_CHALLENGES: CountChallenge[] = [
  {
    id: "negative", name: tr("Un compte négatif", "A negative count"), offers: ["model"], broken: BASE,
    goal: tr("Faites que le modèle ne prévoie jamais un compte négatif, nulle part sur le graphique.", "Make the model never predict a negative count, anywhere on the chart."),
    story: () => {
      const line = fitModel("linear", obsOf(COUNTS.seed, COUNTS.n));
      return tr(`Les comptes montent vite avec x. Une droite ajustée par moindres carrés prévoit ${num(line.f(LEFT), 2)} appel au bord gauche : un compte ne peut pas être négatif.`,
        `The counts climb fast with x. A straight line fitted by least squares predicts ${num(line.f(LEFT), 2)} calls at the left edge: a count cannot be negative.`);
    },
    judge: (k) => {
      const fit = fitModel(k.model, obsOf(COUNTS.seed, COUNTS.n));
      const low = lowest(fit);
      const met = low >= 0;
      return {
        measure: [tr("Plus petite valeur prédite", "Lowest predicted value"), num(low, 2)],
        figures: [[tr("Pente", "Slope"), num(fit.slope, 2)], [tr("Erreur sur des comptes neufs", "Error on fresh counts"), num(errorOf(fit, COUNTS.seed), 2)]],
        repaired: met,
        status: repaired(met, tr(`${name(k.model)} ne descend jamais sous ${num(low, 2)} : la moyenne reste positive.`, `${name(k.model)} never goes under ${num(low, 2)}: the mean stays positive.`),
          tr(`${name(k.model)} prévoit encore ${num(low, 2)}.`, `${name(k.model)} still predicts ${num(low, 2)}.`)),
      };
    },
  },
  {
    id: "overdispersed", name: tr("Des intervalles trop sûrs", "Intervals too sure"), offers: ["scaled"], broken: { ...BASE, model: "poisson" },
    goal: tr(`Faites que l’intervalle à 95 % de la pente contienne la vraie pente au moins ${percent(COVER)} du temps.`, `Make the 95% interval of the slope hold the true slope at least ${percent(COVER)} of the time.`),
    story: () => {
      const fit = fitPoisson(obsOf(COUNTS.seed, COUNTS.n, DISPERSED));
      return tr(`Les comptes varient bien plus que la moyenne ne le dit : leur dispersion vaut ${num(fit.phi, 1)}, au lieu de 1 pour de vrais comptes de Poisson. L’intervalle de la pente, calculé comme si la variance était la moyenne, est trop étroit : sur ${TRIALS} échantillons, il contient la vraie pente ${percent(covers(false))} du temps, pour 95 % promis.`,
        `The counts vary far more than their mean says: their dispersion is ${num(fit.phi, 1)}, instead of 1 for true Poisson counts. The interval for the slope, computed as if the variance were the mean, is too narrow: over ${TRIALS} samples, it holds the true slope ${percent(covers(false))} of the time, for 95% promised.`);
    },
    judge: (k) => {
      const held = covers(k.scaled);
      const fit = fitPoisson(obsOf(COUNTS.seed, COUNTS.n, DISPERSED));
      const met = held >= COVER;
      return {
        measure: [tr("Part des intervalles qui contiennent la vraie pente", "Share of intervals holding the true slope"), percent(held)],
        figures: [[tr("Dispersion", "Dispersion"), num(fit.phi, 1)], [tr("Demi-largeur de l’intervalle", "Half-width of the interval"), num(1.96 * (k.scaled ? fit.seScaled : fit.se), 2)]],
        repaired: met,
        status: repaired(met, tr(`l’intervalle ${k.scaled ? "corrigé par la dispersion" : "classique"} contient la vraie pente ${percent(held)} du temps.`, `the ${k.scaled ? "dispersion-scaled" : "classic"} interval holds the true slope ${percent(held)} of the time.`),
          tr(`l’intervalle classique ne contient la vraie pente que ${percent(held)} du temps.`, `the classic interval holds the true slope only ${percent(held)} of the time.`)),
      };
    },
  },
  {
    id: "exposure", name: tr("Des durées d’observation différentes", "Different observation times"), offers: ["offset"], broken: { ...BASE, model: "poisson" },
    goal: tr(`Retrouvez la vraie pente, à ${num(SLOPE_TOLERANCE)} près.`, `Recover the true slope, within ${num(SLOPE_TOLERANCE)}.`),
    story: () => {
      const fit = fitPoisson(obsOf(COUNTS.seed, COUNTS.n, 0, true), false);
      return tr(`Chaque compte vient d’une durée d’observation, et les durées sont plus longues quand x est grand. Le modèle les ignore : il met sur le compte de x ce qui vient de la durée, et lit une pente de ${num(fit.b, 2)} au lieu de ${num(TRUE.b, 2)}.`,
        `Each count comes from an observation time, and the times are longer when x is large. The model ignores them: it puts down to x what comes from the time, and reads a slope of ${num(fit.b, 2)} instead of ${num(TRUE.b, 2)}.`);
    },
    judge: (k) => {
      const fit = fitPoisson(obsOf(COUNTS.seed, COUNTS.n, 0, true), k.offset);
      const gap = Math.abs(fit.b - TRUE.b);
      const met = gap <= SLOPE_TOLERANCE;
      return {
        measure: [tr("Écart à la vraie pente", "Gap to the true slope"), num(gap, 2)],
        figures: [[tr("Pente lue", "Slope read"), num(fit.b, 2)], [tr("Vraie pente", "True slope"), num(TRUE.b, 2)]],
        repaired: met,
        status: repaired(met, tr(`la pente lue est ${num(fit.b, 2)}, à ${num(gap, 2)} de la vraie.`, `the slope read is ${num(fit.b, 2)}, ${num(gap, 2)} from the true one.`),
          tr(`la pente lue est ${num(fit.b, 2)}, à ${num(gap, 2)} de la vraie.`, `the slope read is ${num(fit.b, 2)}, ${num(gap, 2)} from the true one.`)),
      };
    },
  },
];

export type Envelope = "constant" | "poisson";
/** The band of ±2 spreads around a fit: the same width everywhere, or the Poisson one (the mean ± 2 √mean). */
export function envelopeOf(kind: Envelope, obs: Obs[]): { low: (x: number) => number; high: (x: number) => number; mid: (x: number) => number } {
  if (kind === "poisson") {
    const fit = fitPoisson(obs);
    return { mid: fit.f, low: (x) => fit.f(x) - 2 * Math.sqrt(fit.f(x)), high: (x) => fit.f(x) + 2 * Math.sqrt(fit.f(x)) };
  }
  const line = fitLine(obs);
  const spread = Math.sqrt(line.ssr / (obs.length - 2));
  return { mid: (x) => lineAt(line, x), low: (x) => lineAt(line, x) - 2 * spread, high: (x) => lineAt(line, x) + 2 * spread };
}

/** The share of fresh counts inside an envelope, in the left, middle and right third of the chart. */
export function envelopeShares(kind: Envelope, obs: Obs[], seed: number): [number, number, number] {
  const band = envelopeOf(kind, obs);
  const rows = freshOf(seed);
  const third = (o: Obs) => (o.x < -0.98 + 1.96 / 3 ? 0 : o.x < -0.98 + (2 * 1.96) / 3 ? 1 : 2);
  return [0, 1, 2].map((k) => {
    const those = rows.filter((o) => third(o) === k);
    return those.filter((o) => o.y >= band.low(o.x) && o.y <= band.high(o.x)).length / those.length;
  }) as [number, number, number];
}

/** The spread of the fresh counts in the right third against the left third. */
export function spreadRatio(seed: number): number {
  const rows = freshOf(seed);
  const sd = (values: number[]) => { const m = values.reduce((s, v) => s + v, 0) / values.length; return Math.sqrt(values.reduce((s, v) => s + (v - m) * (v - m), 0) / values.length); };
  return sd(rows.filter((o) => o.x > 0.33).map((o) => o.y)) / sd(rows.filter((o) => o.x < -0.33).map((o) => o.y));
}

import { repaired, type Challenge } from "../challenge";
import { dmath } from "../dmath";
import { fitGp, GRID, predictGp, sampleCurves, type Gp, type Hyper } from "../demos/gaussian";
import { num, percentOf } from "../format";
import { tr } from "../i18n";
import { createRng, gaussian } from "../rng";

// The points of the Gaussian process fiche, its runs, and the three settings it breaks.

export const truth = (x: number): number => dmath.sin(1.5 * x) + 0.2 * (x - 3);
export const NOISE = 0.2;
export type Point = { x: number; y: number };

const rng = createRng(4);
const drawn: number[] = [...Array.from({ length: 9 }, () => 0.3 + 1.9 * rng()), ...Array.from({ length: 7 }, () => 3.4 + 1.0 * rng())].sort((a, b) => a - b);
/** The sixteen observed points: nine on the left, a gap in the middle, seven on the right, and nothing past 4.4. */
export const POINTS: Point[] = drawn.map((x) => ({ x, y: truth(x) + NOISE * gaussian(rng) }));
/** The order in which points are observed in the first part, so that few of them already spread over the range. */
const shuffle = createRng(8);
export const ORDER: number[] = (() => {
  // A Fisher-Yates shuffle: a random comparator would give a different order in another engine.
  const order = POINTS.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(shuffle() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
})();
export const SEEN = [0, 1, 2, 4, 8, 16];
/** New points, where the observed ones are and in the gap, with their own noise. */
const fresh = createRng(900);
export const NEW_X = Array.from({ length: 400 }, (_, i) => 0.3 + (4.1 * i) / 399);
export const NEW_Y = NEW_X.map((x) => truth(x) + NOISE * gaussian(fresh));
/** The points the chart marks the gap and the far side with. */
export const PROBES = { seen: POINTS[3].x, gap: 2.75, beyond: 5.5 };
export const GAP: [number, number] = [2.2, 3.4];
export const DATA_END = 4.4;

export const LENGTHS = [0.1, 0.2, 0.4, 0.8, 1.6, 3.2];
export const NOISES = [0.01, 0.05, 0.1, 0.2, 0.4, 0.8];
export const AMPLITUDES = [0.2, 0.5, 1, 2];
export const FIRST: Hyper = { length: 0.8, amplitude: 1, noise: 0.2 };
export const SAMPLES = 4;
const percent = (v: number, digits = 0) => percentOf(v, digits);

export type Run = {
  gp: Gp; seen: number;
  mean: number[]; spread: number[];
  curves: number[][];
  /** The distance to the true curve over the new points, in the units of y. */
  rmse: number;
  /** The share of new noisy outputs inside the band of ±1.96 spreads. */
  coverage: number;
  evidence: number;
  /** The spread at three inputs: on a point seen, in the gap, past the data. */
  at: { seen: number; gap: number; beyond: number; prior: number };
};

const runs = new Map<string, Run>();
/** The process after `seen` of the points, fitted once per setting. */
export function run(h: Hyper, seen = POINTS.length, curves = 0): Run {
  const key = `${h.length} ${h.amplitude} ${h.noise} ${seen} ${curves}`;
  let found = runs.get(key);
  if (!found) {
    const kept = ORDER.slice(0, seen);
    const used = seen === POINTS.length ? POINTS : kept.map((i) => POINTS[i]);
    const gp = fitGp(used.map((p) => p.x), used.map((p) => p.y), h);
    const grid = predictGp(gp, GRID);
    const onNew = predictGp(gp, NEW_X);
    // On a point that has been seen, when one has.
    const probes = predictGp(gp, [used.length ? used[Math.min(3, used.length - 1)].x : PROBES.seen, PROBES.gap, PROBES.beyond]);
    found = {
      gp, seen, mean: grid.mean, spread: grid.spread,
      curves: curves ? sampleCurves(gp, GRID, curves, 11) : [],
      rmse: Math.sqrt(NEW_X.reduce((t, x, i) => t + dmath.pow(onNew.mean[i] - truth(x), 2), 0) / NEW_X.length),
      coverage: NEW_Y.filter((y, i) => Math.abs(y - onNew.mean[i]) <= 1.96 * onNew.spread[i]).length / NEW_Y.length,
      evidence: gp.logEvidence,
      at: { seen: probes.spread[0], gap: probes.spread[1], beyond: probes.spread[2], prior: Math.sqrt(h.amplitude * h.amplitude + h.noise * h.noise) },
    };
    runs.set(key, found);
  }
  return found;
}

// The grid of reach and noise, and what the evidence picks

export type Cell = { length: number; noise: number; evidence: number; rmse: number; coverage: number };
let grid: { cells: Cell[]; chosen: Cell; sharpest: Cell } | null = null;
/** The evidence of every reach and noise, the cell that holds the highest, and the one with the lowest error on new points. */
export function evidenceGrid() {
  if (!grid) {
    const cells: Cell[] = [];
    for (const length of LENGTHS) {
      for (const noise of NOISES) {
        const r = run({ length, amplitude: 1, noise });
        cells.push({ length, noise, evidence: r.evidence, rmse: r.rmse, coverage: r.coverage });
      }
    }
    grid = {
      cells,
      chosen: cells.reduce((a, b) => (b.evidence > a.evidence ? b : a)),
      sharpest: cells.reduce((a, b) => (b.rmse < a.rmse ? b : a)),
    };
  }
  return grid;
}

// The broken settings

export type GpKnobs = { length: number; noise: number; amplitude: number };
export type GpId = "short" | "sure" | "faint";
export type GpChallenge = Challenge<GpKnobs> & { id: GpId; offers: (keyof GpKnobs)[] };
const BASE: GpKnobs = { length: 0.1, noise: 0.01, amplitude: 0.2 };
const RMSE_GOAL = 0.2;
const COVER_GOAL = 0.9;

/** What a challenge draws: the other two settings stay where the fiche opens. */
export const hyperOf = (id: GpId, k: GpKnobs): Hyper =>
  id === "short" ? { ...FIRST, length: k.length } : id === "sure" ? { ...FIRST, noise: k.noise } : { ...FIRST, amplitude: k.amplitude };

export const GP_CHALLENGES: GpChallenge[] = [
  {
    id: "short", name: tr("Une portée trop courte", "A reach too short"), offers: ["length"], broken: BASE,
    goal: tr(`Ramenez la distance à la vraie courbe sous ${num(RMSE_GOAL, 1)}, en changeant la portée.`, `Bring the distance to the true curve under ${num(RMSE_GOAL, 1)} by changing the reach.`),
    story: () => {
      const r = run(hyperOf("short", BASE));
      return tr(`Avec une portée de ${num(BASE.length, 1)}, deux points voisins ne se renseignent presque pas : la courbe retombe à sa moyenne entre eux, et s’écarte de ${num(r.rmse, 2)} de la vraie courbe en moyenne.`,
        `With a reach of ${num(BASE.length, 1)}, two neighbouring points hardly inform each other: the curve falls back to its mean between them, and strays by ${num(r.rmse, 2)} from the true curve on average.`);
    },
    judge: (k) => {
      const r = run(hyperOf("short", k));
      const met = r.rmse <= RMSE_GOAL;
      return {
        measure: [tr("Distance à la vraie courbe", "Distance to the true curve"), num(r.rmse, 3)],
        figures: [[tr("Portée", "Reach"), num(k.length, 1)], [tr("Bande de 95 % : part des nouveaux points dedans", "95% band: share of new points inside"), percent(r.coverage)], [tr("Vraisemblance", "Evidence"), num(r.evidence, 1)]],
        repaired: met,
        status: repaired(met, tr("chaque point renseigne ses voisins sur une distance qui comble les trous : la courbe suit la vraie.", "each point informs its neighbours over a distance that fills the gaps: the curve follows the true one."),
          tr("trop courte, la portée laisse la courbe retomber à zéro entre les points ; trop longue, elle l’aplatit.", "too short, the reach lets the curve fall back to zero between points; too long, it flattens it.")),
      };
    },
  },
  {
    id: "sure", name: tr("Un bruit supposé nul", "A noise assumed null"), offers: ["noise"], broken: BASE,
    goal: tr(`Faites contenir à la bande de 95 % au moins ${percent(COVER_GOAL)} des nouveaux points, en changeant le bruit supposé.`, `Make the 95% band hold at least ${percent(COVER_GOAL)} of new points by changing the noise assumed.`),
    story: () => {
      const r = run(hyperOf("sure", BASE));
      return tr(`Le bruit supposé est ${num(BASE.noise, 2)} : le modèle croit chaque point exact, passe par tous, et sa bande est si fine que ${percent(r.coverage)} seulement des nouveaux points y tombent.`,
        `The noise assumed is ${num(BASE.noise, 2)}: the model believes each point exact, goes through all of them, and its band is so thin that only ${percent(r.coverage)} of new points fall in it.`);
    },
    judge: (k) => {
      const r = run(hyperOf("sure", k));
      const met = r.coverage >= COVER_GOAL;
      return {
        measure: [tr("Nouveaux points dans la bande de 95 %", "New points inside the 95% band"), percent(r.coverage)],
        figures: [[tr("Bruit supposé", "Noise assumed"), num(k.noise, 2)], [tr("Distance à la vraie courbe", "Distance to the true curve"), num(r.rmse, 3)], [tr("Vraisemblance", "Evidence"), num(r.evidence, 1)]],
        repaired: met,
        status: repaired(met, tr("le modèle admet que chaque point est bruité : sa courbe cesse de les suivre un à un, et sa bande s’élargit à leur mesure.", "the model admits each point is noisy: its curve stops following them one by one, and its band widens to match."),
          tr("un bruit supposé trop petit rend la bande trop sûre d’elle : montez-le vers le bruit des points.", "a noise assumed too small makes the band too sure of itself: raise it towards the noise of the points.")),
      };
    },
  },
  {
    id: "faint", name: tr("Une amplitude trop faible", "An amplitude too weak"), offers: ["amplitude"], broken: BASE,
    goal: tr(`Ramenez la distance à la vraie courbe sous ${num(RMSE_GOAL, 1)}, en changeant l’amplitude.`, `Bring the distance to the true curve under ${num(RMSE_GOAL, 1)} by changing the amplitude.`),
    story: () => {
      const r = run(hyperOf("faint", BASE));
      return tr(`Avec une amplitude de ${num(BASE.amplitude, 1)}, le modèle juge d’avance que la courbe reste près de zéro : il tire les points vers elle, à ${num(r.rmse, 2)} en moyenne de la vraie courbe, alors que les points s’en écartent bien davantage.`,
        `With an amplitude of ${num(BASE.amplitude, 1)}, the model judges beforehand that the curve stays close to zero: it pulls the points towards it, ${num(r.rmse, 2)} on average from the true curve, while the points stray from it much further.`);
    },
    judge: (k) => {
      const r = run(hyperOf("faint", k));
      const met = r.rmse <= RMSE_GOAL;
      return {
        measure: [tr("Distance à la vraie courbe", "Distance to the true curve"), num(r.rmse, 3)],
        figures: [[tr("Amplitude", "Amplitude"), num(k.amplitude, 1)], [tr("Bande de 95 % : part des nouveaux points dedans", "95% band: share of new points inside"), percent(r.coverage)], [tr("Vraisemblance", "Evidence"), num(r.evidence, 1)]],
        repaired: met,
        status: repaired(met, tr("l’amplitude laisse la courbe s’écarter de zéro autant que les points l’exigent.", "the amplitude lets the curve stray from zero as far as the points demand."),
          tr("une amplitude trop faible tire la courbe vers sa moyenne, même là où les points s’en éloignent.", "an amplitude too weak pulls the curve towards its mean, even where the points move away from it.")),
      };
    },
  },
];

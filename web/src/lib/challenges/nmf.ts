import { repaired, type Challenge } from "../challenge";
import { closest, images, nmf, pcaFit, PARTS, readable, recovered, scaled } from "../demos/nmf";
import { num, percentOf } from "../format";
import { tr } from "../i18n";

// The images of the NMF fiche, its runs, and the three settings it breaks.

export const percent = (v: number, digits = 0) => percentOf(v, digits);
/** The numbers of components, and of update rounds, the sliders walk. */
export const RANKS = [1, 2, 3, 4, 5, 6, 7, 8];
export const ROUNDS = [0, 2, 5, 10, 20, 50, 300];
export const SEEDS = [1, 2, 3, 4, 5, 6];
export const FIRST_RANK = 4;
export const FULL = 300;
/** The images shown beside what is rebuilt from them. */
export const SHOWN = 4;

let table: number[][] | null = null;
export const data = (): number[][] => (table ??= images());

export type Run = {
  r: number;
  rounds: number;
  /** The parts, each scaled to 1, and the images rebuilt from the first few. */
  parts: number[][];
  rebuilt: number[][];
  error: number;
  /** Which true part each component is closest to, and how close. */
  nearest: { part: number; cosine: number }[];
  readable: number;
  recovered: number;
};

const runs = new Map<string, Run>();

/** NMF with `r` components after `rounds` updates, from the start numbered `seed`. */
export function fit(r: number, rounds: number, seed = 1): Run {
  const key = `${r}-${rounds}-${seed}`;
  if (!runs.has(key)) {
    const V = data();
    const m = nmf(V, r, rounds, seed);
    runs.set(key, {
      r, rounds, parts: scaled(m.H),
      rebuilt: m.W.slice(0, SHOWN).map((w) => m.H[0].map((_, q) => m.H.reduce((t, h, k) => t + w[k] * h[q], 0))),
      error: m.error, nearest: m.H.map((h) => closest(h)), readable: readable(m.H), recovered: recovered(m.H),
    });
  }
  return runs.get(key)!;
}

export type Versus = { components: number[][]; error: number; negative: number };
const versus = new Map<number, Versus>();
/** PCA on the same images, with `r` components, each scaled to 1 in absolute value. */
export function pcaRun(r: number): Versus {
  if (!versus.has(r)) {
    const p = pcaFit(data(), r);
    versus.set(r, { components: scaled(p.components), error: p.error, negative: p.negative });
  }
  return versus.get(r)!;
}

export type Curve = { ranks: number[]; nmf: number[]; pca: number[] };
let curve: Curve | null = null;
/** The error of both methods for every number of components. */
export function errorCurve(): Curve {
  return (curve ??= { ranks: RANKS, nmf: RANKS.map((r) => fit(r, FULL).error), pca: RANKS.map((r) => pcaRun(r).error) });
}

/** The smallest number of components after which the error stays within `slack` of its last value. */
export function elbow(slack = 0.1): number {
  const { nmf: e } = errorCurve();
  return RANKS[e.findIndex((v) => v - e[e.length - 1] < slack)];
}

export const TRUE_PARTS = PARTS.length;

// The broken settings

export type NmfKnobs = { rank: number; rounds: number };
export type NmfId = "few" | "many" | "early";
export type NmfChallenge = Challenge<NmfKnobs> & { id: NmfId; offers: (keyof NmfKnobs)[] };
const GOAL = 0.9;

/** What a challenge draws: the setting it does not offer stays where the fiche opens. */
export const knobsOf = (c: NmfChallenge, k: NmfKnobs): NmfKnobs =>
  c.id === "early" ? { rank: FIRST_RANK, rounds: k.rounds } : { rank: k.rank, rounds: FULL };

export const NMF_CHALLENGES: NmfChallenge[] = [
  {
    id: "few", name: tr("Trop peu de composantes", "Too few components"), offers: ["rank"], broken: { rank: 2, rounds: FULL },
    goal: tr(`Faites retrouver toutes les barres par une composante, en changeant le nombre de composantes.`, `Get every bar read by a component by changing the number of components.`),
    story: () => {
      const r = fit(2, FULL);
      return tr(`Avec 2 composantes pour 4 barres, chacune doit en mêler deux : ${percent(r.recovered)} des barres seulement sont lues proprement, et l’erreur reste à ${num(r.error, 2)}.`,
        `With 2 components for 4 bars, each has to mix two: only ${percent(r.recovered)} of the bars are read cleanly, and the error stays at ${num(r.error, 2)}.`);
    },
    judge: (k) => {
      const r = fit(k.rank, FULL);
      const met = r.recovered >= 1;
      return {
        measure: [tr("Barres retrouvées", "Bars recovered"), percent(r.recovered)],
        figures: [[tr("Composantes", "Components"), String(k.rank)], [tr("Composantes lisibles", "Readable components"), percent(r.readable)], [tr("Erreur de reconstruction", "Reconstruction error"), num(r.error, 3)]],
        repaired: met,
        status: repaired(met, tr("chaque barre a sa composante : l’erreur est tombée là où elle ne baisse presque plus.", "each bar has its component: the error has fallen to where it hardly goes down any more."),
          tr("avec trop peu de composantes, chacune mêle plusieurs barres ; il en faut au moins autant que de parties.", "with too few components, each mixes several bars; at least as many as there are parts are needed.")),
      };
    },
  },
  {
    id: "many", name: tr("Trop de composantes", "Too many components"), offers: ["rank"], broken: { rank: 8, rounds: FULL },
    goal: tr(`Faites que chaque composante soit une barre lisible, au moins ${percent(GOAL)} d’entre elles, en changeant leur nombre.`, `Make each component a readable bar, at least ${percent(GOAL)} of them, by changing their number.`),
    story: () => {
      const r = fit(8, FULL);
      const four = fit(4, FULL);
      return tr(`Avec 8 composantes pour 4 barres, toutes les barres sont lues, mais la moitié des composantes sont des doublons ou des morceaux : ${percent(r.readable)} seulement sont lisibles, et l’erreur n’a baissé que de ${num(four.error - r.error, 3)} par rapport à 4.`,
        `With 8 components for 4 bars, every bar is read, but half of the components are copies or fragments: only ${percent(r.readable)} are readable, and the error has gone down by only ${num(four.error - r.error, 3)} compared with 4.`);
    },
    judge: (k) => {
      const r = fit(k.rank, FULL);
      const met = r.readable >= GOAL;
      return {
        measure: [tr("Composantes lisibles", "Readable components"), percent(r.readable)],
        figures: [[tr("Composantes", "Components"), String(k.rank)], [tr("Barres retrouvées", "Bars recovered"), percent(r.recovered)], [tr("Erreur de reconstruction", "Reconstruction error"), num(r.error, 3)]],
        repaired: met,
        status: repaired(met, tr("chaque composante est une barre, ni copie ni morceau.", "each component is a bar, neither a copy nor a fragment."),
          tr("trop de composantes se partagent les barres : l’erreur baisse à peine et la lecture se brouille. Regardez où l’erreur cesse de chuter.", "too many components share the bars: the error hardly goes down and the reading gets blurred. Look where the error stops falling.")),
      };
    },
  },
  {
    id: "early", name: tr("Un calcul arrêté trop tôt", "A computation stopped too early"), offers: ["rounds"], broken: { rank: FIRST_RANK, rounds: 2 },
    goal: tr(`Faites que chaque composante soit une barre lisible, au moins ${percent(GOAL)} d’entre elles, en changeant le nombre de mises à jour.`, `Make each component a readable bar, at least ${percent(GOAL)} of them, by changing the number of updates.`),
    story: () => {
      const r = fit(FIRST_RANK, 2);
      return tr(`Après 2 mises à jour seulement, les composantes sont encore des taches : ${percent(r.readable)} sont lisibles, et l’erreur vaut ${num(r.error, 2)}, au lieu de ${num(fit(FIRST_RANK, FULL).error, 2)} une fois le calcul fini.`,
        `After only 2 updates, the components are still blotches: ${percent(r.readable)} are readable, and the error is ${num(r.error, 2)}, instead of ${num(fit(FIRST_RANK, FULL).error, 2)} once the computation is done.`);
    },
    judge: (k) => {
      const r = fit(FIRST_RANK, k.rounds);
      const met = r.readable >= GOAL;
      return {
        measure: [tr("Composantes lisibles", "Readable components"), percent(r.readable)],
        figures: [[tr("Mises à jour", "Updates"), String(k.rounds)], [tr("Erreur de reconstruction", "Reconstruction error"), num(r.error, 3)], [tr("Barres retrouvées", "Bars recovered"), percent(r.recovered)]],
        repaired: met,
        status: repaired(met, tr("assez de mises à jour pour que chaque composante se resserre sur sa barre.", "enough updates for each component to tighten onto its bar."),
          tr("chaque mise à jour rapproche les composantes des barres ; il en faut davantage.", "each update brings the components closer to the bars; more are needed.")),
      };
    },
  },
];

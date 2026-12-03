import { repaired, type Challenge } from "../challenge";
import {
  correlation, pca, planePca, rateCloud, rebuild, rebuildError, scoreOf, standardizePlane, yieldChanges, yieldLevels,
  type Pca, type Point2,
} from "../demos/pca";
import { fr } from "../format";

// The principal components fiche: what the page computes, and the broken analyses of its second moment.

const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;
const degrees = (v: number) => `${fr(v, 0)}°`;

export const CRISIS: Point2 = [150, -150];
export const CLOUD_SEED = 4;
export const CURVE_SEED = 1;

/** The cloud as it is analysed: possibly with the 2-year rate in % and standardized. */
export function analysed(raw: Point2[], mixed: boolean, standard: boolean): Point2[] {
  const units: Point2[] = mixed ? raw.map(([a, b]) => [a / 100, b]) : raw;
  return standard ? standardizePlane(units) : units;
}

export function curveData(seed: number) {
  const changes = yieldChanges(seed);
  return { changes, levels: yieldLevels(changes), later: yieldChanges(seed + 100, 200, "new"), usual: pca(changes) };
}
export type Sets = ReturnType<typeof curveData>;
export type Curve = { data: "changes" | "levels"; era: "usual" | "new"; weights: "old" | "own" };
export const USUAL: Curve = { data: "changes", era: "usual", weights: "old" };

/** Share of the variance of `rows` found along each of the first components of `model`. */
export function sharesOn(model: Pca, rows: number[][], count = 8): number[] {
  const total = pca(rows).values.reduce((t, v) => t + v, 0);
  return Array.from({ length: count }, (_, k) => {
    const scores = rows.map((r) => scoreOf(model, r, k));
    const mean = scores.reduce((t, v) => t + v, 0) / scores.length;
    return scores.reduce((t, v) => t + (v - mean) ** 2, 0) / (scores.length - 1) / total;
  });
}

/** The month whose shape the first component alone misses the most. */
export function shapiest(model: Pca, rows: number[][]): number {
  const missed = rows.map((r) => rebuild(model, r, 1).reduce((t, v, j) => t + Math.abs(v - rebuild(model, r, 3)[j]), 0));
  return missed.indexOf(Math.max(...missed));
}

export const monthError = (row: number[], back: number[]) => row.reduce((t, v, j) => t + Math.abs(v - back[j]), 0) / row.length;

export function chosen(sets: Sets, curve: Curve) {
  const rows = curve.data === "levels" ? sets.levels : curve.era === "new" ? sets.later : sets.changes;
  const own = rows === sets.changes ? sets.usual : pca(rows);
  const model = curve.data === "changes" && curve.era === "new" && curve.weights === "old" ? sets.usual : own;
  return { rows, model };
}

// ---- The broken analyses ----

export type PcaKnobs = {
  mixed: boolean; standard: boolean; crisis: boolean; kept: number;
  data: "changes" | "levels"; weights: "old" | "own";
};
export type PcaId = "units" | "crisis" | "single" | "levels" | "era";
export type PcaChallenge = Challenge<PcaKnobs> & { id: PcaId; offers: (keyof PcaKnobs)[] };

const BASE: PcaKnobs = { mixed: false, standard: false, crisis: false, kept: 3, data: "changes", weights: "old" };
const DIAGONAL = [30, 60]; // angle of PC1 that counts as the common movement of the two rates
const CALM = 0.85; // share of PC1 that counts as undisturbed
const ENOUGH = 0.97; // share of the variance worth keeping
const STILL = 0.3; // correlation of PC1 with the date that counts as no drift
const CLOSE = 1.5; // times the error of re-estimated weights that counts as repaired

let memory: Sets | null = null;
const sets = (): Sets => (memory ??= curveData(CURVE_SEED));

/** The cloud of the two-rate challenges, as it is analysed. */
export function cloudRun(id: PcaId, k: PcaKnobs) {
  const base = rateCloud(CLOUD_SEED);
  const raw: Point2[] = id === "crisis" && k.crisis ? [...base, CRISIS] : base;
  const mixed = id === "units" && k.mixed;
  const standard = id === "units" && k.standard;
  const points = analysed(raw, mixed, standard);
  return { raw, points, mixed, standard, plane: planePca(points), calm: planePca(base) };
}

/** The curve of the three-component challenges: the months, the weights, and the components kept. */
export function curveRun(id: PcaId, k: PcaKnobs) {
  const s = sets();
  const curve: Curve = id === "levels" ? { data: k.data, era: "usual", weights: "old" }
    : id === "era" ? { data: "changes", era: "new", weights: k.weights } : USUAL;
  const { rows, model } = chosen(s, curve);
  const kept = id === "single" ? k.kept : 3;
  const month = id === "single" ? shapiest(s.usual, s.changes) : id === "era" ? shapiest(s.usual, s.later) : 0;
  return { sets: s, curve, rows, model, kept, month: Math.min(month, rows.length - 1) };
}

/** The vertical range of the month chart: levels around their own values, changes around zero. */
export function monthRange(row: number[], levels: boolean) {
  if (levels) return { low: Math.floor(Math.min(...row) / 100 - 1) * 100, high: Math.ceil(Math.max(...row) / 100 + 1) * 100 };
  const high = Math.max(80, Math.ceil((1.4 * Math.max(...row.map(Math.abs))) / 20) * 20);
  return { low: -high, high };
}

export const dated = (rows: number[][], model: Pca) => {
  const scores = rows.map((r) => scoreOf(model, r, 0));
  return correlation(scores, scores.map((_, i) => i));
};

export const PCA_CHALLENGES: PcaChallenge[] = [
  {
    id: "units", name: "Mélanger les unités", offers: ["mixed", "standard"], broken: { ...BASE, mixed: true },
    goal: `Remettez PC1 sur la diagonale : un angle entre ${DIAGONAL[0]}° et ${DIAGONAL[1]}°.`,
    story: () => {
      const { plane } = cloudRun("units", { ...BASE, mixed: true });
      const fair = cloudRun("units", { ...BASE, mixed: true, standard: true }).plane;
      return `Le taux à 2 ans passe en % : ses nombres deviennent 100 fois plus petits. PC1 se couche à ${degrees(plane.angle)}, sur le seul 10 ans, et « explique » ${percent(plane.share)}. Standardisées, les mêmes données donnent ${degrees(fair.angle)} et ${percent(fair.share)}.`;
    },
    judge: (k) => {
      const { plane } = cloudRun("units", k);
      const met = plane.angle >= DIAGONAL[0] && plane.angle <= DIAGONAL[1];
      return {
        measure: ["Angle de PC1", degrees(plane.angle)],
        figures: [["Part de PC1", percent(plane.share)], ["Données", `${k.mixed ? "2 ans en %" : "en pb"}, ${k.standard ? "standardisées" : "brutes"}`]],
        repaired: met,
        status: repaired(met, "les deux taux comptent à égalité dans la direction de plus grande variance.",
          `PC1 est à ${degrees(plane.angle)} : l’unité décide à elle seule de la direction.`),
      };
    },
  },
  {
    id: "crisis", name: "Ajouter un mois de crise", offers: ["crisis"], broken: { ...BASE, crisis: true },
    goal: `Ramenez la part de PC1 au-dessus de ${percent(CALM, 0)}.`,
    story: () => {
      const { plane, calm } = cloudRun("crisis", { ...BASE, crisis: true });
      return `Un seul mois de crise ajouté aux ${rateCloud(CLOUD_SEED).length} (2 ans +150 pb, 10 ans −150 pb) : la variance le long de PC2 passe de ${fr(calm.small, 0)} à ${fr(plane.small, 0)} pb², et la part de PC1 tombe de ${percent(calm.share)} à ${percent(plane.share)}.`;
    },
    judge: (k) => {
      const { plane, raw } = cloudRun("crisis", k);
      const met = plane.share > CALM;
      return {
        measure: ["Part de PC1", percent(plane.share)],
        figures: [["Mois analysés", String(raw.length)], ["Angle de PC1", degrees(plane.angle)]],
        repaired: met,
        status: repaired(met, "sans ce mois, PC1 décrit de nouveau presque toute la variance.",
          `la part de PC1 reste à ${percent(plane.share)} : un seul mois déplace PC2 et fait baisser PC1.`),
      };
    },
  },
  {
    id: "single", name: "Garder une seule composante", offers: ["kept"], broken: { ...BASE, kept: 1 },
    goal: `Gardez assez de composantes pour conserver ${percent(ENOUGH, 0)} de la variance.`,
    story: () => {
      const { sets: s, month } = curveRun("single", { ...BASE, kept: 1 });
      const row = s.changes[month];
      return `Mois ${month + 1} : avec le seul niveau, l’erreur moyenne vaut ${fr(monthError(row, rebuild(s.usual, row, 1)), 1)} pb ; avec le niveau, la pente et la courbure, ${fr(monthError(row, rebuild(s.usual, row, 3)), 1)} pb.`;
    },
    judge: (k) => {
      const { rows, model, kept } = curveRun("single", k);
      const share = sharesOn(model, rows).slice(0, kept).reduce((t, v) => t + v, 0);
      const met = share >= ENOUGH;
      return {
        measure: ["Variance gardée", percent(share)],
        figures: [["Composantes gardées", String(kept)], ["Erreur sur tous les mois (pb)", fr(rebuildError(model, rows, kept), 1)]],
        repaired: met,
        status: repaired(met, `${kept} composantes suffisent à reconstruire la courbe presque sans perte.`,
          `avec ${kept} composante${kept > 1 ? "s" : ""}, il manque encore ${percent(ENOUGH - share)} de variance à garder.`),
      };
    },
  },
  {
    id: "levels", name: "Analyser les niveaux", offers: ["data"], broken: { ...BASE, data: "levels" },
    goal: `Faites que le score de PC1 ne suive plus la date : une corrélation sous ${fr(STILL, 1)} en valeur absolue.`,
    story: () => {
      const { sets: s, model, rows } = curveRun("levels", { ...BASE, data: "levels" });
      return `Sur les niveaux, PC1 « explique » ${percent(model.shares[0])}, contre ${percent(s.usual.shares[0])} sur les variations. Son score a une corrélation de ${fr(dated(rows, model), 2)} avec la date : il décrit surtout la dérive des taux.`;
    },
    judge: (k) => {
      const { rows, model } = curveRun("levels", k);
      const drift = dated(rows, model);
      const met = Math.abs(drift) < STILL;
      return {
        measure: ["Score PC1 contre la date", fr(drift, 2)],
        figures: [["Part de PC1", percent(model.shares[0])], ["Données", k.data === "levels" ? "niveaux" : "variations"]],
        repaired: met,
        status: repaired(met, "PC1 ne décrit plus la dérive : c’est un mouvement de la courbe.",
          `le score de PC1 a une corrélation de ${fr(drift, 2)} avec la date : il suit le passage du temps.`),
      };
    },
  },
  {
    id: "era", name: "Changer d’époque", offers: ["weights"], broken: { ...BASE, weights: "old" },
    goal: `Reconstruisez la nouvelle époque avec une erreur moyenne sous ${fr(CLOSE, 1)} fois celle de poids réestimés.`,
    story: () => {
      const { sets: s, rows } = curveRun("era", BASE);
      return `Les poids appris sur l’époque habituelle reconstruisent la nouvelle (taux courts bloqués, très long terme autonome) avec ${fr(rebuildError(s.usual, rows, 3), 1)} pb d’erreur moyenne, contre ${fr(rebuildError(pca(rows), rows, 3), 1)} pb avec des poids réestimés.`;
    },
    judge: (k) => {
      const { rows, model } = curveRun("era", k);
      const own = rebuildError(pca(rows), rows, 3);
      const error = rebuildError(model, rows, 3);
      const met = error < CLOSE * own;
      return {
        measure: ["Erreur sur tous les mois (pb)", fr(error, 1)],
        figures: [["Poids réestimés (pb)", fr(own, 1)], ["Poids utilisés", k.weights === "old" ? "appris avant" : "réestimés"]],
        repaired: met,
        status: repaired(met, "les poids décrivent la courbe de cette époque.",
          `l’erreur vaut ${fr(error, 1)} pb contre ${fr(own, 1)} avec des poids réestimés : ces poids appartiennent à une autre époque.`),
      };
    },
  },
];

import { dmath } from "../dmath";
import { repaired, type Challenge } from "../challenge";
import {
  alertQuality, auc, aucByTrees, flagTop, hitsAtK, isolationForest, sampleWorld, scoresOf, ISOLATION, type IForest, type World,
} from "../demos/isolation";
import { fixed, percentOf } from "../format";
import { tr } from "../i18n";
import type { Row } from "../demos/cart";

export const ISO = { seed: 1, trees: 100 };
export type IsoSetup = { world: World; trees: number; subsample: number };

export type IsoRun = {
  rows: Row[];
  forest: IForest;
  anomalies: boolean[];
  /** The score of every point, with all the trees. */
  scores: number[];
  auc: number;
  /** The anomalies among as many of the highest scores. */
  hits: number;
  /** The planted anomalies. */
  planted: number;
  /** The AUC after 1, 2, … trees. */
  history: number[];
};

const runs = new Map<string, IsoRun>();
/** A forest grown once for each setup (the first `trees` of the same seed are the same trees whatever their number). */
export function isoRun(setup: IsoSetup): IsoRun {
  const key = `${setup.world}/${setup.trees}/${setup.subsample}`;
  const found = runs.get(key);
  if (found) return found;
  const rows = sampleWorld(setup.world);
  const points = rows.map((r) => r.x);
  const anomalies = rows.map((r) => r.y === 1);
  const forest = isolationForest(points, { trees: setup.trees, subsample: setup.subsample, seed: ISO.seed });
  const scores = scoresOf(forest, points);
  const run: IsoRun = {
    rows, forest, anomalies, scores, auc: auc(scores, anomalies), hits: hitsAtK(scores, anomalies), planted: ISOLATION.anomalies[setup.world],
    history: aucByTrees(forest, points, anomalies),
  };
  runs.set(key, run);
  return run;
}

// ——— The broken fits ———

export const SUBSAMPLES = [8, 16, 32, 64, 256];
export const TREE_COUNTS = [1, 3, 10, 30, 100];
/** The share of the anomalies that the highest scores must find, and what an alert must catch. */
export const MASK_GOAL = 0.9;
export const FEW_GOAL = 11;
export const PRECISION_GOAL = 0.8;
export const RECALL_GOAL = 0.9;

export type Rule = "above50" | "above60" | "above70" | "top5" | "top20";
export const RULES: Rule[] = ["above50", "above60", "above70", "top5", "top20"];
export const flagsOf = (rule: Rule, scores: number[]): boolean[] =>
  rule === "top5" ? flagTop(scores, 0.05) : rule === "top20" ? flagTop(scores, 0.2) : scores.map((s) => s > (rule === "above50" ? 0.5 : rule === "above60" ? 0.6 : 0.7));
export const ruleName = (rule: Rule): string => ({
  above50: tr("score au-dessus de 0,5", "score above 0.5"),
  above60: tr("score au-dessus de 0,6", "score above 0.6"),
  above70: tr("score au-dessus de 0,7", "score above 0.7"),
  top5: tr("les 5 % de scores les plus hauts", "the highest 5 % of scores"),
  top20: tr("les 20 % de scores les plus hauts", "the highest 20 % of scores"),
}[rule]);

const percent = (v: number) => percentOf(v, 0);
/** A count, written whole. */
export const count = (v: number) => fixed(v, 0);

export type IsoKnobs = { subsample: number; trees: number; rule: Rule };
export type IsoId = "mask" | "few" | "alerts";
export type IsoChallenge = Challenge<IsoKnobs> & { id: IsoId; offers: (keyof IsoKnobs)[]; world: World; subsampleOf: (k: IsoKnobs) => number };

/** The setup a challenge judges: its own world, and the subsample and the trees it fixes or offers. */
export const setupOf = (id: IsoId, k: IsoKnobs): IsoSetup =>
  id === "mask" ? { world: "group", trees: ISO.trees, subsample: k.subsample }
    : id === "few" ? { world: "round", trees: k.trees, subsample: 16 }
      : { world: "round", trees: ISO.trees, subsample: 256 };

export const ISO_CHALLENGES: IsoChallenge[] = [
  {
    id: "mask", name: tr("Un groupe d’anomalies qui se cache", "A group of anomalies that hides"), offers: ["subsample"], world: "group", subsampleOf: (k) => k.subsample,
    broken: { subsample: 256, trees: ISO.trees, rule: "above60" },
    goal: tr(`Retrouvez au moins ${percent(MASK_GOAL)} des anomalies parmi les scores les plus hauts.`, `Find at least ${percent(MASK_GOAL)} of the anomalies among the highest scores.`),
    story: () => {
      const run = isoRun(setupOf("mask", { subsample: 256, trees: ISO.trees, rule: "above60" }));
      return tr(`${run.planted} clients très proches les uns des autres, loin du nuage : sur un échantillon de 256 points, ils sont assez nombreux pour s’isoler difficilement entre eux. Parmi les ${run.planted} scores les plus hauts, ${run.hits} sont de vraies anomalies.`,
        `${run.planted} clients very close to one another, far from the cloud: in a sample of 256 points there are enough of them to hardly isolate one another. Among the ${run.planted} highest scores, ${run.hits} are real anomalies.`);
    },
    judge: (k) => {
      const run = isoRun(setupOf("mask", k));
      const met = run.hits >= MASK_GOAL * run.planted;
      return {
        measure: [tr("Anomalies parmi les scores les plus hauts", "Anomalies among the highest scores"), `${run.hits} / ${run.planted}`],
        figures: [[tr("Points par arbre", "Points per tree"), String(k.subsample)], ["AUC", fixed(run.auc, 3)]],
        repaired: met,
        status: repaired(met, tr(`${run.hits} anomalies sur ${run.planted} retrouvées avec ${k.subsample} points par arbre.`, `${run.hits} anomalies out of ${run.planted} found with ${k.subsample} points per tree.`),
          tr(`${run.hits} sur ${run.planted} : ${k.subsample > 32 ? "le groupe est trop présent dans chaque échantillon" : "il n’y a plus assez de points pour juger"}.`, `${run.hits} out of ${run.planted}: ${k.subsample > 32 ? "the group is too present in every sample" : "there are too few points to judge"}.`)),
      };
    },
  },
  {
    id: "few", name: tr("Trop peu d’arbres", "Too few trees"), offers: ["trees"], world: "round", subsampleOf: () => 16,
    broken: { subsample: 16, trees: 3, rule: "above60" },
    goal: tr(`Retrouvez au moins ${FEW_GOAL} des ${ISOLATION.anomalies.round} anomalies parmi les scores les plus hauts.`, `Find at least ${FEW_GOAL} of the ${ISOLATION.anomalies.round} anomalies among the highest scores.`),
    story: () => {
      const run = isoRun(setupOf("few", { subsample: 16, trees: 3, rule: "above60" }));
      return tr(`Chaque arbre ne voit que 16 points et ses coupes sont tirées au sort : son avis est très bruité. Avec 3 arbres, ${run.hits} des ${run.planted} scores les plus hauts sont de vraies anomalies, et un autre tirage en donnerait d’autres.`,
        `Each tree sees only 16 points and its cuts are drawn at random: its opinion is very noisy. With 3 trees, ${run.hits} of the ${run.planted} highest scores are real anomalies, and another draw would give other ones.`);
    },
    judge: (k) => {
      const run = isoRun(setupOf("few", k));
      const met = run.hits >= FEW_GOAL;
      return {
        measure: [tr("Anomalies parmi les scores les plus hauts", "Anomalies among the highest scores"), `${run.hits} / ${run.planted}`],
        figures: [[tr("Arbres", "Trees"), String(k.trees)], ["AUC", fixed(run.auc, 3)]],
        repaired: met,
        status: repaired(met, tr(`${run.hits} anomalies sur ${run.planted} retrouvées avec ${k.trees} arbres.`, `${run.hits} anomalies out of ${run.planted} found with ${k.trees} trees.`),
          tr(`${run.hits} sur ${run.planted} avec ${k.trees} arbre${k.trees > 1 ? "s" : ""} : le classement bouge encore trop d’un tirage à l’autre.`, `${run.hits} out of ${run.planted} with ${k.trees} tree${k.trees > 1 ? "s" : ""}: the ranking still moves too much from one draw to the next.`)),
      };
    },
  },
  {
    id: "alerts", name: tr("Un seuil à 0,5", "A threshold at 0.5"), offers: ["rule"], world: "round", subsampleOf: () => 256,
    broken: { subsample: 256, trees: ISO.trees, rule: "above50" },
    goal: tr(`Faites au moins ${percent(PRECISION_GOAL)} d’alertes justes, tout en retrouvant au moins ${percent(RECALL_GOAL)} des anomalies.`, `Make at least ${percent(PRECISION_GOAL)} of the alerts right, while finding at least ${percent(RECALL_GOAL)} of the anomalies.`),
    story: () => {
      const run = isoRun(setupOf("alerts", { subsample: 256, trees: ISO.trees, rule: "above50" }));
      const q = alertQuality(flagsOf("above50", run.scores), run.anomalies);
      return tr(`Un score n’est pas une probabilité : 0,5 est le score d’un point moyen, pas un seuil. ${q.alerts} points dépassent 0,5, pour ${run.planted} vraies anomalies : seule une alerte sur ${fixed(1 / q.precision, 0)} est juste.`,
        `A score is not a probability: 0.5 is the score of an average point, not a threshold. ${q.alerts} points are above 0.5, for ${run.planted} real anomalies: only one alert in ${fixed(1 / q.precision, 0)} is right.`);
    },
    judge: (k) => {
      const run = isoRun(setupOf("alerts", k));
      const q = alertQuality(flagsOf(k.rule, run.scores), run.anomalies);
      const met = q.precision >= PRECISION_GOAL && q.recall >= RECALL_GOAL;
      return {
        measure: [tr("Alertes justes", "Alerts that are right"), percent(q.precision)],
        figures: [[tr("Alertes", "Alerts"), count(q.alerts)], [tr("Anomalies retrouvées", "Anomalies found"), percent(q.recall)]],
        repaired: met,
        status: repaired(met, tr(`${ruleName(k.rule)} : ${count(q.alerts)} alertes, ${percent(q.precision)} justes, ${percent(q.recall)} des anomalies retrouvées.`, `${ruleName(k.rule)}: ${count(q.alerts)} alerts, ${percent(q.precision)} right, ${percent(q.recall)} of the anomalies found.`),
          q.precision < PRECISION_GOAL ? tr(`${count(q.alerts)} alertes, dont ${percent(q.precision)} seulement sont justes.`, `${count(q.alerts)} alerts, of which only ${percent(q.precision)} are right.`)
            : tr(`${percent(q.recall)} seulement des anomalies sont retrouvées.`, `only ${percent(q.recall)} of the anomalies are found.`)),
      };
    },
  },
];

// ——— Three points of the round world to isolate ———

export type Spot = "centre" | "edge" | "far";
export const SPOTS: Spot[] = ["centre", "edge", "far"];
const distance = (r: Row) => dmath.hypot(r.x[0] - 0.5, r.x[1] - 0.5);
/** The row of the round world each spot stands for: the ordinary point nearest the centre, the one farthest from it, and the planted anomaly farthest from it. */
export function spotRow(spot: Spot): number {
  const rows = sampleWorld("round");
  const pick = (keep: (r: Row) => boolean, better: (a: number, b: number) => boolean) =>
    rows.reduce((best, r, i) => (keep(r) && (best < 0 || better(distance(r), distance(rows[best]))) ? i : best), -1);
  return spot === "centre" ? pick((r) => r.y === 0, (a, b) => a < b) : spot === "edge" ? pick((r) => r.y === 0, (a, b) => a > b) : pick((r) => r.y === 1, (a, b) => a > b);
}

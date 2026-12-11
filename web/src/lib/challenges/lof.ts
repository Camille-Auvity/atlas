import { dmath } from "../dmath";
import type { Row } from "../demos/cart";
import { alertQuality } from "../demos/isolation";
import { aucByK, flagTop, hitsAtK, lof, lofOfNew, neighboursOf, sampleWorld, scoresBy, auc, LOF_DATA, type Lof, type Method, type Neighbours, type World } from "../demos/lof";
import { repaired, type Challenge } from "../challenge";
import { CELLS } from "../../components/lab/featureView";
import { fixed, percentOf } from "../format";
import { tr } from "../i18n";

export type LofSetup = { world: World; k: number; method: Method };

export type LofRun = {
  rows: Row[];
  points: number[][];
  anomalies: boolean[];
  planted: number;
  nb: Neighbours;
  model: Lof;
  /** The score of every point by the method. */
  scores: number[];
  auc: number;
  /** The planted anomalies among as many of the highest scores. */
  hits: number;
};

const worlds = new Map<World, { rows: Row[]; points: number[][]; anomalies: boolean[]; nb: Neighbours }>();
export function worldOf(world: World) {
  let found = worlds.get(world);
  if (!found) {
    const rows = sampleWorld(world);
    const points = rows.map((r) => r.x);
    found = { rows, points, anomalies: rows.map((r) => r.y === 1), nb: neighboursOf(points) };
    worlds.set(world, found);
  }
  return found;
}

const runs = new Map<string, LofRun>();
/** The scores of one method at one k, computed once. */
export function lofRun({ world, k, method }: LofSetup): LofRun {
  const key = `${world}/${k}/${method}`;
  const found = runs.get(key);
  if (found) return found;
  const w = worldOf(world);
  const scores = scoresBy(w.nb, k, method);
  const run: LofRun = { ...w, planted: LOF_DATA.anomalies[world], model: lof(w.nb, k), scores, auc: auc(scores, w.anomalies), hits: hitsAtK(scores, w.anomalies) };
  runs.set(key, run);
  return run;
}

const histories = new Map<string, number[]>();
/** The AUC of a method for k = 1..50 on a world. */
export function aucCurve(world: World, method: Method): number[] {
  const key = `${world}/${method}`;
  let found = histories.get(key);
  if (!found) {
    const w = worldOf(world);
    found = aucByK(w.nb, w.anomalies, method, MAX_K);
    histories.set(key, found);
  }
  return found;
}

export const MAX_K = 50;

/** The shade (0 to 1) of every cell of the plane for the two methods, for a point that would be added there. */
export type Field = { lof: number[]; distance: number[] };
const fields = new Map<string, Field>();
export function fieldOf(world: World, k: number): Field {
  const key = `${world}/${k}`;
  const found = fields.get(key);
  if (found) return found;
  const w = worldOf(world);
  const model = lof(w.nb, k);
  // The distance is read against the 95th percentile of the data's own distances: farther than that saturates.
  const ref = [...model.kdist].sort((a, b) => a - b)[Math.floor(0.95 * (model.kdist.length - 1))];
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  const cells = CELLS.map((c) => lofOfNew(w.points, model, c));
  const field: Field = { lof: cells.map((c) => clamp((c.factor - 1) / 2)), distance: cells.map((c) => clamp(c.kdist / ref)) };
  fields.set(key, field);
  return field;
}

// ——— Three points of the densities world ———

export type Spot = "tight" | "loose" | "local";
export const SPOTS: Spot[] = ["tight", "loose", "local"];
const dist = (r: Row, x: number, y: number) => dmath.hypot(r.x[0] - x, r.x[1] - y);
/** The row each spot stands for: the ordinary point nearest the centre of the tight group, the one of the loose group about one and a half spreads from its centre, and the planted anomaly nearest the tight group. */
export function spotRow(spot: Spot): number {
  const { rows } = worldOf("densities");
  const pick = (keep: (r: Row) => boolean, score: (r: Row) => number) => rows.reduce((best, r, i) => (keep(r) && (best < 0 || score(r) < score(rows[best])) ? i : best), -1);
  if (spot === "tight") return pick((r) => r.y === 0 && r.x[0] < 0.4, (r) => dist(r, 0.27, 0.5));
  if (spot === "loose") return pick((r) => r.y === 0 && r.x[0] >= 0.4, (r) => Math.abs(dist(r, 0.7, 0.5) - 0.15));
  return pick((r) => r.y === 1, (r) => dist(r, 0.27, 0.5));
}

// ——— The broken fits ———

export const KS = [2, 3, 5, 10, 15, 20, 50];
export const HITS_GOAL = 7;
export const GROUP_GOAL = 9;
export const PRECISION_GOAL = 0.8;
export const RECALL_GOAL = 0.9;

export type Rule = "above1" | "above15" | "above2" | "top5" | "top20";
export const RULES: Rule[] = ["above1", "above15", "above2", "top5", "top20"];
export const flagsOf = (rule: Rule, scores: number[]): boolean[] =>
  rule === "top5" ? flagTop(scores, 0.05) : rule === "top20" ? flagTop(scores, 0.2) : scores.map((s) => s > (rule === "above1" ? 1 : rule === "above15" ? 1.5 : 2));
export const ruleName = (rule: Rule): string => ({
  above1: tr("LOF au-dessus de 1", "LOF above 1"),
  above15: tr("LOF au-dessus de 1,5", "LOF above 1.5"),
  above2: tr("LOF au-dessus de 2", "LOF above 2"),
  top5: tr("les 5 % de LOF les plus hauts", "the highest 5 % of LOF"),
  top20: tr("les 20 % de LOF les plus hauts", "the highest 20 % of LOF"),
}[rule]);
export const methodName = (m: Method): string => (m === "lof" ? tr("facteur local (LOF)", "local factor (LOF)") : tr("distance au k-ième voisin", "distance to the k-th neighbour"));

const percent = (v: number) => percentOf(v, 0);
/** A count, written whole. */
export const count = (v: number) => fixed(v, 0);

export type LofKnobs = { method: Method; k: number; rule: Rule };
export type LofId = "loose" | "group" | "threshold";
export type LofChallenge = Challenge<LofKnobs> & { id: LofId; offers: (keyof LofKnobs)[] };

/** The setup a challenge judges: its own world, and the method, the k or the rule it fixes or offers. */
export const setupOf = (id: LofId, k: LofKnobs): LofSetup =>
  id === "loose" ? { world: "densities", k: 10, method: k.method }
    : id === "group" ? { world: "group", k: k.k, method: "lof" }
      : { world: "round", k: 20, method: "lof" };

export const LOF_CHALLENGES: LofChallenge[] = [
  {
    id: "loose", name: tr("Un nuage clairsemé qui accuse", "A loose cloud that gets accused"), offers: ["method"],
    broken: { method: "distance", k: 10, rule: "above2" },
    goal: tr(`Retrouvez au moins ${HITS_GOAL} des ${LOF_DATA.anomalies.densities} anomalies parmi les scores les plus hauts.`, `Find at least ${HITS_GOAL} of the ${LOF_DATA.anomalies.densities} anomalies among the highest scores.`),
    story: () => {
      const run = lofRun(setupOf("loose", { method: "distance", k: 10, rule: "above2" }));
      return tr(`Un nuage serré, un nuage clairsemé, et ${run.planted} anomalies autour du nuage serré, trop loin de lui pour son habitude, mais pas plus loin de leurs voisins que ne le sont les points du nuage clairsemé. Par la distance au 10ᵉ voisin, ${run.hits} des ${run.planted} scores les plus hauts sont de vraies anomalies : les bords du nuage clairsemé passent devant.`,
        `A tight cloud, a loose cloud, and ${run.planted} anomalies around the tight cloud, too far from it for its habit, but no farther from their neighbours than the points of the loose cloud are. By the distance to the 10th neighbour, ${run.hits} of the ${run.planted} highest scores are real anomalies: the edges of the loose cloud come first.`);
    },
    judge: (k) => {
      const run = lofRun(setupOf("loose", k));
      const met = run.hits >= HITS_GOAL;
      return {
        measure: [tr("Anomalies parmi les scores les plus hauts", "Anomalies among the highest scores"), `${run.hits} / ${run.planted}`],
        figures: [[tr("Score", "Score"), methodName(k.method)], ["AUC", fixed(run.auc, 3)]],
        repaired: met,
        status: repaired(met, tr(`${run.hits} anomalies sur ${run.planted} retrouvées avec ${methodName(k.method)}.`, `${run.hits} anomalies out of ${run.planted} found with the ${methodName(k.method)}.`),
          tr(`${run.hits} sur ${run.planted} : une distance seule ne sait pas qu’un nuage est plus clairsemé qu’un autre.`, `${run.hits} out of ${run.planted}: a distance alone does not know that one cloud is looser than another.`)),
      };
    },
  },
  {
    id: "group", name: tr("Un petit groupe qui se cache", "A small group that hides"), offers: ["k"],
    broken: { method: "lof", k: 5, rule: "above2" },
    goal: tr(`Retrouvez au moins ${GROUP_GOAL} des ${LOF_DATA.anomalies.group} anomalies parmi les scores les plus hauts.`, `Find at least ${GROUP_GOAL} of the ${LOF_DATA.anomalies.group} anomalies among the highest scores.`),
    story: () => {
      const run = lofRun(setupOf("group", { method: "lof", k: 5, rule: "above2" }));
      return tr(`6 anomalies forment un petit groupe très serré. Avec 5 voisins, chacune a pour voisins les 5 autres, qui lui ressemblent : son facteur est celui d’un point ordinaire. Parmi les ${run.planted} scores les plus hauts, ${run.hits} sont de vraies anomalies.`,
        `6 anomalies form a very tight little group. With 5 neighbours, each has the other 5 as neighbours, which are like itself: its factor is that of an ordinary point. Among the ${run.planted} highest scores, ${run.hits} are real anomalies.`);
    },
    judge: (k) => {
      const run = lofRun(setupOf("group", k));
      const met = run.hits >= GROUP_GOAL;
      return {
        measure: [tr("Anomalies parmi les scores les plus hauts", "Anomalies among the highest scores"), `${run.hits} / ${run.planted}`],
        figures: [[tr("Voisins (k)", "Neighbours (k)"), String(k.k)], ["AUC", fixed(run.auc, 3)]],
        repaired: met,
        status: repaired(met, tr(`${run.hits} anomalies sur ${run.planted} retrouvées avec k = ${k.k}.`, `${run.hits} anomalies out of ${run.planted} found with k = ${k.k}.`),
          tr(`${run.hits} sur ${run.planted} avec k = ${k.k} : ${k.k <= 6 ? "le groupe est plus petit que k + 1, il se juge lui-même" : "k n’est pas encore assez grand pour sortir du groupe"}.`, `${run.hits} out of ${run.planted} with k = ${k.k}: ${k.k <= 6 ? "the group is smaller than k + 1, it judges itself" : "k is not yet large enough to get out of the group"}.`)),
      };
    },
  },
  {
    id: "threshold", name: tr("Un seuil à 1", "A threshold at 1"), offers: ["rule"],
    broken: { method: "lof", k: 20, rule: "above1" },
    goal: tr(`Faites au moins ${percent(PRECISION_GOAL)} d’alertes justes, tout en retrouvant au moins ${percent(RECALL_GOAL)} des anomalies.`, `Make at least ${percent(PRECISION_GOAL)} of the alerts right, while finding at least ${percent(RECALL_GOAL)} of the anomalies.`),
    story: () => {
      const run = lofRun(setupOf("threshold", { method: "lof", k: 20, rule: "above1" }));
      const q = alertQuality(flagsOf("above1", run.scores), run.anomalies);
      return tr(`Un facteur de 1 est celui d’un point comme ses voisins : environ la moitié des points ordinaires sont un peu au-dessus, par simple hasard. ${q.alerts} points sur ${run.rows.length} dépassent 1, pour ${run.planted} vraies anomalies : seule une alerte sur ${fixed(1 / q.precision, 0)} est juste.`,
        `A factor of 1 is that of a point like its neighbours: about half the ordinary points are a little above it, by chance. ${q.alerts} points out of ${run.rows.length} exceed 1, for ${run.planted} real anomalies: only one alert in ${fixed(1 / q.precision, 0)} is right.`);
    },
    judge: (k) => {
      const run = lofRun(setupOf("threshold", k));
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

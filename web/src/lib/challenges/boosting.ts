import { repaired, type Challenge } from "../challenge";
import { adaBoost, adaErrors, boost, curvePoints, diskPoints, errorsByRound, leavesOf, type Ada, type Boosted, type Pair } from "../demos/boosting";
import type { Row } from "../demos/cart";
import { num, percentOf, tiny } from "../format";
import { tr } from "../i18n";

// The broken ensembles of the boosting fiche, on the points its fiche opens with.

export const CURVE = { train: curvePoints(3, 80), test: curvePoints(8, 400) };
/** The deep trees, big steps and bare leaves that overfit. */
export const DEEP = { depth: 3, eta: 0.3, lambda: 0, gamma: 0 };
export const RETOUCH_TREES = 100;
export const ROUNDS = { min: 1, max: 300 };
export const FLIPPED = 0.2;
export const DISKS = { n: 160, test: 1000 };
const ERROR = 0.125; // mean squared error that counts as repaired; the noise alone costs 0.09
const VOTE = 0.29; // share of new points misclassified that counts as repaired
const percent = (v: number, digits = 1) => percentOf(v, digits);

export type BoostKnobs = { trees: number; gamma: number; lambda: number; rounds: number };
export type BoostId = "many" | "cuts" | "labels";
export type BoostChallenge = Challenge<BoostKnobs> & { id: BoostId; offers: (keyof BoostKnobs)[] };
const BASE: BoostKnobs = { trees: 200, gamma: 0, lambda: 0, rounds: ROUNDS.max };

export type CurveRun = { kind: "curve"; model: Boosted; count: number; train: number; test: number; leaves: number };
export type VoteRun = { kind: "vote"; model: Ada; count: number; rows: Row[]; train: number; test: number; /** The share of the weight carried by the wrong labels. */ wrongWeight: number };

const once = <T>(store: Map<string, T>, key: string, build: () => T): T => {
  let found = store.get(key);
  if (found === undefined) store.set(key, (found = build()));
  return found;
};
const curves = new Map<string, CurveRun>();
const votes = new Map<string, VoteRun>();

let deep: { model: Boosted; errors: { train: number; test: number }[] } | null = null;
const deepTrees = () => {
  if (!deep) {
    const model = boost(CURVE.train, { ...DEEP, trees: ROUNDS.max });
    deep = { model, errors: errorsByRound(model, CURVE.train, CURVE.test) };
  }
  return deep;
};

const retouched = (lambda: number, gamma: number, train: Pair[] = CURVE.train): CurveRun => {
  const model = boost(train, { ...DEEP, lambda, gamma, trees: RETOUCH_TREES });
  const last = errorsByRound(model, train, CURVE.test)[RETOUCH_TREES];
  return { kind: "curve", model, count: RETOUCH_TREES, train: last.train, test: last.test, leaves: model.trees.reduce((t, tree) => t + leavesOf(tree), 0) };
};

let labelled: { rows: Row[]; model: Ada; errors: { train: number; test: number }[]; wrong: boolean[] } | null = null;
const wrongLabels = () => {
  if (!labelled) {
    const rows = diskPoints(2, DISKS.n, FLIPPED);
    const clean = diskPoints(2, DISKS.n, 0);
    const model = adaBoost(rows, ROUNDS.max);
    labelled = { rows, model, errors: adaErrors(model, rows, diskPoints(9, DISKS.test, FLIPPED)), wrong: rows.map((r, i) => r.y !== clean[i].y) };
  }
  return labelled;
};

function voteRun(rounds: number): VoteRun {
  const { rows, model, errors, wrong } = wrongLabels();
  const count = Math.min(rounds, model.stumps.length);
  const wrongWeight = model.weights[count].reduce((t, w, i) => t + (wrong[i] ? w : 0), 0);
  return { kind: "vote", model, count, rows, ...errors[count], wrongWeight };
}

/** What a challenge draws and judges; each setting is computed once. */
export function boostRun(id: BoostId, k: BoostKnobs): CurveRun | VoteRun {
  if (id === "labels") return once(votes, String(k.rounds), () => voteRun(k.rounds));
  if (id === "cuts") return once(curves, `cuts ${k.lambda} ${k.gamma}`, () => retouched(k.lambda, k.gamma));
  return once(curves, `many ${k.trees}`, () => {
    const { model, errors } = deepTrees();
    return { kind: "curve", model, count: k.trees, ...errors[k.trees], leaves: model.trees.slice(0, k.trees).reduce((t, tree) => t + leavesOf(tree), 0) };
  });
}

const curve = (id: BoostId, k: BoostKnobs) => boostRun(id, k) as CurveRun;
const voting = (k: BoostKnobs) => boostRun("labels", k) as VoteRun;

export const BOOST_CHALLENGES: BoostChallenge[] = [
  {
    id: "many", name: tr("Trop d’arbres", "Too many trees"), offers: ["trees"], broken: BASE,
    goal: tr(`Ramenez l’erreur sur de nouveaux points sous ${num(ERROR, 3)}, en changeant le nombre d’arbres.`,
      `Bring the error on new points under ${num(ERROR, 3)} by changing the number of trees.`),
    story: () => {
      const run = curve("many", BASE);
      return tr(`Après ${BASE.trees} arbres profonds, l’erreur d’entraînement tombe à ${tiny(run.train)}, mais celle sur de nouveaux points reste à ${num(run.test, 3)} : les derniers arbres n’ont appris que le bruit.`,
        `After ${BASE.trees} deep trees, the training error falls to ${tiny(run.train)}, but the error on new points stays at ${num(run.test, 3)}: the last trees only learned the noise.`);
    },
    judge: (k) => {
      const run = curve("many", k);
      const met = run.test <= ERROR;
      return {
        measure: [tr("Erreur sur de nouveaux points", "Error on new points"), num(run.test, 3)],
        figures: [[tr("Sur l’entraînement", "On training"), tiny(run.train)], [tr("Arbres", "Trees"), String(k.trees)]],
        repaired: met,
        status: repaired(met, tr("le boosting s’arrête avant d’apprendre le bruit : le nombre d’arbres se règle par validation.", "boosting stops before learning the noise: the number of trees is set by validation."),
          run.train > ERROR / 2 && k.trees < 5 ? tr("il reste de la structure dans les restes : ajoutez des arbres.", "there is structure left in the residuals: add trees.") : tr("le modèle suit encore le bruit : moins d’arbres.", "the model still follows the noise: fewer trees.")),
      };
    },
  },
  {
    id: "cuts", name: tr("Des coupes pour rien", "Splits for nothing"), offers: ["gamma", "lambda"], broken: BASE,
    goal: tr(`Gardez les ${RETOUCH_TREES} arbres et ramenez l’erreur sur de nouveaux points sous ${num(ERROR, 3)}.`,
      `Keep the ${RETOUCH_TREES} trees and bring the error on new points under ${num(ERROR, 3)}.`),
    story: () => {
      const run = curve("cuts", BASE);
      return tr(`Sans retouche, ${RETOUCH_TREES} arbres gardent ${run.leaves} feuilles et font ${num(run.test, 3)} d’erreur sur de nouveaux points : la plupart des coupes ne servent qu’à suivre le bruit.`,
        `Left alone, ${RETOUCH_TREES} trees keep ${run.leaves} leaves and make an error of ${num(run.test, 3)} on new points: most splits only follow the noise.`);
    },
    judge: (k) => {
      const run = curve("cuts", k);
      const met = run.test <= ERROR;
      return {
        measure: [tr("Erreur sur de nouveaux points", "Error on new points"), num(run.test, 3)],
        figures: [[tr("Feuilles gardées", "Leaves kept"), String(run.leaves)], ["γ", num(k.gamma, 2)], ["λ", num(k.lambda, 1)]],
        repaired: met,
        status: repaired(met, tr("les coupes qui ne rapportaient presque rien sont refusées.", "the splits that gained almost nothing are refused."),
          run.train > ERROR ? tr("trop sévère : des coupes utiles sont refusées elles aussi.", "too strict: useful splits are refused too.") : tr("trop de coupes survivent encore : refusez celles qui rapportent peu.", "too many splits still survive: refuse those that gain little.")),
      };
    },
  },
  {
    id: "labels", name: tr("Des étiquettes fausses", "Wrong labels"), offers: ["rounds"], broken: BASE,
    goal: tr(`Ramenez la part de nouveaux points mal classés sous ${percent(VOTE, 0)}.`, `Bring the share of new points misclassified under ${percent(VOTE, 0)}.`),
    story: () => {
      const run = voting(BASE);
      return tr(`Une étiquette sur cinq est fausse. Au bout de ${BASE.rounds} souches, AdaBoost se trompe sur ${percent(run.test)} des nouveaux points : il s’acharne sur les erreurs d’étiquette.`,
        `One label in five is wrong. After ${BASE.rounds} stumps, AdaBoost gets ${percent(run.test)} of new points wrong: it keeps chasing the label errors.`);
    },
    judge: (k) => {
      const run = voting(k);
      const met = run.test <= VOTE;
      return {
        measure: [tr("Nouveaux points mal classés", "New points misclassified"), percent(run.test)],
        figures: [[tr("Sur l’entraînement", "On training"), percent(run.train)], [tr("Poids des étiquettes fausses", "Weight of the wrong labels"), percent(run.wrongWeight, 0)], [tr("Souches", "Stumps"), String(run.count)]],
        repaired: met,
        status: repaired(met, tr("arrêté à temps, le vote n’a pas encore appris les erreurs d’étiquette.", "stopped in time, the vote has not yet learned the label errors."),
          run.count < 5 ? tr("une poignée de souches ne dessine pas encore le disque.", "a handful of stumps does not yet draw the disk.") : tr("le vote court après les points mal étiquetés : moins de souches.", "the vote chases the mislabeled points: fewer stumps.")),
      };
    },
  },
];

import { repaired, type Challenge } from "../challenge";
import { adaBoost, adaErrors, boost, curvePoints, diskPoints, errorsByRound, leavesOf, type Ada, type Boosted, type Pair } from "../demos/boosting";
import type { Row } from "../demos/cart";
import { fr, tiny } from "../format";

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
const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;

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
    id: "many", name: "Trop d’arbres", offers: ["trees"], broken: BASE,
    goal: `Ramenez l’erreur sur de nouveaux points sous ${fr(ERROR, 3)}, en changeant le nombre d’arbres.`,
    story: () => {
      const run = curve("many", BASE);
      return `Après ${BASE.trees} arbres profonds, l’erreur d’entraînement tombe à ${tiny(run.train)}, mais celle sur de nouveaux points reste à ${fr(run.test, 3)} : les derniers arbres n’ont appris que le bruit.`;
    },
    judge: (k) => {
      const run = curve("many", k);
      const met = run.test <= ERROR;
      return {
        measure: ["Erreur sur de nouveaux points", fr(run.test, 3)],
        figures: [["Sur l’entraînement", tiny(run.train)], ["Arbres", String(k.trees)]],
        repaired: met,
        status: repaired(met, "le boosting s’arrête avant d’apprendre le bruit : le nombre d’arbres se règle par validation.",
          run.train > ERROR / 2 && k.trees < 5 ? "il reste de la structure dans les restes : ajoutez des arbres." : "le modèle suit encore le bruit : moins d’arbres."),
      };
    },
  },
  {
    id: "cuts", name: "Des coupes pour rien", offers: ["gamma", "lambda"], broken: BASE,
    goal: `Gardez les ${RETOUCH_TREES} arbres et ramenez l’erreur sur de nouveaux points sous ${fr(ERROR, 3)}.`,
    story: () => {
      const run = curve("cuts", BASE);
      return `Sans retouche, ${RETOUCH_TREES} arbres gardent ${run.leaves} feuilles et font ${fr(run.test, 3)} d’erreur sur de nouveaux points : la plupart des coupes ne servent qu’à suivre le bruit.`;
    },
    judge: (k) => {
      const run = curve("cuts", k);
      const met = run.test <= ERROR;
      return {
        measure: ["Erreur sur de nouveaux points", fr(run.test, 3)],
        figures: [["Feuilles gardées", String(run.leaves)], ["γ", fr(k.gamma, 2)], ["λ", fr(k.lambda, 1)]],
        repaired: met,
        status: repaired(met, "les coupes qui ne rapportaient presque rien sont refusées.",
          run.train > ERROR ? "trop sévère : des coupes utiles sont refusées elles aussi." : "trop de coupes survivent encore : refusez celles qui rapportent peu."),
      };
    },
  },
  {
    id: "labels", name: "Des étiquettes fausses", offers: ["rounds"], broken: BASE,
    goal: `Ramenez la part de nouveaux points mal classés sous ${percent(VOTE, 0)}.`,
    story: () => {
      const run = voting(BASE);
      return `Une étiquette sur cinq est fausse. Au bout de ${BASE.rounds} souches, AdaBoost se trompe sur ${percent(run.test)} des nouveaux points : il s’acharne sur les erreurs d’étiquette.`;
    },
    judge: (k) => {
      const run = voting(k);
      const met = run.test <= VOTE;
      return {
        measure: ["Nouveaux points mal classés", percent(run.test)],
        figures: [["Sur l’entraînement", percent(run.train)], ["Poids des étiquettes fausses", percent(run.wrongWeight, 0)], ["Souches", String(run.count)]],
        repaired: met,
        status: repaired(met, "arrêté à temps, le vote n’a pas encore appris les erreurs d’étiquette.",
          run.count < 5 ? "une poignée de souches ne dessine pas encore le disque." : "le vote court après les points mal étiquetés : moins de souches."),
      };
    },
  },
];

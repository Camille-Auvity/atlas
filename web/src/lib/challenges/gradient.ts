import { repaired, type Challenge } from "../challenge";
import { curvePoints, errorsByRound, leavesOf, type Boosted, type Pair } from "../demos/boosting";
import { bestRound, gradientBoost, GRID, stopRound, wildPoints, type Loss } from "../demos/gradient";
import { num } from "../format";
import { tr } from "../i18n";

// The broken models of the gradient boosting fiche.

export const WILD_SHARE = 0.08;
export const WILD = { n: 80, seed: 3 };
export const LOSS_RUN = { depth: 2, eta: 0.1, trees: 100 };
/** The points of the second and third parts: train, the validation set that picks the number of trees, and new points that judge it. */
export const SPLIT = { train: curvePoints(3, 80), valid: curvePoints(9, 100), test: curvePoints(8, 400) };
export const STEP_DEPTH = 3;
export const MOST_TREES = 300;
export const ETAS = [0.03, 0.1, 0.3, 1];
export const PATIENCES = [0, 5, 20, 60];

const LOSS_GOAL = 0.1; // mean squared distance to the true curve that counts as repaired; the noise alone leaves about 0.03
const STEP_GOAL = 0.125; // mean squared error on new points that counts as repaired; the noise alone costs 0.09
const STOP_GOAL = 0.125;

const once = <T>(store: Map<string, T>, key: string, build: () => T): T => {
  let found = store.get(key);
  if (found === undefined) store.set(key, (found = build()));
  return found;
};

// ——— The loss ———

/** The points of the wave with a share pushed away, and the ones that were. */
export const WILD_DATA = (() => {
  const train = wildPoints(WILD.seed, WILD.n, WILD_SHARE);
  const clean = wildPoints(WILD.seed, WILD.n, 0);
  return { train, clean, wild: train.filter((p, i) => Math.abs(p.y - clean[i].y) > 1) };
})();

export type LossRun = { model: Boosted; train: Pair[]; /** Mean squared distance to the true curve after 0, 1, 2… trees. */ distance: number[]; leaves: number };
const losses = new Map<string, LossRun>();
/** A model of the wave with `wild` points pushed away, boosted under one loss. */
export function lossRun(loss: Loss, wild: boolean): LossRun {
  return once(losses, `${loss} ${wild}`, () => {
    const train = wild ? WILD_DATA.train : WILD_DATA.clean;
    const model = gradientBoost(train, { loss, ...LOSS_RUN, subsample: 1 });
    return { model, train, distance: errorsByRound(model, train, GRID).map((e) => e.test), leaves: model.trees.reduce((t, tree) => t + leavesOf(tree), 0) };
  });
}

// ——— The step and the number of trees ———

export type StepRun = { model: Boosted; train: number[]; valid: number[]; test: number[]; /** The number of trees with the lowest validation error. */ best: number };
const steps = new Map<string, StepRun>();
/** `MOST_TREES` trees of squared-loss boosting at one step. */
export function stepRun(eta: number, depth = STEP_DEPTH): StepRun {
  return once(steps, `${eta} ${depth}`, () => {
    const model = gradientBoost(SPLIT.train, { loss: "squared", depth, eta, trees: MOST_TREES, subsample: 1 });
    const valid = errorsByRound(model, SPLIT.train, SPLIT.valid);
    const test = errorsByRound(model, SPLIT.train, SPLIT.test);
    return { model, train: test.map((e) => e.train), valid: valid.map((e) => e.test), test: test.map((e) => e.test), best: bestRound(valid.map((e) => e.test)) };
  });
}

/** The trees kept under a patience, and what they cost on new points. */
export function stopped(eta: number, patience: number): { kept: number; valid: number; test: number; run: StepRun } {
  const run = stepRun(eta);
  const kept = stopRound(run.valid, patience);
  return { kept, valid: run.valid[kept], test: run.test[kept], run };
}

// ——— The broken fits ———

export type GradientKnobs = { loss: Loss; eta: number; trees: number; patience: number };
export type GradientId = "outliers" | "step" | "stop";
export type GradientChallenge = Challenge<GradientKnobs> & { id: GradientId; offers: (keyof GradientKnobs)[] };
const BROKEN: GradientKnobs = { loss: "squared", eta: 0.03, trees: 30, patience: 0 };

export const lossName = (loss: Loss): string => ({ squared: tr("au carré", "squared"), absolute: tr("absolue", "absolute"), huber: tr("de Huber", "Huber") })[loss];
export const patienceName = (p: number): string => (p === 0 ? tr("jamais", "never") : tr(`après ${p} arbres sans progrès`, `after ${p} trees without progress`));

export const GRADIENT_CHALLENGES: GradientChallenge[] = [
  {
    id: "outliers", name: tr("Des points aberrants et la perte au carré", "Wild points and the squared loss"), offers: ["loss"],
    broken: { ...BROKEN, eta: LOSS_RUN.eta, trees: LOSS_RUN.trees },
    goal: tr(`Ramenez la distance à la vraie courbe sous ${num(LOSS_GOAL, 2)}, en changeant de perte.`, `Bring the distance to the true curve under ${num(LOSS_GOAL, 2)} by changing the loss.`),
    story: () => {
      const run = lossRun("squared", true);
      const clean = lossRun("squared", false);
      return tr(`${Math.round(WILD_SHARE * 100)} % des points sont poussés de 3 unités. Avec la perte au carré, chaque arbre apprend ces écarts comme les autres : la courbe s’en va à ${num(run.distance[LOSS_RUN.trees], 2)} de la vraie, contre ${num(clean.distance[LOSS_RUN.trees], 2)} sans points aberrants.`,
        `${Math.round(WILD_SHARE * 100)} % of the points are pushed away by 3 units. Under the squared loss, each tree learns these gaps like any other: the curve ends ${num(run.distance[LOSS_RUN.trees], 2)} from the true one, against ${num(clean.distance[LOSS_RUN.trees], 2)} without wild points.`);
    },
    judge: (k) => {
      const run = lossRun(k.loss, true);
      const d = run.distance[LOSS_RUN.trees];
      const met = d <= LOSS_GOAL;
      return {
        measure: [tr("Distance à la vraie courbe", "Distance to the true curve"), num(d, 3)],
        figures: [[tr("Perte", "Loss"), lossName(k.loss)], [tr("Sans points aberrants", "Without wild points"), num(lossRun(k.loss, false).distance[LOSS_RUN.trees], 3)]],
        repaired: met,
        status: repaired(met, tr(`la perte ${lossName(k.loss)} borne l’effet d’un point lointain : il tire d’une même force, qu’il soit à 1 ou à 3.`, `the ${lossName(k.loss)} loss bounds the pull of a far point: it pulls with the same strength at 1 or at 3.`),
          k.loss === "huber" ? tr("mieux, mais Huber garde un tirage de δ = 0,5 par point lointain dans la valeur des feuilles, alors que la médiane de la perte absolue n’en garde aucun.", "better, but Huber keeps a pull of δ = 0.5 per far point in the leaf values, where the median of the absolute loss keeps none.") : tr("un point à 3 de la courbe tire trois fois plus fort qu’un point à 1.", "a point 3 away from the curve pulls three times as hard as a point at 1.")),
      };
    },
  },
  {
    id: "step", name: tr("Un petit pas, trop peu d’arbres", "A small step, too few trees"), offers: ["eta", "trees"], broken: BROKEN,
    goal: tr(`Ramenez l’erreur sur de nouveaux points sous ${num(STEP_GOAL, 3)}, en changeant le pas ou le nombre d’arbres.`, `Bring the error on new points under ${num(STEP_GOAL, 3)} by changing the step or the number of trees.`),
    story: () => {
      const run = stepRun(BROKEN.eta);
      return tr(`Avec un pas de ${num(BROKEN.eta, 2)}, ${BROKEN.trees} arbres n’ont fait qu’une part du chemin : ${num(run.train[BROKEN.trees], 3)} sur l’entraînement, ${num(run.test[BROKEN.trees], 3)} sur de nouveaux points. Il en faudrait environ ${run.best}.`,
        `With a step of ${num(BROKEN.eta, 2)}, ${BROKEN.trees} trees have covered only part of the way: ${num(run.train[BROKEN.trees], 3)} on training, ${num(run.test[BROKEN.trees], 3)} on new points. About ${run.best} would be needed.`);
    },
    judge: (k) => {
      const run = stepRun(k.eta);
      const test = run.test[k.trees];
      const met = test <= STEP_GOAL;
      return {
        measure: [tr("Erreur sur de nouveaux points", "Error on new points"), num(test, 3)],
        figures: [[tr("Sur l’entraînement", "On training"), num(run.train[k.trees], 3)], [tr("Pas (η)", "Step (η)"), num(k.eta, 2)], [tr("Arbres", "Trees"), String(k.trees)], [tr("Meilleur nombre d’arbres", "Best number of trees"), String(run.best)]],
        repaired: met,
        status: repaired(met, tr("un pas plus petit demande plus d’arbres : le produit η × arbres compte plus que chacun.", "a smaller step needs more trees: the product η × trees matters more than either."),
          k.trees < run.best ? tr(`il manque des arbres : avec ce pas, le meilleur est vers ${run.best}.`, `trees are missing: with this step, the best is around ${run.best}.`) : tr("le modèle a dépassé son meilleur point et apprend le bruit : moins d’arbres, ou un pas plus petit.", "the model went past its best point and learns the noise: fewer trees, or a smaller step.")),
      };
    },
  },
  {
    id: "stop", name: tr("Aucun frein", "No brake"), offers: ["patience"], broken: { ...BROKEN, eta: 0.1, trees: MOST_TREES },
    goal: tr(`Ramenez l’erreur sur de nouveaux points sous ${num(STOP_GOAL, 3)}, en choisissant quand arrêter l’entraînement.`, `Bring the error on new points under ${num(STOP_GOAL, 3)} by choosing when to stop the training.`),
    story: () => {
      const run = stepRun(0.1);
      return tr(`Avec un pas de 0,1, l’entraînement va jusqu’à ${MOST_TREES} arbres : ${num(run.train[MOST_TREES], 3)} sur l’entraînement, ${num(run.test[MOST_TREES], 3)} sur de nouveaux points. La validation, elle, avait cessé de progresser vers ${run.best} arbres.`,
        `With a step of 0.1, training runs to ${MOST_TREES} trees: ${num(run.train[MOST_TREES], 3)} on training, ${num(run.test[MOST_TREES], 3)} on new points. The validation set had stopped improving around ${run.best} trees.`);
    },
    judge: (k) => {
      const s = stopped(0.1, k.patience);
      const met = s.test <= STOP_GOAL;
      return {
        measure: [tr("Erreur sur de nouveaux points", "Error on new points"), num(s.test, 3)],
        figures: [[tr("Arbres gardés", "Trees kept"), String(s.kept)], [tr("Erreur de validation", "Validation error"), num(s.valid, 3)], [tr("Meilleur point de validation", "Best validation point"), String(s.run.best)]],
        repaired: met,
        status: repaired(met, tr(`arrêté ${patienceName(k.patience)}, l’entraînement garde des arbres qui servent encore.`, `stopped ${patienceName(k.patience)}, training keeps trees that still help.`),
          k.patience === 0 ? tr("sans arrêt, l’entraînement va jusqu’au bout et apprend le bruit.", "without stopping, training goes to the end and learns the noise.") : tr(`attendre ${k.patience} arbres, c’est en garder ${k.patience} de trop après le meilleur point.`, `waiting ${k.patience} trees means keeping ${k.patience} too many past the best point.`)),
      };
    },
  },
];

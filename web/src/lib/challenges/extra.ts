import { repaired, type Challenge } from "../challenge";
import { errorRate, errorsByForestSize, growForest, leafCount, probabilityOf, sampleRows, treeCorrelation, withNoiseColumns, type Forest, type Row } from "../demos/cart";
import { cutsLookedAt, growExtraForest } from "../demos/extra";
import { fixed, percentOf } from "../format";
import { tr } from "../i18n";

// The clients of the forest fiche (the same disk, the same 150 rows), so that the two recipes can be set side by side.

export const EXTRA = { seed: 2, n: 150, test: 400, size: 100, growth: 9 };
export type Recipe = "forest" | "extra";
export type ExtraSetup = { recipe: Recipe; tries: number; minLeaf: number; noise: boolean };

const disk = sampleRows("disk", EXTRA.seed, EXTRA.n);
const diskFresh = sampleRows("disk", 900 + EXTRA.seed, EXTRA.test);
/** The training rows, and the new ones, with or without two columns of pure chance. */
export const dataOf = (noise: boolean): { rows: Row[]; test: Row[] } =>
  noise ? { rows: withNoiseColumns(disk, 41), test: withNoiseColumns(diskFresh, 42) } : { rows: disk, test: diskFresh };

export type ExtraRun = {
  forest: Forest;
  rows: Row[];
  test: Row[];
  /** The error on new clients after 1, 2, … trees. */
  history: number[];
  /** The error of each tree alone, their mean, and the mean correlation between two trees. */
  singles: number[];
  alone: number;
  rho: number;
  /** The mean number of leaves of a tree. */
  leaves: number;
  /** The cuts compared to grow the trees of the forest. */
  cuts: number;
};

const runs = new Map<string, ExtraRun>();
/** A forest of 100 trees, grown once for each setup. */
export function extraRun(setup: ExtraSetup): ExtraRun {
  const key = `${setup.recipe}/${setup.tries}/${setup.minLeaf}/${setup.noise}`;
  const found = runs.get(key);
  if (found) return found;
  const { rows, test } = dataOf(setup.noise);
  const grown = { tries: setup.tries, minLeaf: setup.minLeaf, seed: EXTRA.growth };
  const forest = setup.recipe === "forest" ? growForest(rows, EXTRA.size, grown) : growExtraForest(rows, EXTRA.size, grown);
  const singles = forest.trees.map((t) => errorRate(test, (x) => probabilityOf(t, x)));
  const run: ExtraRun = {
    forest, rows, test, singles,
    history: errorsByForestSize(forest, rows, test).map((h) => h.test),
    alone: singles.reduce((s, e) => s + e, 0) / EXTRA.size,
    rho: treeCorrelation(forest, test),
    leaves: forest.trees.reduce((s, t) => s + leafCount(t), 0) / EXTRA.size,
    cuts: forest.trees.reduce((s, t) => s + cutsLookedAt(t, setup.tries, setup.recipe === "forest" ? "search" : "random"), 0),
  };
  runs.set(key, run);
  return run;
}

// ——— The broken fits ———

export const LEAF_GOAL = 0.17;
export const NOISE_GOAL = 0.21;
export const BUDGET = 20000;
export const COST_GOAL = 0.18;
export const LEAF_SIZES = [1, 3, 6, 12];
export const TRIES = [1, 2, 4];
const percent = (v: number) => percentOf(v, 1);
/** A count of cuts, written whole. */
export const count = (v: number) => fixed(v, 0);

export type ExtraKnobs = { recipe: Recipe; tries: number; minLeaf: number };
export type ExtraId = "leaf" | "noise" | "cost";
export type ExtraChallenge = Challenge<ExtraKnobs> & { id: ExtraId; offers: (keyof ExtraKnobs)[] };

/** The setup a challenge judges: the noise columns belong to their challenge, and a leaf of three to the others. */
export const setupOf = (id: ExtraId, k: ExtraKnobs): ExtraSetup => ({ ...k, noise: id === "noise" });
const recipeName = (r: Recipe) => (r === "forest" ? tr("forêt aléatoire", "random forest") : tr("extra-trees", "extra-trees"));

export const EXTRA_CHALLENGES: ExtraChallenge[] = [
  {
    id: "leaf", name: tr("Des feuilles d’une seule observation", "Leaves of a single observation"), offers: ["minLeaf"], broken: { recipe: "extra", tries: 1, minLeaf: 1 },
    goal: tr(`Ramenez l’erreur sur des clients neufs sous ${percent(LEAF_GOAL)}.`, `Bring the error on new clients under ${percent(LEAF_GOAL)}.`),
    story: () => {
      const run = extraRun(setupOf("leaf", { recipe: "extra", tries: 1, minLeaf: 1 }));
      return tr(`Des coupes tirées au hasard laissent des arbres très profonds : ${count(run.leaves)} feuilles en moyenne pour ${EXTRA.n} clients, presque une par client. La moyenne des ${EXTRA.size} arbres se trompe ${percent(run.history[EXTRA.size - 1])} du temps sur des clients neufs.`,
        `Cuts drawn at random leave very deep trees: ${count(run.leaves)} leaves on average for ${EXTRA.n} clients, almost one per client. The average of the ${EXTRA.size} trees is wrong ${percent(run.history[EXTRA.size - 1])} of the time on new clients.`);
    },
    judge: (k) => {
      const run = extraRun(setupOf("leaf", k));
      const err = run.history[EXTRA.size - 1];
      const met = err <= LEAF_GOAL;
      return {
        measure: [tr("Erreur sur des clients neufs", "Error on new clients"), percent(err)],
        figures: [[tr("Feuilles par arbre", "Leaves per tree"), count(run.leaves)], [tr("Observations par feuille, au moins", "Observations per leaf, at least"), String(k.minLeaf)]],
        repaired: met,
        status: repaired(met, tr(`${percent(err)} d’erreur avec des feuilles d’au moins ${k.minLeaf} observation${k.minLeaf > 1 ? "s" : ""}.`, `${percent(err)} error with leaves of at least ${k.minLeaf} observation${k.minLeaf > 1 ? "s" : ""}.`),
          tr(`${percent(err)} d’erreur : ${k.minLeaf === 1 ? "les arbres épousent chaque client" : "les arbres sont maintenant trop courts"}.`, `${percent(err)} error: ${k.minLeaf === 1 ? "the trees fit every client" : "the trees are now too short"}.`)),
      };
    },
  },
  {
    id: "noise", name: tr("Des colonnes de hasard", "Random columns"), offers: ["tries"], broken: { recipe: "extra", tries: 1, minLeaf: 1 },
    goal: tr(`Ramenez l’erreur sur des clients neufs sous ${percent(NOISE_GOAL)}.`, `Bring the error on new clients under ${percent(NOISE_GOAL)}.`),
    story: () => {
      const run = extraRun(setupOf("noise", { recipe: "extra", tries: 1, minLeaf: 1 }));
      return tr(`Quatre colonnes, dont deux de pur hasard, et une seule variable tirée à chaque nœud : une fois sur deux, la coupe tirée est faite sur du hasard. La moyenne des ${EXTRA.size} arbres se trompe ${percent(run.history[EXTRA.size - 1])} du temps.`,
        `Four columns, two of them pure chance, and a single feature drawn at each node: one time in two, the cut drawn is made on chance. The average of the ${EXTRA.size} trees is wrong ${percent(run.history[EXTRA.size - 1])} of the time.`);
    },
    judge: (k) => {
      const run = extraRun(setupOf("noise", k));
      const err = run.history[EXTRA.size - 1];
      const met = err <= NOISE_GOAL;
      return {
        measure: [tr("Erreur sur des clients neufs", "Error on new clients"), percent(err)],
        figures: [[tr("Variables tirées à chaque nœud", "Features drawn at each node"), String(k.tries)], [tr("Coupes comparées", "Cuts compared"), count(run.cuts)]],
        repaired: met,
        status: repaired(met, tr(`${percent(err)} d’erreur en tirant ${k.tries} variable${k.tries > 1 ? "s" : ""} à chaque nœud.`, `${percent(err)} error drawing ${k.tries} feature${k.tries > 1 ? "s" : ""} at each node.`),
          tr(`${percent(err)} d’erreur : trop de coupes tirées sur du hasard.`, `${percent(err)} error: too many cuts drawn on chance.`)),
      };
    },
  },
  {
    id: "cost", name: tr("Trop de coupes à comparer", "Too many cuts to compare"), offers: ["recipe", "tries"], broken: { recipe: "forest", tries: 1, minLeaf: 3 },
    goal: tr(`Comparez moins de ${count(BUDGET)} coupes en tout, avec une erreur sous ${percent(COST_GOAL)}.`, `Compare fewer than ${count(BUDGET)} cuts in all, with an error under ${percent(COST_GOAL)}.`),
    story: () => {
      const run = extraRun(setupOf("cost", { recipe: "forest", tries: 1, minLeaf: 3 }));
      return tr(`Pour chaque nœud, la forêt aléatoire compare toutes les coupes possibles de la variable tirée : ${count(run.cuts)} coupes comparées pour ${EXTRA.size} arbres, et ${percent(run.history[EXTRA.size - 1])} d’erreur. Le budget est de ${count(BUDGET)}.`,
        `At each node, the random forest compares all the possible cuts of the drawn feature: ${count(run.cuts)} cuts compared for ${EXTRA.size} trees, and ${percent(run.history[EXTRA.size - 1])} error. The budget is ${count(BUDGET)}.`);
    },
    judge: (k) => {
      const run = extraRun(setupOf("cost", k));
      const err = run.history[EXTRA.size - 1];
      const cheap = run.cuts < BUDGET;
      const met = cheap && err <= COST_GOAL;
      return {
        measure: [tr("Coupes comparées", "Cuts compared"), count(run.cuts)],
        figures: [[tr("Erreur sur des clients neufs", "Error on new clients"), percent(err)], [tr("Recette", "Recipe"), recipeName(k.recipe)]],
        repaired: met,
        status: repaired(met, tr(`${count(run.cuts)} coupes comparées, ${percent(err)} d’erreur : ${recipeName(k.recipe)}.`, `${count(run.cuts)} cuts compared, ${percent(err)} error: ${recipeName(k.recipe)}.`),
          cheap ? tr(`${count(run.cuts)} coupes, mais ${percent(err)} d’erreur.`, `${count(run.cuts)} cuts, but ${percent(err)} error.`) : tr(`${count(run.cuts)} coupes : bien au-delà du budget.`, `${count(run.cuts)} cuts: far beyond the budget.`)),
      };
    },
  },
];

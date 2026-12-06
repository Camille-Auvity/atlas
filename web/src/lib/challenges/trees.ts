import { repaired, type Challenge } from "../challenge";
import {
  errorRate, errorsByForestSize, grow, growForest, importance, leafCount, logisticRule, probabilityOf, prune, sampleRows, treeCorrelation, withNoiseColumns,
  type Forest, type Row, type Tree,
} from "../demos/cart";
import { num, percentOf } from "../format";
import { tr } from "../i18n";
import { createRng } from "../rng";

// The broken models of the decision tree fiche, each on the data its fiche opens with.

export const TREE = { seed: 1, n: 160, test: 600 };
const NEAR = 0.19; // error on new clients that counts as repaired
const STEADY = 0.1; // spread of the first threshold that counts as steady
const DIAGONAL = 0.08;
const percent = (v: number, digits = 1) => percentOf(v, digits);
const error = (tree: Tree, rows: Row[]) => errorRate(rows, (x) => probabilityOf(tree, x));

export type TreeKnobs = { depth: number; minLeaf: number; alpha: number; n: number; logistic: boolean };
export type TreeId = "deep" | "sample" | "diagonal";
export type TreeChallenge = Challenge<TreeKnobs> & { id: TreeId; offers: (keyof TreeKnobs)[] };
const BASE: TreeKnobs = { depth: 15, minLeaf: 1, alpha: 0, n: TREE.n, logistic: false };

const blocks = (n = TREE.n) => sampleRows("blocks", TREE.seed, n);
const fresh = sampleRows("blocks", 900 + TREE.seed, TREE.test);
const diagonal = sampleRows("diagonal", 4, TREE.n);
const diagonalFresh = sampleRows("diagonal", 904, TREE.test);

/** The tree a challenge draws, and the data it was grown on. */
export function treeRun(id: TreeId, k: TreeKnobs): { rows: Row[]; tree: Tree; test: Row[] } {
  const rows = id === "diagonal" ? diagonal : blocks();
  return { rows, tree: prune(grow(rows, { maxDepth: k.depth, minLeaf: k.minLeaf }), k.alpha), test: id === "diagonal" ? diagonalFresh : fresh };
}

/** The first question of 20 trees, each grown on a resample of the same clients. */
export function firstQuestions(n: number): { feature: number; threshold: number }[] {
  const rows = blocks(n);
  const rng = createRng(51);
  return Array.from({ length: 20 }, () => grow(rows.map(() => rows[Math.floor(rng() * rows.length)]), { maxDepth: 2, minLeaf: 3 }))
    .flatMap((t) => (t.split ? [{ feature: t.split.feature, threshold: t.split.threshold }] : []));
}
const reach = (n: number) => {
  const at = firstQuestions(n).map((q) => q.threshold);
  return { low: Math.min(...at), high: Math.max(...at), spread: Math.max(...at) - Math.min(...at) };
};

export const diagonalRule = () => logisticRule(diagonal);

export const TREE_CHALLENGES: TreeChallenge[] = [
  {
    id: "deep", name: tr("Pousser jusqu’au bout", "Pushing all the way"), offers: ["depth", "minLeaf", "alpha"], broken: BASE,
    goal: tr(`Ramenez l’erreur sur des clients neufs sous ${percent(NEAR, 0)}.`, `Bring the error on new clients under ${percent(NEAR, 0)}.`),
    story: () => {
      const { rows, tree, test } = treeRun("deep", BASE);
      const small = treeRun("deep", { ...BASE, depth: 3, minLeaf: 3 }).tree;
      return tr(`${leafCount(tree)} feuilles pour ${rows.length} observations. Erreur d’entraînement : ${percent(error(tree, rows))}. Sur du neuf : ${percent(error(tree, test))}, contre ${percent(error(small, test))} pour un arbre de profondeur 3. L’arbre a appris le bruit par cœur.`,
        `${leafCount(tree)} leaves for ${rows.length} observations. Training error: ${percent(error(tree, rows))}. On new data: ${percent(error(tree, test))}, against ${percent(error(small, test))} for a tree of depth 3. The tree has memorized the noise.`);
    },
    judge: (k) => {
      const { rows, tree, test } = treeRun("deep", k);
      const [train, fresh] = [error(tree, rows), error(tree, test)];
      const met = fresh < NEAR;
      return {
        measure: [tr("Erreur sur du neuf", "Error on new data"), percent(fresh)],
        figures: [[tr("Erreur entraînement", "Training error"), percent(train)], [tr("Feuilles", "Leaves"), String(leafCount(tree))]],
        repaired: met,
        status: repaired(met, tr(`l’arbre ne retient plus que ${leafCount(tree)} feuilles et se trompe moins sur du neuf.`, `the tree keeps only ${leafCount(tree)} leaves and is wrong less often on new data.`),
          train < 0.02 ? tr("l’arbre colle encore à chaque client d’entraînement.", "the tree still sticks to every training client.") : tr(`il reste ${leafCount(tree)} feuilles, et l’erreur sur du neuf vaut encore ${percent(fresh)}.`, `${leafCount(tree)} leaves are left, and the error on new data is still ${percent(fresh)}.`)),
      };
    },
  },
  {
    id: "sample", name: tr("Changer d’échantillon", "Changing the sample"), offers: ["n"], broken: BASE,
    goal: tr(`Resserrez la première question : un seuil qui varie de moins de ${num(STEADY)} d’un rééchantillonnage à l’autre.`, `Tighten the first question: a threshold that varies by less than ${num(STEADY)} from one resample to the next.`),
    story: () => {
      const { low, high } = reach(BASE.n);
      return tr(`Sur 20 rééchantillonnages des mêmes ${BASE.n} clients, la première question reste la même variable, mais son seuil va de ${num(low, 2)} à ${num(high, 2)}. Plus on descend, plus les questions dépendent de l’échantillon : n’interprétez pas trop un arbre isolé.`,
        `Over 20 resamples of the same ${BASE.n} clients, the first question stays the same feature, but its threshold runs from ${num(low, 2)} to ${num(high, 2)}. The further down you go, the more the questions depend on the sample: do not read too much into a single tree.`);
    },
    judge: (k) => {
      const { low, high, spread } = reach(k.n);
      const met = spread < STEADY;
      return {
        measure: [tr("Étendue du seuil de la première question", "Range of the first question’s threshold"), num(spread, 2)],
        figures: [[tr("Seuil le plus bas", "Lowest threshold"), num(low, 2)], [tr("Seuil le plus haut", "Highest threshold"), num(high, 2)]],
        repaired: met,
        status: repaired(met, tr(`avec ${k.n} clients, la première question se retrouve presque au même endroit à chaque fois.`, `with ${k.n} clients, the first question lands in almost the same place every time.`),
          tr(`avec ${k.n} clients, le seuil de la première question bouge encore de ${num(spread, 2)}.`, `with ${k.n} clients, the threshold of the first question still moves by ${num(spread, 2)}.`)),
      };
    },
  },
  {
    id: "diagonal", name: tr("Une frontière en diagonale", "A diagonal boundary"), offers: ["logistic", "depth"], broken: { ...BASE, depth: 8, minLeaf: 3 },
    goal: tr(`Ramenez l’erreur sur des clients neufs sous ${percent(DIAGONAL, 0)}.`, `Bring the error on new clients under ${percent(DIAGONAL, 0)}.`),
    story: () => {
      const stairs = treeRun("diagonal", { ...BASE, depth: 8, minLeaf: 3 });
      return tr(`La vraie frontière est la diagonale. L’arbre la suit en escalier avec ${leafCount(stairs.tree)} feuilles et se trompe sur ${percent(error(stairs.tree, stairs.test))} des cas neufs. Une régression logistique, avec 3 coefficients, se trompe sur ${percent(errorRate(diagonalFresh, logisticRule(diagonal)))}.`,
        `The true boundary is the diagonal. The tree follows it as a staircase with ${leafCount(stairs.tree)} leaves and is wrong on ${percent(error(stairs.tree, stairs.test))} of new cases. A logistic regression, with 3 coefficients, is wrong on ${percent(errorRate(diagonalFresh, logisticRule(diagonal)))}.`);
    },
    judge: (k) => {
      const run = treeRun("diagonal", k);
      const fresh = k.logistic ? errorRate(run.test, logisticRule(run.rows)) : error(run.tree, run.test);
      const met = fresh < DIAGONAL;
      return {
        measure: [tr("Erreur sur du neuf", "Error on new data"), percent(fresh)],
        figures: [[tr("Modèle", "Model"), k.logistic ? tr("régression logistique", "logistic regression") : tr("arbre", "tree")], [tr("Feuilles", "Leaves"), k.logistic ? "–" : String(leafCount(run.tree))]],
        repaired: met,
        status: repaired(met, tr("une frontière oblique se décrit en trois coefficients, pas en escalier.", "a slanted boundary is described by three coefficients, not a staircase."),
          k.logistic ? tr(`l’erreur reste à ${percent(fresh)}.`, `the error stays at ${percent(fresh)}.`) : tr(`l’escalier se trompe encore sur ${percent(fresh)} des cas neufs, quelle que soit la profondeur.`, `the staircase is still wrong on ${percent(fresh)} of new cases, whatever the depth.`)),
      };
    },
  },
];

/* --- Random forest --- */

export const FOREST = { seed: 2, n: 150, size: 100, growth: 9, test: 400 };
const FOREST_NEAR = 0.2; // error on new clients that counts as repaired
const HONEST = 0.03; // how far a score may sit from the error on new clients
const DECORRELATED = 0.5;
const NOISE_SHARE = 0.1;
export const COLUMN_NAMES = ["x₁", "x₂", tr("hasard continu", "continuous noise"), tr("hasard oui / non", "yes / no noise")];

export type ForestKnobs = { size: number; tries: 1 | 2; score: "training" | "oob"; importance: "impurity" | "permutation" };
export type ForestId = "one" | "train" | "bagging" | "importance";
export type ForestChallenge = Challenge<ForestKnobs> & { id: ForestId; offers: (keyof ForestKnobs)[] };
const FOREST_BASE: ForestKnobs = { size: FOREST.size, tries: 1, score: "training", importance: "impurity" };

const disk = sampleRows("disk", FOREST.seed, FOREST.n);
const diskFresh = sampleRows("disk", 900 + FOREST.seed, FOREST.test);
const runs = new Map<number, { forest: Forest; history: ReturnType<typeof errorsByForestSize>; alone: number; rho: number }>();

/** A forest grown on the fiche's clients, with the variables tried at each cut, and what it scores. */
export function forestRun(tries: number) {
  if (!runs.has(tries)) {
    const forest = growForest(disk, FOREST.size, { tries, minLeaf: 1, seed: FOREST.growth });
    runs.set(tries, {
      forest, history: errorsByForestSize(forest, disk, diskFresh),
      alone: forest.trees.reduce((s, t) => s + errorRate(diskFresh, (x) => probabilityOf(t, x)), 0) / FOREST.size,
      rho: treeCorrelation(forest, diskFresh),
    });
  }
  return { rows: disk, test: diskFresh, ...runs.get(tries)! };
}

let weights: ReturnType<typeof importance> | undefined;
/** Importance of four columns, two of them pure noise, by impurity and by permutation. */
export function forestWeights() {
  weights ??= importance(growForest(withNoiseColumns(disk, 41), FOREST.size, { tries: 2, minLeaf: 1, seed: FOREST.growth }), withNoiseColumns(diskFresh, 42));
  return weights;
}
const noiseShare = (k: ForestKnobs) => {
  const w = forestWeights();
  if (k.importance === "impurity") return w.impurity[2] + w.impurity[3];
  const useful = w.permutation.map((v) => Math.max(0, v));
  return (useful[2] + useful[3]) / useful.reduce((s, v) => s + v, 0);
};

export const FOREST_CHALLENGES: ForestChallenge[] = [
  {
    id: "one", name: tr("Revenir à un seul arbre", "Back to a single tree"), offers: ["size"], broken: { ...FOREST_BASE, size: 1 },
    goal: tr(`Ramenez l’erreur sur des clients neufs sous ${percent(FOREST_NEAR, 0)}.`, `Bring the error on new clients under ${percent(FOREST_NEAR, 0)}.`),
    story: () => {
      const run = forestRun(1);
      return tr(`Un arbre profond seul se trompe en moyenne sur ${percent(run.alone)} des cas neufs. La moyenne des ${FOREST.size} arbres : ${percent(run.history[FOREST.size - 1].test)}. Chaque arbre a peu de biais mais beaucoup de variance.`,
        `A single deep tree is wrong on ${percent(run.alone)} of new cases on average. The average of the ${FOREST.size} trees: ${percent(run.history[FOREST.size - 1].test)}. Each tree has little bias but a lot of variance.`);
    },
    judge: (k) => {
      const run = forestRun(1);
      const fresh = run.history[k.size - 1].test;
      const met = fresh < FOREST_NEAR;
      return {
        measure: [tr("Erreur sur du neuf", "Error on new data"), percent(fresh)],
        figures: [[tr("Un arbre seul, en moyenne", "A single tree, on average"), percent(run.alone)], [tr("Hors du sac", "Out of bag"), percent(run.history[k.size - 1].oob)]],
        repaired: met,
        status: repaired(met, tr(`la moyenne de ${k.size} arbres efface une part de la variance de chacun.`, `the average of ${k.size} trees wipes out part of each one’s variance.`),
          tr(`avec ${k.size} arbre${k.size > 1 ? "s" : ""}, l’erreur sur du neuf reste à ${percent(fresh)}.`, `with ${k.size} tree${k.size > 1 ? "s" : ""}, the error on new data stays at ${percent(fresh)}.`)),
      };
    },
  },
  {
    id: "train", name: tr("Noter sur l’entraînement", "Scoring on the training set"), offers: ["score"], broken: FOREST_BASE,
    goal: tr(`Choisissez une note qui ressemble à l’erreur sur du neuf, à moins de ${num(HONEST * 100, 0)} points près.`, `Choose a score that matches the error on new data, to within ${num(HONEST * 100, 0)} points.`),
    story: () => {
      const final = forestRun(1).history[FOREST.size - 1];
      return tr(`Sur ses points d’entraînement, la forêt se trompe sur ${percent(final.training)}. Hors du sac : ${percent(final.oob)}. Sur du neuf : ${percent(final.test)}. Chaque point a été appris par la plupart des arbres : l’erreur d’entraînement ne veut rien dire.`,
        `On its training points, the forest is wrong on ${percent(final.training)}. Out of bag: ${percent(final.oob)}. On new data: ${percent(final.test)}. Every point was learned by most of the trees: the training error means nothing.`);
    },
    judge: (k) => {
      const final = forestRun(1).history[FOREST.size - 1];
      const score = final[k.score];
      const gap = Math.abs(score - final.test);
      const met = gap < HONEST;
      return {
        measure: [k.score === "oob" ? tr("Erreur hors du sac", "Out-of-bag error") : tr("Erreur d’entraînement", "Training error"), percent(score)],
        figures: [[tr("Erreur sur du neuf", "Error on new data"), percent(final.test)], [tr("Écart", "Gap"), percent(gap)]],
        repaired: met,
        status: repaired(met, tr("les points que chaque arbre n’a pas vus donnent une note honnête, sans jeu de test.", "the points each tree has not seen give an honest score, without a test set."),
          tr(`la note s’écarte de ${percent(gap)} de l’erreur sur du neuf : elle est trop optimiste.`, `the score is ${percent(gap)} away from the error on new data: it is too optimistic.`)),
      };
    },
  },
  {
    id: "bagging", name: tr("Retirer le tirage des variables", "Removing the draw of features"), offers: ["tries"], broken: { ...FOREST_BASE, tries: 2 },
    goal: tr(`Rendez les arbres moins semblables : une corrélation entre arbres sous ${num(DECORRELATED)}.`, `Make the trees less alike: a correlation between trees under ${num(DECORRELATED)}.`),
    story: () => {
      const [forest, bagging] = [forestRun(1), forestRun(2)];
      return tr(`Bagging (les 2 variables à chaque coupe) : corrélation entre arbres ${num(bagging.rho, 2)}, erreur ${percent(bagging.history[FOREST.size - 1].test)}. Forêt aléatoire (1 variable tirée au sort) : corrélation ${num(forest.rho, 2)}, erreur ${percent(forest.history[FOREST.size - 1].test)}.`,
        `Bagging (both features at each split): correlation between trees ${num(bagging.rho, 2)}, error ${percent(bagging.history[FOREST.size - 1].test)}. Random forest (1 feature drawn at random): correlation ${num(forest.rho, 2)}, error ${percent(forest.history[FOREST.size - 1].test)}.`);
    },
    judge: (k) => {
      const run = forestRun(k.tries);
      const met = run.rho < DECORRELATED;
      return {
        measure: [tr("Corrélation entre arbres ρ", "Correlation between trees ρ"), num(run.rho, 2)],
        figures: [[tr("Variables à chaque coupe", "Features at each split"), k.tries === 1 ? tr("1, au sort", "1, at random") : tr("les 2", "both")], [tr("Erreur sur du neuf", "Error on new data"), percent(run.history[FOREST.size - 1].test)]],
        repaired: met,
        status: repaired(met, tr("en tirant les variables au sort, les arbres se ressemblent moins et leur moyenne gagne en variance.", "by drawing the features at random, the trees look less alike and their average gains in variance."),
          tr("avec toutes les variables à chaque coupe, les arbres se ressemblent trop.", "with every feature at each split, the trees look too much alike.")),
      };
    },
  },
  {
    id: "importance", name: tr("Croire l’importance par impureté", "Trusting impurity importance"), offers: ["importance"], broken: FOREST_BASE,
    goal: tr(`Ne laissez pas plus de ${percent(NOISE_SHARE, 0)} de l’importance aux deux colonnes de pur hasard.`, `Do not give more than ${percent(NOISE_SHARE, 0)} of the importance to the two columns of pure noise.`),
    story: () => {
      const w = forestWeights();
      return tr(`Par impureté, le hasard continu reçoit ${percent(w.impurity[2], 0)} de l’importance, contre ${percent(w.impurity[3], 0)} pour le hasard oui / non. Par permutation sur du neuf, les mélanger change l’erreur de ${num(w.permutation[2] * 100, 1)} et ${num(w.permutation[3] * 100, 1)} points : ils ne servent à rien.`,
        `By impurity, the continuous noise gets ${percent(w.impurity[2], 0)} of the importance, against ${percent(w.impurity[3], 0)} for the yes / no noise. By permutation on new data, shuffling them changes the error by ${num(w.permutation[2] * 100, 1)} and ${num(w.permutation[3] * 100, 1)} points: they are useless.`);
    },
    judge: (k) => {
      const share = noiseShare(k);
      const met = share < NOISE_SHARE;
      return {
        measure: [tr("Importance des colonnes de hasard", "Importance of the noise columns"), percent(share, 0)],
        figures: [[tr("Mesure", "Measure"), k.importance === "impurity" ? tr("par impureté", "by impurity") : tr("par permutation", "by permutation")], [tr("Part visée", "Target share"), tr(`sous ${percent(NOISE_SHARE, 0)}`, `under ${percent(NOISE_SHARE, 0)}`)]],
        repaired: met,
        status: repaired(met, tr("mélanger ces colonnes ne change rien à l’erreur sur du neuf : la permutation le voit.", "shuffling these columns changes nothing in the error on new data: permutation sees it."),
          tr("l’impureté attribue de l’importance à des colonnes qui ne contiennent aucune information.", "impurity gives importance to columns that hold no information.")),
      };
    },
  },
];

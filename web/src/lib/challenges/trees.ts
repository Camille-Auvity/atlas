import { repaired, type Challenge } from "../challenge";
import {
  errorRate, errorsByForestSize, grow, growForest, importance, leafCount, logisticRule, probabilityOf, prune, sampleRows, treeCorrelation, withNoiseColumns,
  type Forest, type Row, type Tree,
} from "../demos/cart";
import { fr } from "../format";
import { createRng } from "../rng";

// The broken models of the decision tree fiche, each on the data its fiche opens with.

export const TREE = { seed: 1, n: 160, test: 600 };
const NEAR = 0.19; // error on new clients that counts as repaired
const STEADY = 0.1; // spread of the first threshold that counts as steady
const DIAGONAL = 0.08;
const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;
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
    id: "deep", name: "Pousser jusqu’au bout", offers: ["depth", "minLeaf", "alpha"], broken: BASE,
    goal: `Ramenez l’erreur sur des clients neufs sous ${percent(NEAR, 0)}.`,
    story: () => {
      const { rows, tree, test } = treeRun("deep", BASE);
      const small = treeRun("deep", { ...BASE, depth: 3, minLeaf: 3 }).tree;
      return `${leafCount(tree)} feuilles pour ${rows.length} observations. Erreur d’entraînement : ${percent(error(tree, rows))}. Sur du neuf : ${percent(error(tree, test))}, contre ${percent(error(small, test))} pour un arbre de profondeur 3. L’arbre a appris le bruit par cœur.`;
    },
    judge: (k) => {
      const { rows, tree, test } = treeRun("deep", k);
      const [train, fresh] = [error(tree, rows), error(tree, test)];
      const met = fresh < NEAR;
      return {
        measure: ["Erreur sur du neuf", percent(fresh)],
        figures: [["Erreur entraînement", percent(train)], ["Feuilles", String(leafCount(tree))]],
        repaired: met,
        status: repaired(met, `l’arbre ne retient plus que ${leafCount(tree)} feuilles et se trompe moins sur du neuf.`,
          train < 0.02 ? "l’arbre colle encore à chaque client d’entraînement." : `il reste ${leafCount(tree)} feuilles, et l’erreur sur du neuf vaut encore ${percent(fresh)}.`),
      };
    },
  },
  {
    id: "sample", name: "Changer d’échantillon", offers: ["n"], broken: BASE,
    goal: `Resserrez la première question : un seuil qui varie de moins de ${fr(STEADY)} d’un rééchantillonnage à l’autre.`,
    story: () => {
      const { low, high } = reach(BASE.n);
      return `Sur 20 rééchantillonnages des mêmes ${BASE.n} clients, la première question reste la même variable, mais son seuil va de ${fr(low, 2)} à ${fr(high, 2)}. Plus on descend, plus les questions dépendent de l’échantillon : n’interprétez pas trop un arbre isolé.`;
    },
    judge: (k) => {
      const { low, high, spread } = reach(k.n);
      const met = spread < STEADY;
      return {
        measure: ["Étendue du seuil de la première question", fr(spread, 2)],
        figures: [["Seuil le plus bas", fr(low, 2)], ["Seuil le plus haut", fr(high, 2)]],
        repaired: met,
        status: repaired(met, `avec ${k.n} clients, la première question se retrouve presque au même endroit à chaque fois.`,
          `avec ${k.n} clients, le seuil de la première question bouge encore de ${fr(spread, 2)}.`),
      };
    },
  },
  {
    id: "diagonal", name: "Une frontière en diagonale", offers: ["logistic", "depth"], broken: { ...BASE, depth: 8, minLeaf: 3 },
    goal: `Ramenez l’erreur sur des clients neufs sous ${percent(DIAGONAL, 0)}.`,
    story: () => {
      const stairs = treeRun("diagonal", { ...BASE, depth: 8, minLeaf: 3 });
      return `La vraie frontière est la diagonale. L’arbre la suit en escalier avec ${leafCount(stairs.tree)} feuilles et se trompe sur ${percent(error(stairs.tree, stairs.test))} des cas neufs. Une régression logistique, avec 3 coefficients, se trompe sur ${percent(errorRate(diagonalFresh, logisticRule(diagonal)))}.`;
    },
    judge: (k) => {
      const run = treeRun("diagonal", k);
      const fresh = k.logistic ? errorRate(run.test, logisticRule(run.rows)) : error(run.tree, run.test);
      const met = fresh < DIAGONAL;
      return {
        measure: ["Erreur sur du neuf", percent(fresh)],
        figures: [["Modèle", k.logistic ? "régression logistique" : "arbre"], ["Feuilles", k.logistic ? "–" : String(leafCount(run.tree))]],
        repaired: met,
        status: repaired(met, "une frontière oblique se décrit en trois coefficients, pas en escalier.",
          k.logistic ? `l’erreur reste à ${percent(fresh)}.` : `l’escalier se trompe encore sur ${percent(fresh)} des cas neufs, quelle que soit la profondeur.`),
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
export const COLUMN_NAMES = ["x₁", "x₂", "hasard continu", "hasard oui / non"];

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
    id: "one", name: "Revenir à un seul arbre", offers: ["size"], broken: { ...FOREST_BASE, size: 1 },
    goal: `Ramenez l’erreur sur des clients neufs sous ${percent(FOREST_NEAR, 0)}.`,
    story: () => {
      const run = forestRun(1);
      return `Un arbre profond seul se trompe en moyenne sur ${percent(run.alone)} des cas neufs. La moyenne des ${FOREST.size} arbres : ${percent(run.history[FOREST.size - 1].test)}. Chaque arbre a peu de biais mais beaucoup de variance.`;
    },
    judge: (k) => {
      const run = forestRun(1);
      const fresh = run.history[k.size - 1].test;
      const met = fresh < FOREST_NEAR;
      return {
        measure: ["Erreur sur du neuf", percent(fresh)],
        figures: [["Un arbre seul, en moyenne", percent(run.alone)], ["Hors du sac", percent(run.history[k.size - 1].oob)]],
        repaired: met,
        status: repaired(met, `la moyenne de ${k.size} arbres efface une part de la variance de chacun.`,
          `avec ${k.size} arbre${k.size > 1 ? "s" : ""}, l’erreur sur du neuf reste à ${percent(fresh)}.`),
      };
    },
  },
  {
    id: "train", name: "Noter sur l’entraînement", offers: ["score"], broken: FOREST_BASE,
    goal: `Choisissez une note qui ressemble à l’erreur sur du neuf, à moins de ${fr(HONEST * 100, 0)} points près.`,
    story: () => {
      const final = forestRun(1).history[FOREST.size - 1];
      return `Sur ses points d’entraînement, la forêt se trompe sur ${percent(final.training)}. Hors du sac : ${percent(final.oob)}. Sur du neuf : ${percent(final.test)}. Chaque point a été appris par la plupart des arbres : l’erreur d’entraînement ne veut rien dire.`;
    },
    judge: (k) => {
      const final = forestRun(1).history[FOREST.size - 1];
      const score = final[k.score];
      const gap = Math.abs(score - final.test);
      const met = gap < HONEST;
      return {
        measure: [k.score === "oob" ? "Erreur hors du sac" : "Erreur d’entraînement", percent(score)],
        figures: [["Erreur sur du neuf", percent(final.test)], ["Écart", percent(gap)]],
        repaired: met,
        status: repaired(met, "les points que chaque arbre n’a pas vus donnent une note honnête, sans jeu de test.",
          `la note s’écarte de ${percent(gap)} de l’erreur sur du neuf : elle est trop optimiste.`),
      };
    },
  },
  {
    id: "bagging", name: "Retirer le tirage des variables", offers: ["tries"], broken: { ...FOREST_BASE, tries: 2 },
    goal: `Rendez les arbres moins semblables : une corrélation entre arbres sous ${fr(DECORRELATED)}.`,
    story: () => {
      const [forest, bagging] = [forestRun(1), forestRun(2)];
      return `Bagging (les 2 variables à chaque coupe) : corrélation entre arbres ${fr(bagging.rho, 2)}, erreur ${percent(bagging.history[FOREST.size - 1].test)}. Forêt aléatoire (1 variable tirée au sort) : corrélation ${fr(forest.rho, 2)}, erreur ${percent(forest.history[FOREST.size - 1].test)}.`;
    },
    judge: (k) => {
      const run = forestRun(k.tries);
      const met = run.rho < DECORRELATED;
      return {
        measure: ["Corrélation entre arbres ρ", fr(run.rho, 2)],
        figures: [["Variables à chaque coupe", k.tries === 1 ? "1, au sort" : "les 2"], ["Erreur sur du neuf", percent(run.history[FOREST.size - 1].test)]],
        repaired: met,
        status: repaired(met, "en tirant les variables au sort, les arbres se ressemblent moins et leur moyenne gagne en variance.",
          "avec toutes les variables à chaque coupe, les arbres se ressemblent trop."),
      };
    },
  },
  {
    id: "importance", name: "Croire l’importance par impureté", offers: ["importance"], broken: FOREST_BASE,
    goal: `Ne laissez pas plus de ${percent(NOISE_SHARE, 0)} de l’importance aux deux colonnes de pur hasard.`,
    story: () => {
      const w = forestWeights();
      return `Par impureté, le hasard continu reçoit ${percent(w.impurity[2], 0)} de l’importance, contre ${percent(w.impurity[3], 0)} pour le hasard oui / non. Par permutation sur du neuf, les mélanger change l’erreur de ${fr(w.permutation[2] * 100, 1)} et ${fr(w.permutation[3] * 100, 1)} points : ils ne servent à rien.`;
    },
    judge: (k) => {
      const share = noiseShare(k);
      const met = share < NOISE_SHARE;
      return {
        measure: ["Importance des colonnes de hasard", percent(share, 0)],
        figures: [["Mesure", k.importance === "impurity" ? "par impureté" : "par permutation"], ["Part visée", `sous ${percent(NOISE_SHARE, 0)}`]],
        repaired: met,
        status: repaired(met, "mélanger ces colonnes ne change rien à l’erreur sur du neuf : la permutation le voit.",
          "l’impureté attribue de l’importance à des colonnes qui ne contiennent aucune information."),
      };
    },
  },
];

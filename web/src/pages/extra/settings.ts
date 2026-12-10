import { EXTRA, type Recipe } from "../../lib/challenges/extra";
import { percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const SIZES = Array.from({ length: EXTRA.size }, (_, i) => i + 1);
export const PARTS = [{ id: "trees", name: tr("Arbre après arbre", "Tree after tree") }, { id: "noise", name: tr("Des colonnes de hasard", "Random columns") }] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  trees: tr("Comparez les deux recettes sur les mêmes clients : à gauche, l’arbre numéro B ; à droite, la moyenne des B premiers arbres. Les extra-trees tirent chaque coupe au hasard ; la forêt aléatoire cherche la meilleure.",
    "Compare the two recipes on the same clients: on the left, tree number B; on the right, the average of the first B trees. Extra-trees draw each cut at random; the random forest searches for the best."),
  noise: tr("On ajoute deux colonnes de pur hasard aux deux vraies. Regardez, selon le nombre de variables tirées à chaque nœud, ce que devient l’erreur des deux recettes.",
    "Two columns of pure chance are added to the two real ones. See, by the number of features drawn at each node, what becomes of the error of the two recipes."),
};

export const RECIPE_Q = tr("Quelle recette ?", "Which recipe?");
export const SIZE_Q = tr("Combien d’arbres (B) ?", "How many trees (B)?");
export const TRIES_Q = tr("Combien de variables tirées à chaque nœud ?", "How many features drawn at each node?");
export const LEAF_Q = tr("Combien d’observations par feuille, au moins ?", "At least how many observations per leaf?");
export const NOISE_Q = tr("Des colonnes de hasard ?", "Random columns?");

export const RECIPE_OPTIONS: [Recipe, string][] = [
  ["forest", tr("forêt aléatoire (la meilleure coupe)", "random forest (the best cut)")],
  ["extra", tr("extra-trees (une coupe au hasard)", "extra-trees (a cut at random)")],
];
export const triesOptions = (noise: boolean): [number, string][] => (noise
  ? [[1, tr("1", "1")], [2, tr("2", "2")], [4, tr("les 4", "all 4")]]
  : [[1, tr("1", "1")], [2, tr("les 2", "both")]]);
export const LEAF_OPTIONS: [number, string][] = [1, 3, 6, 12].map((v) => [v, String(v)]);
export const NOISE_OPTIONS: [boolean, string][] = [[false, tr("non", "no")], [true, tr("deux colonnes de hasard", "two random columns")]];
export const percent = (v: number, digits = 1) => percentOf(v, digits);

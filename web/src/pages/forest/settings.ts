import { FOREST } from "../../lib/challenges/trees";
import { growForest, importance, withNoiseColumns, type Row } from "../../lib/demos/cart";
import { num, percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const { seed: SEED, n: N, size: B, growth: GROWTH_SEED } = FOREST;
export const SIZES = Array.from({ length: B }, (_, i) => i + 1);

export const PARTS = [
  { id: "trees", name: tr("Arbre après arbre", "Tree after tree") },
  { id: "error", name: tr("L'erreur selon le nombre", "The error by number of trees") },
  { id: "importance", name: tr("Les colonnes de hasard", "The random columns") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  trees: tr("Appuyez sur Lecture : chaque arbre est appris sur son tirage, et la carte de droite montre leur moyenne.",
    "Press Play: each tree is learned on its own draw, and the map on the right shows their average."),
  error: tr("Cliquez pour choisir le nombre d’arbres. Comparez la forêt, en corail, au bagging en pointillés.",
    "Click to choose the number of trees. Compare the forest, in coral, with the bagging, dashed."),
  importance: tr("On ajoute aux données deux colonnes de pur hasard : une bonne mesure d’importance doit les ignorer.",
    "We add two columns of pure chance to the data: a good importance measure should ignore them."),
};

export const percent = (v: number, digits = 1) => percentOf(v, digits);
export const points = (v: number) => `${v >= 0.0005 ? "+" : ""}${num(Math.abs(v) < 0.0005 ? 0 : v * 100, 1)} ${tr("pt", "pp")}`;

export const SIZE_Q = tr("Combien d’arbres (B) ?", "How many trees (B)?");
export const SIZE_ENDS: [string, string] = ["1", String(B)];
export const TRIES_Q = tr("Combien de variables à chaque coupe ?", "How many features at each cut?");
export const TRIES_OPTIONS: [1 | 2, string][] = [[1, tr("1, au sort (forêt)", "1, drawn at random (forest)")], [2, tr("les 2 (bagging)", "both (bagging)")]];
export const LEAF_Q = tr("Combien d’observations par feuille, au moins ?", "At least how many observations per leaf?");
export const LEAF_ENDS: [string, string] = [tr("arbres profonds", "deep trees"), tr("courts", "short")];
export const PAINT_Q = tr("Qu’ajoute un double-clic ?", "What does a double-click add?");
export const SCORE_Q = tr("Noter sur quoi ?", "Score on what?");
export const MEASURE_Q = tr("Mesurer l’importance comment ?", "How to measure importance?");
export const CLIENT_Q = tr("Quel client suivre ?", "Which client to follow?");

export const forestOf = (rows: Row[], tries: number, minLeaf: number) => growForest(rows, B, { tries, minLeaf, seed: GROWTH_SEED });
export const weigh = (rows: Row[], test: Row[], minLeaf: number) =>
  importance(growForest(withNoiseColumns(rows, 41), B, { tries: 2, minLeaf, seed: GROWTH_SEED }), withNoiseColumns(test, 42));

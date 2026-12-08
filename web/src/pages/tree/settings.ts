import { errorRate, probabilityOf, sampleRows, type Row, type Tree } from "../../lib/demos/cart";
import { percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const SEED = 1;
export const N = 160;
export const DEPTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export const CUTS = Array.from({ length: 99 }, (_, i) => (i + 1) / 100);
export const START = { depth: 3, minLeaf: 3, alpha: 0 };
/** The eight clients worked by hand in the course: late, high use, default. */
export const CLIENTS: Row[] = [[0, 0, 0], [0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 0], [1, 1, 1], [1, 0, 1], [1, 1, 0]]
  .map(([late, use, y]) => ({ x: [late, use], y: y as 0 | 1 }));

export const percent = (v: number, digits = 1) => percentOf(v, digits);
export const error = (tree: Tree, rows: Row[]) => errorRate(rows, (x) => probabilityOf(tree, x));
/** The clients of the fiche, and fresh ones the tree has not seen. */
export const clientsOf = (seed: number, n = N) => sampleRows("blocks", seed, n);
export const freshOf = (seed: number) => sampleRows("blocks", 900 + seed, 600);

export const PARTS = [
  { id: "grow", name: tr("L'arbre pousse", "The tree grows") },
  { id: "cut", name: tr("Couper à la main", "Cutting by hand") },
  { id: "depth", name: tr("Choisir la profondeur", "Choosing the depth") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  grow: tr("Appuyez sur Lecture : l’arbre pose ses questions une à une, et chacune découpe le plan en rectangles.",
    "Press Play: the tree asks its questions one by one, and each one cuts the plane into rectangles."),
  cut: tr("Glissez la coupe sur le plan. Le meilleur seuil est celui qui laisse le moins de mélange de chaque côté.",
    "Drag the cut across the plane. The best threshold is the one that leaves the least mixing on each side."),
  depth: tr("Une erreur par profondeur. Cherchez la plus petite profondeur dont l’erreur reste proche du meilleur.",
    "One error per depth. Look for the smallest depth whose error stays close to the best."),
};

export const DEPTH_Q = tr("Jusqu’à combien de questions d’affilée ?", "Up to how many questions in a row?");
export const DEPTH_ENDS: [string, string] = [tr("1 question", "1 question"), tr("jusqu'au bout", "all the way")];
export const LEAF_Q = tr("Combien d’observations par feuille, au moins ?", "At least how many observations per leaf?");
export const LEAF_ENDS: [string, string] = ["1", "30"];
export const ALPHA_Q = tr("Combien élaguer (α) ?", "How much to prune (α)?");
export const ALPHA_ENDS: [string, string] = [tr("aucun", "none"), tr("sévère", "severe")];
export const VARIABLE_Q = tr("Quelle variable couper ?", "Which feature to cut?");
export const PAINT_Q = tr("Qu’ajoute un double-clic ?", "What does a double-click add?");
export const MODEL_Q = tr("Quel modèle ?", "Which model?");
export const SIZE_Q = tr("Combien de clients ?", "How many clients?");
export const SIZE_ENDS: [string, string] = ["160", "640"];
export const THRESHOLD_Q = tr("Où placer la coupe ?", "Where to place the cut?");
export const THRESHOLD_ENDS: [string, string] = [tr("à gauche", "left"), tr("à droite", "right")];
export const CUTS_Q = tr("Combien de coupes l’arbre a-t-il posées ?", "How many cuts has the tree made?");
export const CUTS_ENDS: [string, string] = [tr("aucune", "none"), tr("toutes", "all")];

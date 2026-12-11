import { NEIGHBOURS, type Shape } from "../../lib/challenges/spectral";
import { tr } from "../../lib/i18n";

export const PARTS = [
  { id: "graph", name: tr("Le graphe", "The graph") },
  { id: "spectrum", name: tr("Les valeurs propres", "The eigenvalues") },
  { id: "groups", name: tr("Les groupes", "The groups") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  graph: tr("Chaque point est relié à ses plus proches voisins. Avec trop peu de voisins, le graphe se défait en îlots ; avec trop, il relie des groupes qui n’ont rien à voir (les ponts, en corail).", "Each point is linked to its nearest neighbours. With too few neighbours, the graph falls apart into islands; with too many, it links groups that have nothing to do with each other (the bridges, in coral)."),
  spectrum: tr("Les plus petites valeurs propres du graphe comptent ses morceaux presque séparés, et leurs vecteurs placent chaque point sur un axe où les groupes forment des tas.", "The smallest eigenvalues of the graph count its nearly separate pieces, and their vectors place each point on an axis where the groups form lumps."),
  groups: tr("k-means sur les vecteurs propres, ou sur les points : sur quelles formes le graphe fait-il la différence ?", "k-means on the eigenvectors, or on the points: on which shapes does the graph make the difference?"),
};

export const SHAPE_Q = tr("Quelle forme de groupes ?", "Which shape of groups?");
export const NEIGHBOURS_Q = tr("Combien de voisins ?", "How many neighbours?");
export const GROUPS_Q = tr("Combien de groupes demander ?", "How many groups to ask for?");
export const METHOD_Q = tr("Quelle méthode ?", "Which method?");
export const NEIGHBOURS_ENDS: [string, string] = tr(["peu", "beaucoup"], ["few", "many"]);
export const GROUPS_ENDS: [string, string] = tr(["moins", "plus"], ["fewer", "more"]);

export const SHAPE_OPTIONS: [Shape, string][] = [
  ["crescents", tr("deux croissants", "two crescents")],
  ["rings", tr("un disque dans un anneau", "a disk in a ring")],
  ["blobs", tr("trois boules", "three balls")],
];
export type Method = "spectral" | "plain";
export const METHOD_OPTIONS: [Method, string][] = [["plain", "k-means"], ["spectral", tr("spectral", "spectral")]];
export const FEW_OPTIONS: [number, string][] = [3, 10, 40].map((v) => [v, String(v)]);
export const SCALES = { NEIGHBOURS };

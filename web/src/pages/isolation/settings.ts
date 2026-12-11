import { ISO, ruleName, RULES, SUBSAMPLES, type Rule, type Spot } from "../../lib/challenges/isolation";
import type { World } from "../../lib/demos/isolation";
import { percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const TREES = ISO.trees;
export const PARTS = [{ id: "isolate", name: tr("Isoler un point", "Isolate a point") }, { id: "threshold", name: tr("Où mettre le seuil", "Where to set the threshold") }] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  isolate: tr("Choisissez un point : à gauche, les coupes au hasard de l’arbre numéro B et la case où ce point finit seul ; à droite, le score moyen de B arbres sur tout le plan. Moins il faut de coupes, plus le point est une anomalie.",
    "Choose a point: on the left, the random cuts of tree number B and the cell where the point ends up alone; on the right, the average score of B trees over the whole plane. The fewer cuts it takes, the more the point is an anomaly."),
  threshold: tr("Les losanges sont les anomalies que la simulation a plantées, le fond est le score. Choisissez la part des points à signaler : plus elle est grande, plus on retrouve d’anomalies, et plus il y a de fausses alertes.",
    "The diamonds are the anomalies the simulation planted, the background is the score. Choose the share of points to flag: the larger it is, the more anomalies are found, and the more false alerts there are."),
};

export const SPOT_Q = tr("Quel point isoler ?", "Which point to isolate?");
export const TREES_Q = tr("Combien d’arbres (B) ?", "How many trees (B)?");
export const SUB_Q = tr("Combien de points par arbre ?", "How many points per tree?");
export const WORLD_Q = tr("Quels clients ?", "Which clients?");
export const SHARE_Q = tr("Quelle part des points signaler ?", "What share of the points to flag?");
export const RULE_Q = tr("Quelle règle d’alerte ?", "Which alert rule?");

export const SPOT_OPTIONS: [Spot, string][] = [
  ["centre", tr("au centre du nuage", "at the centre of the cloud")],
  ["edge", tr("au bord du nuage", "at the edge of the cloud")],
  ["far", tr("loin du nuage (une anomalie)", "far from the cloud (an anomaly)")],
];
export const SUB_OPTIONS: [number, string][] = SUBSAMPLES.map((v) => [v, String(v)]);
export const WORLD_OPTIONS: [World, string][] = [
  ["round", tr("un nuage rond, des anomalies éparses", "a round cloud, scattered anomalies")],
  ["group", tr("un groupe d’anomalies serrées", "a tight group of anomalies")],
  ["band", tr("une bande étroite en diagonale", "a thin diagonal band")],
];
export const RULE_OPTIONS: [Rule, string][] = RULES.map((r) => [r, ruleName(r)]);
export const percent = (v: number, digits = 0) => percentOf(v, digits);

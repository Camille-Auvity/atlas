import { KS, MAX_K, methodName, ruleName, RULES, type Rule, type Spot } from "../../lib/challenges/lof";
import type { Method, World } from "../../lib/demos/lof";
import { percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const PARTS = [
  { id: "who", name: tr("Distance ou densité ?", "Distance or density?") },
  { id: "k", name: tr("Choisir k", "Choosing k") },
  { id: "threshold", name: tr("Où mettre le seuil", "Where to set the threshold") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  who: tr("Comparez deux façons de noter l’étrangeté d’un point : sa distance à son k-ième voisin, ou son facteur local. Les losanges sont les anomalies que la simulation a plantées ; les cercles marquent les scores les plus hauts.",
    "Compare two ways of rating how strange a point is: its distance to its k-th neighbour, or its local factor. The diamonds are the anomalies the simulation planted; the circles mark the highest scores."),
  k: tr("L’AUC dit si les anomalies ont un score plus haut que les points ordinaires (1 = parfait, 0,5 = hasard). Déplacez k : la ligne verticale suit.",
    "The AUC says whether the anomalies score higher than the ordinary points (1 = perfect, 0.5 = chance). Move k: the vertical line follows."),
  threshold: tr("Le facteur ne dit pas où s’arrêter. Choisissez la part des points à signaler : plus elle est grande, plus on retrouve d’anomalies, et plus il y a de fausses alertes.",
    "The factor does not say where to stop. Choose the share of points to flag: the larger it is, the more anomalies are found, and the more false alerts there are."),
};

export const SPOT_Q = tr("Quel point regarder ?", "Which point to look at?");
export const K_Q = tr("Combien de voisins (k) ?", "How many neighbours (k)?");
export const WORLD_Q = tr("Quelles données ?", "Which data?");
export const METHOD_Q = tr("Quel score ?", "Which score?");
export const SHARE_Q = tr("Quelle part des points signaler ?", "What share of the points to flag?");
export const RULE_Q = tr("Quelle règle d’alerte ?", "Which alert rule?");
export const MIN_K = 2;
export { MAX_K };

export const SPOT_OPTIONS: [Spot, string][] = [
  ["tight", tr("au centre du nuage serré", "at the centre of the tight cloud")],
  ["loose", tr("dans le nuage clairsemé", "in the loose cloud")],
  ["local", tr("près du nuage serré (une anomalie)", "near the tight cloud (an anomaly)")],
];
export const WORLD_OPTIONS: [World, string][] = [
  ["round", tr("un seul nuage, des anomalies éparses", "a single cloud, scattered anomalies")],
  ["densities", tr("un nuage serré, un nuage clairsemé", "a tight cloud, a loose cloud")],
  ["group", tr("un petit groupe d’anomalies serrées", "a small tight group of anomalies")],
];
export const METHOD_OPTIONS: [Method, string][] = (["lof", "distance"] as Method[]).map((m) => [m, methodName(m)]);
export const K_OPTIONS: [number, string][] = KS.map((v) => [v, String(v)]);
export const RULE_OPTIONS: [Rule, string][] = RULES.map((r) => [r, ruleName(r)]);
export const percent = (v: number, digits = 0) => percentOf(v, digits);

import { ETAS, lossName, MOST_TREES, patienceName, PATIENCES } from "../../lib/challenges/gradient";
import { LOSSES, type Loss } from "../../lib/demos/gradient";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const PARTS = [
  { id: "loss", name: tr("Quelle perte", "Which loss") },
  { id: "step", name: tr("Le pas et les arbres", "The step and the trees") },
  { id: "stop", name: tr("S’arrêter à temps", "Stopping in time") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  loss: tr("Chaque arbre apprend l’opposé de la pente de la perte : le reste pour la perte au carré, tout autre chose pour les autres. Poussez quelques points loin de la courbe et regardez ce que chaque perte en fait.",
    "Each tree learns the opposite of the slope of the loss: the residual for the squared loss, something else for the others. Push a few points far from the curve and watch what each loss makes of them."),
  step: tr("Un pas plus petit fait moins de chemin par arbre : il en faut plus. Changez le pas, et cherchez le nombre d’arbres où l’erreur sur de nouveaux points est la plus basse.",
    "A smaller step covers less ground per tree: more are needed. Change the step, and look for the number of trees where the error on new points is lowest."),
  stop: tr("Les points de validation disent quand cesser d’ajouter des arbres : on s’arrête quand ils n’ont plus progressé depuis un moment. Les nouveaux points jugent le résultat.",
    "The validation points say when to stop adding trees: stop once they have not improved for a while. The new points judge the result."),
};

export const LOSS_Q = tr("Quelle perte ?", "Which loss?");
export const WILD_Q = tr("Des points aberrants ?", "Wild points?");
export const ADDED_Q = tr("Combien d’arbres ajouter ?", "How many trees to add?");
export const ETA_Q = tr("Quel pas (η) ?", "Which step (η)?");
export const TREES_Q = tr("Combien d’arbres garder ?", "How many trees to keep?");
export const PATIENCE_Q = tr("Combien d’arbres attendre sans progrès ?", "How many trees to wait without progress?");
export const LOSS_TREES = 99;
export const STEP_ETA = 0.1;

export const LOSS_OPTIONS: [Loss, string][] = LOSSES.map((l) => [l, lossName(l)]);
export const WILD_OPTIONS: [boolean, string][] = [[false, tr("aucun", "none")], [true, tr("8 % des points", "8 % of the points")]];
export const ETA_OPTIONS: [number, string][] = ETAS.map((e) => [e, num(e, 2)]);
export const PATIENCE_OPTIONS: [number, string][] = PATIENCES.map((p) => [p, patienceName(p)]);
export { MOST_TREES };

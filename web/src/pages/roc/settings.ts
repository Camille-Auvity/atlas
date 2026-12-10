import { COSTS } from "../../lib/challenges/roc";
import { num, percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { dmath } from "../../lib/dmath";

export const PARTS = [{ id: "roc", name: tr("La courbe ROC", "The ROC curve") }, { id: "cost", name: tr("Le seuil et le coût", "Threshold and cost") }] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  roc: tr("Éloignez ou rapprochez les bons et les mauvais payeurs, puis déplacez le seuil : le point glisse le long de la courbe.",
    "Pull the good and the bad payers apart or push them together, then move the threshold: the dot slides along the curve."),
  cost: tr("Un défaut manqué coûte plus cher qu’un bon client refusé. Déplacez le seuil et regardez le coût total.",
    "A missed default costs more than a good client turned away. Move the threshold and watch the total cost."),
};

export const THRESHOLD_Q = tr("À partir de quelle probabilité refuser le client ?", "From what probability to turn the client away?");
export const THRESHOLD_ENDS: [string, string] = [tr("refuser souvent", "often"), tr("rarement", "rarely")];
export const SEPARATION_Q = tr("À quel point les défauts se distinguent-ils des bons clients ?", "How far apart are the defaults and the good clients?");
export const SEPARATION_ENDS: [string, string] = [tr("à peine", "barely"), tr("nettement", "clearly")];
export const RATIO_Q = tr("Un défaut manqué coûte combien de bons clients refusés ?", "A missed default costs how many good clients turned away?");
export const RATIO_ENDS: [string, string] = [tr("autant", "as many"), tr("dix fois plus", "ten times more")];
export const ratioOutput = (ratio: number) => tr(`${num(ratio, 1)} pour 1`, `${num(ratio, 1)} to 1`);
export const LEAK_Q = tr("Quelles informations le modèle reçoit-il ?", "What information does the model get?");
export const TEST_SIZE_Q = tr("Combien de clients dans chaque échantillon de test ?", "How many clients in each test sample?");
export const TEST_SIZE_ENDS: [string, string] = [tr("peu", "few"), tr("beaucoup", "many")];

/** The thresholds of the table of ROC points, from strict to lax. */
export const THRESHOLDS = [0.8, 0.5, 0.3, 1 / 6, 0.1];
export const OPENING_THRESHOLD = 0.5;
export const TARGET_RECALL = 0.8;
export const MISSED = COSTS.missed;

export const percent = (v: number, digits = 1) => percentOf(v, digits);
export const grouped = (v: number) => num(v, 0);

/** The mean, the standard deviation and the range of a list of AUCs. */
export const spread = (values: number[]) => {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return { mean, sd: Math.sqrt(values.reduce((a, b) => a + dmath.pow(b - mean, 2), 0) / values.length), low: Math.min(...values), high: Math.max(...values) };
};

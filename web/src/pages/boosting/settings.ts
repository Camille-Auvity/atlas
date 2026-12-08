import { boostRun, type CurveRun } from "../../lib/challenges/boosting";
import { percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const PARTS = [
  { id: "trees", name: tr("Corriger les restes", "Fix the residuals") },
  { id: "ada", name: tr("Peser les erreurs", "Weigh the errors") },
  { id: "xgb", name: tr("La retouche de XGBoost", "XGBoost’s touch-up") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  trees: tr("Chaque nouvel arbre apprend ce que les précédents ont manqué. Revenez au début, puis ajoutez les arbres un à un.",
    "Each new tree learns what the previous ones missed. Go back to the start, then add the trees one by one."),
  ada: tr("AdaBoost additionne des souches, des arbres à une seule question. Après chacune, les points ratés pèsent plus lourd.",
    "AdaBoost adds up stumps, trees with a single question. After each one, the missed points weigh more."),
  xgb: tr("Cent arbres profonds sur les mêmes points. XGBoost peut rétrécir leurs feuilles (λ) et refuser les coupes qui rapportent peu (γ).",
    "A hundred deep trees on the same points. XGBoost can shrink their leaves (λ) and refuse the splits that gain little (γ)."),
};

/** The numbers of trees and of stumps the playbacks stop at. */
export const TREE_STOPS = [0, 1, 2, 3, 4, 5, 8, 12, 20, 30, 50, 100];
export const STUMP_STOPS = [0, 1, 2, 3, 5, 8, 12, 20, 40, 80];
export const MOST_TREES = TREE_STOPS[TREE_STOPS.length - 1];
export const MOST_STUMPS = STUMP_STOPS[STUMP_STOPS.length - 1];
export const DEFAULTS = { eta: 0.3, depth: 1 };

export const percent = (v: number, digits = 1) => percentOf(v, digits);
export const count = (n: number, word: string, english: string) => tr(`${n} ${word}${n > 1 ? "s" : ""}`, `${n} ${english}${n === 1 ? "" : "s"}`);
export const retouch = (lambda: number, gamma: number) => boostRun("cuts", { trees: 0, rounds: 0, lambda, gamma }) as CurveRun;

export const ETA_Q = tr("Quelle part de chaque arbre garder (η) ?", "How much of each tree to keep (η)?");
export const ETA_ENDS: [string, string] = [tr("un petit pas", "a small step"), tr("tout", "all of it")];
export const DEPTH_Q = tr("Combien de questions d’affilée par arbre ?", "How many questions in a row per tree?");
export const LABELS_Q = tr("Les étiquettes sont-elles justes ?", "Are the labels right?");
export const LAMBDA_Q = tr("Combien rétrécir les feuilles (λ) ?", "How much to shrink the leaves (λ)?");
export const LAMBDA_ENDS: [string, string] = [tr("pas du tout", "not at all"), tr("beaucoup", "a lot")];
export const GAMMA_Q = tr("Quel gain exiger d’une coupe (γ) ?", "What gain to demand of a split (γ)?");
export const GAMMA_ENDS: [string, string] = [tr("aucun", "none"), tr("élevé", "high")];
export const TREES_Q = tr("Combien d’arbres ajouter ?", "How many trees to add?");
export const STUMPS_Q = tr("Combien de souches ajouter ?", "How many stumps to add?");
export const KEEP_TREES_Q = tr("Combien d’arbres garder ?", "How many trees to keep?");
export const KEEP_STUMPS_Q = tr("Combien de souches garder ?", "How many stumps to keep?");

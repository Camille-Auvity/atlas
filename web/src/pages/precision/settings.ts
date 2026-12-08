import { POPULATION } from "../../lib/demos/roc";
import { num, percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const PARTS = [{ id: "cells", name: tr("Les quatre cases", "The four cells") }, { id: "curve", name: tr("Précision contre rappel", "Precision against recall") }] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  cells: tr("Déplacez le seuil : à sa droite, les clients sont refusés. Regardez la précision, le rappel et le F1 bouger.", "Move the threshold: to its right, clients are refused. Watch the precision, the recall and the F1 move."),
  curve: tr("Rendez les défauts plus rares sans toucher au modèle, et regardez ce que devient la précision.", "Make defaults rarer without touching the model, and watch what happens to the precision."),
};

export const THRESHOLD_Q = tr("À partir de quelle probabilité refuser le client ?", "From what probability to refuse the client?");
export const THRESHOLD_ENDS: [string, string] = [tr("refuser souvent", "refuse often"), tr("rarement", "rarely")];
export const SHARE_Q = tr("Quelle part des clients fait défaut ?", "What share of clients default?");
export const SHARE_ENDS: [string, string] = [tr("très rare", "very rare"), tr("un sur deux", "one in two")];
export const TEST_Q = tr("Sur quel test mesurer la précision ?", "On which test to measure the precision?");

export const SHARES = [0.5, POPULATION.rate, 0.05, 0.01];
export const percent = (v: number) => percentOf(v, 1);
export const UNDEFINED = tr("non définie", "undefined");
export const count = (v: number) => num(v, 0);
export const PALE = 0.35;

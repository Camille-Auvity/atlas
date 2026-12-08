import { dataProbability, dataSpread } from "../../components/lab/logitView";
import { SPREAD, type Logit, type Obs } from "../../lib/demos/logit";
import { num, percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const FLAT: Logit = { b0: 0, b1: 0 };
export const END = Number.MAX_SAFE_INTEGER;

export const PARTS = [{ id: "curve", name: tr("La courbe en S", "The S-curve") }, { id: "threshold", name: tr("Le seuil d’alerte", "The alert threshold") }] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  curve: tr("Glissez β₀ et β₁, ou appuyez sur Lecture pour voir le maximum de vraisemblance trouver la courbe.", "Drag β₀ and β₁, or press Play to watch maximum likelihood find the curve."),
  threshold: tr("Le modèle donne une probabilité ; à vous de choisir à partir de laquelle sonner l’alerte.", "The model gives a probability; you choose the one at which to sound the alert."),
};

export const CURVE_Q = tr("Quel modèle pour la probabilité ?", "Which model for the probability?");
export const CURVE_OPTIONS: [boolean, string][] = [[false, tr("une droite", "a line")], [true, tr("la courbe en S", "the S-curve")]];
export const LAMBDA_Q = tr("Quelle pénalité sur la pente (λ) ?", "What penalty on the slope (λ)?");
export const THRESHOLD_Q = tr("À partir de quelle probabilité alerter ?", "At what probability to alert?");

export const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
export const percent = (v: number) => percentOf(v, 1);
/** A log-likelihood close to zero keeps enough decimals to be seen moving. */
export const likelihood = (v: number) => (v > -0.00005 ? tr("0,0000", "0.0000") : num(v, v > -1 ? 4 : 2));
/** The month a click or a drag on the chart stands for. */
export const observation = (x: number, y: number): Obs => ({ s: clamp(dataSpread(x), SPREAD.min, SPREAD.max), y: dataProbability(y) > 0.5 ? 1 : 0 });

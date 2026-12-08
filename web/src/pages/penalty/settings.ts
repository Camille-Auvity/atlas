import type { PenaltyKind } from "../../lib/challenges/penalty";
import { tr } from "../../lib/i18n";

export const MAX_POINTS = 40;
export const MIN_POINTS = 4;
export const SEED = 4;

export type Part = "curve" | "path" | "geometry";
export const ASK: Record<Part, string> = {
  curve: tr("Montez λ : les coefficients se resserrent et la courbe se calme. Cherchez où l’erreur test est la plus basse.", "Raise λ: the coefficients tighten and the curve calms down. Look for where the test error is lowest."),
  path: tr("Chaque ligne est un coefficient. Glissez sur le graphique pour régler λ et voir qui tombe à zéro en premier.", "Each line is a coefficient. Drag on the chart to set λ and see which one drops to zero first."),
  geometry: tr("Deux variables seulement. L’estimation est le point de la zone autorisée le plus proche des moindres carrés.", "Just two features. The estimate is the point of the allowed region closest to least squares."),
};

export const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
export const lambdaText = (lambda: number) => (lambda === 0 ? "0" : tr(lambda.toExponential(1).replace(".", ","), lambda.toExponential(1)));

export const LAMBDA_Q = tr("Quelle force de pénalité (λ) ?", "How strong a penalty (λ)?");
export const LAMBDA_ENDS: [string, string] = [tr("presque aucune", "almost none"), tr("très forte", "very strong")];
export const ALPHA_Q = tr("Quelle part pour L1 (α) ?", "How much weight on L1 (α)?");
export const ALPHA_ENDS: [string, string] = ["Ridge", "LASSO"];
export const OUTLIER_Q = tr("Que faire du point aberrant ?", "What to do with the outlier?");

/** The two settings of each fiche's slider, and the first position of λ. */
export const SETTINGS: Record<PenaltyKind, { exponents: [number, number]; start: number }> = {
  ridge: { exponents: [-5, 3], start: 45 },
  lasso: { exponents: [-4, 0.5], start: 50 },
  elastic: { exponents: [-4, 0.5], start: 50 },
};

/** The ends of the λ slider as a position t between 0 and 100 is turned into a number. */
export const round = (v: number, digits = 2) => Number(v.toFixed(digits));

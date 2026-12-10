import type { Kind } from "../../lib/demos/splines";
import { AMBER, CORAL } from "../../components/lab/view";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const PARTS = [{ id: "fit", name: tr("Ajuster la courbe", "Fit the curve") }, { id: "error", name: tr("L’erreur selon les coefficients", "Error by number of coefficients") }] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  fit: tr("Choisissez une famille de courbes et son nombre de coefficients. Les points sont les mêmes : regardez ce que la courbe fait entre eux, et au-delà.",
    "Choose a family of curves and its number of coefficients. The points are the same: watch what the curve does between them, and beyond."),
  error: tr("Chaque famille, avec 2 à 22 coefficients, jugée sur 200 points neufs. Cliquez sur le graphique pour choisir le nombre de coefficients.",
    "Each family, with 2 to 22 coefficients, judged on 200 fresh points. Click the chart to choose the number of coefficients."),
};

export const KIND_Q = tr("Quelle famille de courbes ?", "Which family of curves?");
export const SIZE_Q = tr("Combien de coefficients ?", "How many coefficients?");
export const POINTS_Q = tr("Combien de points d’entraînement ?", "How many training points?");
export const KIND_OPTIONS: [Kind, string][] = [
  ["polynomial", tr("polynôme", "polynomial")], ["cubic", tr("spline cubique", "cubic spline")], ["natural", tr("spline naturelle", "natural spline")],
];
/** The family of each curve on the error chart; the pattern of its line comes with the chart. */
export const KIND_COLORS: Record<Kind, string> = { polynomial: CORAL, cubic: AMBER, natural: "var(--lime)" };
export const KIND_NAMES: Record<Kind, string> = Object.fromEntries(KIND_OPTIONS) as Record<Kind, string>;

/** A ratio of errors in words: a runaway one is not written in digits. */
export const times = (r: number): string => (r >= 1000 ? tr("plus de mille fois", "over a thousand times") : tr(`${num(r, r < 10 ? 1 : 0)} fois`, `${num(r, r < 10 ? 1 : 0)} times`));

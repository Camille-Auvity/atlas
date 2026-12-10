import type { PatternName } from "../../components/lab/patterns";
import { CORAL, MINT, TEXT } from "../../components/lab/view";
import type { Method } from "../../lib/challenges/quantile";
import type { Line } from "../../lib/demos/linear";
import { percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const PARTS = [{ id: "line", name: tr("Une droite par quantile", "A line per quantile") }, { id: "band", name: tr("Une bande qui suit le bruit", "A band that follows the noise") }] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  line: tr("Choisissez la part des points qui doit rester sous la droite. La droite se place seule, en minimisant la perte en V ; les ronds creux sont les points au-dessus d’elle.",
    "Choose the share of the points that must stay under the line. The line places itself, by minimizing the V-shaped loss; the hollow rings are the points above it."),
  band: tr("Deux droites, une basse et une haute, forment une bande qui doit tenir une part des points neufs. Regardez si elle la tient aussi bien à gauche qu’à droite ; les ronds creux sont hors de la bande.",
    "Two lines, a low one and a high one, make a band that should hold a share of the fresh points. See whether it holds it as well on the left as on the right; the hollow rings are outside the band."),
};

export const TAU_Q = tr("Quelle part des points sous la droite (τ) ?", "What share of the points under the line (τ)?");
export const TAIL_Q = tr("Quelle part laissée de chaque côté de la bande ?", "What share is left on each side of the band?");
export const CONSTANT_Q = tr("Quelle hauteur pour la droite horizontale ?", "How high should the horizontal line be?");
export const OUTLIERS_Q = tr("Que faire des trois points très bas ?", "What about the three very low points?");
export const METHOD_Q = tr("Quelle droite ?", "Which line?");
export const BAND_Q = tr("Quelle bande ?", "Which band?");
export const POINTS_Q = tr("Combien de points d’entraînement ?", "How many training points?");
export const QUANTILE_Q = tr("Quel quantile (τ) ?", "Which quantile (τ)?");

export const OUTLIER_OPTIONS: [boolean, string][] = [[false, tr("les retirer", "remove them")], [true, tr("les garder", "keep them")]];
export const METHOD_OPTIONS: [Method, string][] = [["mean", tr("moindres carrés", "least squares")], ["quantile", tr("quantile", "quantile")]];
export const BAND_OPTIONS: [Method, string][] = [["mean", tr("largeur constante", "constant width")], ["quantile", tr("deux quantiles", "two quantiles")]];
export const percent = (v: number) => percentOf(v, 0);
export const TAUS: [number, string][] = [[0.1, percent(0.1)], [0.5, tr("50 % (médiane)", "50% (median)")], [0.9, percent(0.9)]];
export const TAILS: [number, string][] = [[0.05, percent(0.05)], [0.1, percent(0.1)], [0.2, percent(0.2)]];
export const LOW_TAILS: [number, string][] = [[0.05, percent(0.05)], [0.1, percent(0.1)], [0.3, percent(0.3)]];

/** What the filled and the hollow points mean, next to a line that splits them. */
export const UNDER = tr("points (pleins : sous la droite en trait plein, creux : au-dessus)", "points (filled: under the solid line, hollow: above it)");

export type Drawn = { line: Line; color: string; name: string; pattern: PatternName };

/** The lines of the fiche keep their colour and their pattern from chart to chart. */
export const quantileLine = (line: Line, name: string): Drawn => ({ line, color: CORAL, name, pattern: "solid" });
export const meanLine = (line: Line): Drawn => ({ line, color: TEXT, name: tr("moindres carrés", "least squares"), pattern: "dotted" });
export const trueLine = (line: Line, name = tr("vraie droite", "true line")): Drawn => ({ line, color: MINT, name, pattern: "dashed" });

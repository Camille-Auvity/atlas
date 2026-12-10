import { dmath } from "../../lib/dmath";
import type { PatternName } from "../../components/lab/patterns";
import { CORAL, MINT, TEXT } from "../../components/lab/view";
import type { Envelope, Model } from "../../lib/challenges/poisson";
import { DISPERSED } from "../../lib/demos/poisson";
import { percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const PARTS = [{ id: "fit", name: tr("Ajuster le compte", "Fit the count") }, { id: "time", name: tr("Les durées d’observation", "The observation times") }] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  fit: tr("Des comptes (des appels, des pannes, des visites) dont le taux monte avec x. Choisissez le modèle, puis rendez les comptes plus dispersés que Poisson et lisez ce que devient l’intervalle de la pente.",
    "Counts (calls, failures, visits) whose rate climbs with x. Choose the model, then make the counts more dispersed than Poisson and read what happens to the interval of the slope."),
  time: tr("Chaque compte vient d’une durée d’observation, plus longue quand x est grand ; les cercles sont d’autant plus gros que la durée est longue. Voyez ce que devient la pente selon qu’on tient compte des durées ou non.",
    "Each count comes from an observation time, longer when x is large; the circles are bigger the longer the time. See what the slope becomes depending on whether the times are accounted for."),
};

export const MODEL_Q = tr("Quel modèle ?", "Which model?");
export const NOISE_Q = tr("Les comptes varient comment ?", "How do the counts vary?");
export const OFFSET_Q = tr("Que faire des durées ?", "What about the times?");
export const SCALED_Q = tr("Quel intervalle pour la pente ?", "Which interval for the slope?");
export const ENVELOPE_Q = tr("Quelle bande de ± 2 écarts ?", "Which band of ± 2 spreads?");
export const POSITION_Q = tr("En quel point x ?", "At which x?");

export const MODEL_OPTIONS: [Model, string][] = [["linear", tr("droite", "straight line")], ["poisson", tr("Poisson", "Poisson")]];
export const NOISE_OPTIONS: [number, string][] = [[0, tr("comme Poisson", "like Poisson")], [DISPERSED, tr("plus dispersés", "more dispersed")]];
export const OFFSET_OPTIONS: [boolean, string][] = [[false, tr("les ignorer", "ignore them")], [true, tr("en tenir compte", "account for them")]];
export const SCALED_OPTIONS: [boolean, string][] = [[false, tr("classique", "classic")], [true, tr("corrigé par la dispersion", "scaled by the dispersion")]];
export const ENVELOPE_OPTIONS: [Envelope, string][] = [["constant", tr("largeur constante", "constant width")], ["poisson", tr("moyenne ± 2 √moyenne", "mean ± 2 √mean")]];
export const percent = (v: number) => percentOf(v, 0);

/** A count on the chart: 0 sits near the bottom and 15 near the top; a count beyond that is drawn at the top. */
export const TOP = 15;
export const chartY = (count: number): number => -1.8 + 0.24 * Math.min(count, TOP);
export const COUNT_TICKS: [number, string][] = [0, 5, 10, 15].map((c) => [chartY(c), String(c)]);

/** The mean duration of an observation at x, which is what turns a rate into a mean count. */
export const meanTime = (x: number): number => dmath.exp(0.7 * x + 0.045);

export type Drawn = { f: (x: number) => number; color: string; name: string; pattern: PatternName };
/** The curves of the fiche keep their colour and their pattern from chart to chart. */
export const poissonCurve = (f: (x: number) => number, name = tr("régression de Poisson", "Poisson regression")): Drawn => ({ f, color: CORAL, name, pattern: "solid" });
export const lineCurve = (f: (x: number) => number): Drawn => ({ f, color: TEXT, name: tr("droite (moindres carrés)", "straight line (least squares)"), pattern: "dotted" });
export const truthCurve = (f: (x: number) => number, name = tr("vraie moyenne", "true mean")): Drawn => ({ f, color: MINT, name, pattern: "dashed" });

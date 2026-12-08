import type { Line } from "../../lib/demos/linear";
import { num, percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const RATE = 0.35;
export const STEPS = 40;
/** The line the fiche starts from: far from the points. */
export const GUESS: Line = { a: -0.5, b: -0.4 };
/** Where the two rings that drag the line sit. */
export const HANDLES = [-0.7, 0.7];

export const PARTS = [{ id: "place", name: tr("Poser la droite", "Place the line") }, { id: "descent", name: tr("La descente", "The descent") }] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  place: tr("Tirez la droite par ses deux anneaux, ou réglez α et β. Plus la perte est basse, mieux elle colle aux points.",
    "Drag the line by its two rings, or set α and β. The lower the loss, the better it hugs the points."),
  descent: tr("Chaque endroit de la carte est une droite. Cliquez pour choisir un départ, puis appuyez sur Lecture.",
    "Every spot on the map is a line. Click to pick a start, then press Play."),
};

export const ALPHA_Q = tr("Quelle hauteur en zéro (α) ?", "How high at zero (α)?");
export const BETA_Q = tr("Quelle pente (β) ?", "What slope (β)?");
export const DROP_Q = tr("Que faire du point aberrant ?", "What to do with the outlier?");
export const HEIGHT_Q = tr("À quelle hauteur est-il (y) ?", "How high is it (y)?");
export const SQUARE_Q = tr("Expliquer y par quoi ?", "Explain y with what?");
export const CHANGES_Q = tr("Régresser sur quoi ?", "Regress on what?");
export const ROBUST_Q = tr("Quelles erreurs types ?", "Which standard errors?");

export const DROP_OPTIONS: [boolean, string][] = [[false, tr("le garder", "keep it")], [true, tr("le retirer", "remove it")]];
export const SQUARE_OPTIONS: [boolean, string][] = [[false, "x"], [true, "x²"]];
export const CHANGES_OPTIONS: [boolean, string][] = [[false, tr("les niveaux", "the levels")], [true, tr("les variations", "the changes")]];
export const ROBUST_OPTIONS: [boolean, string][] = [[false, tr("classiques", "classical")], [true, tr("de White", "White’s")]];

export const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
export const near = (v: number) => (Math.abs(v) < 1e-9 ? "0" : num(v));
export const percent = (v: number) => percentOf(v, 1);

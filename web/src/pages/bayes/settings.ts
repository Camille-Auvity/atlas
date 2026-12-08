import { cellMap } from "../../lib/cells";
import { wordName } from "../../lib/challenges/bayes";
import { BORROWERS } from "../../lib/challenges/knn";
import { fitGaussian, gaussianError, gaussianProbability } from "../../lib/demos/bayes";
import { errorsByK } from "../../lib/demos/knn";
import { LOCALE, tr } from "../../lib/i18n";
import { percentOf } from "../../lib/format";

export const PARTS = [{ id: "words", name: tr("Peser les mots", "Weigh the words") }, { id: "bells", name: tr("Deux mesures", "Two measurements") }, { id: "repeat", name: tr("Le prix de la naïveté", "The price of naivety") }] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  words: tr("Un titre de presse arrive. Choisissez ses mots : chacun pousse la probabilité d’une mauvaise nouvelle d’un côté ou de l’autre.", "A press headline comes in. Choose its words: each one pushes the probability of bad news one way or the other."),
  bells: tr("Les mêmes clients que pour les plus proches voisins. Cette fois, chaque classe est résumée par une cloche sur chaque colonne.", "The same clients as for nearest neighbors. This time, each class is summed up by a bell curve on each column."),
  repeat: tr("Plusieurs ratios financiers mesurent la même fragilité. Ajoutez-les un à un, et comparez ce que le modèle annonce à ce qui arrive.", "Several financial ratios measure the same weakness. Add them one at a time, and compare what the model announces with what happens."),
};

export const CELLS = 40;
export const NEIGHBOURS = 15;
/** The headline the reader opens with: loss, debt, contract. */
export const FIRST_WORDS = [7, 8, 1];
export const FIRST_CLIENT: [number, number] = [0.72, 0.62];
export const NAMES = ["x₁", "x₂"];

export const percent = (v: number, digits = 1) => (Number.isNaN(v) ? "–" : percentOf(v, digits));
export const BELLS = fitGaussian(BORROWERS.train);
export const BELLS_ERROR = gaussianError(BELLS, BORROWERS.test);
export const NEIGHBOURS_ERROR = errorsByK(BORROWERS.train, BORROWERS.test, [NEIGHBOURS])[0];
export const BELL_CELLS = cellMap(CELLS, (point) => gaussianProbability(BELLS, point) > 0.5);

export const headline = (words: number[]) => words.map(wordName);
/** A product of probabilities, written out in full with three significant figures. */
export const written = (v: number) => v.toLocaleString(LOCALE, { maximumSignificantDigits: 3 });

export const ALPHA_Q = tr("Combien de comptages ajouter à chaque mot (α) ?", "How many counts to add to each word (α)?");
export const ALPHA_ENDS: [string, string] = tr(["aucun", "beaucoup"], ["none", "a lot"]);
export const WORDS_Q = tr("Quels mots contient le titre ?", "Which words does the headline contain?");
export const WORDS_GROUP = tr("Les mots du titre", "The headline’s words");
export const X1_Q = tr("Première caractéristique du nouveau client (x₁)", "First feature of the new client (x₁)");
export const X2_Q = tr("Seconde caractéristique (x₂)", "Second feature (x₂)");
export const RATIOS_Q = tr("Combien de ratios donner au modèle ?", "How many ratios to give the model?");
export const KEEP_RATIOS_Q = tr("Combien de ratios garder ?", "How many ratios to keep?");
export const PRIOR_Q = tr("Quelle part de défauts annoncer au modèle (a priori) ?", "What share of defaults to tell the model (prior)?");
export const PRIOR_ENDS: [string, string] = tr(["rare", "un sur deux"], ["rare", "one in two"]);
/** The count added to each word until the reader changes it. */
export const SMOOTHING = 1;

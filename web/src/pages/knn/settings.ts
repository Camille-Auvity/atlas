import { BORROWERS } from "../../lib/challenges/knn";
import { crossValidatedErrors, errorsByK, nearness, withNoise } from "../../lib/demos/knn";
import { percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const PARTS = [
  { id: "look", name: tr("Regarder les voisins", "Look at the neighbors") }, { id: "choose", name: tr("Choisir k", "Choose k") },
  { id: "dimension", name: tr("La malédiction de la dimension", "The curse of dimensionality") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  look: tr("Un nouveau client demande un prêt. Touchez le plan pour le déplacer : les k anciens clients les plus proches votent.",
    "A new client asks for a loan. Touch the map to move them: the k closest past clients vote."),
  choose: tr("Combien de voisins consulter ? Touchez la courbe, ou réglez k, et comparez les trois erreurs.",
    "How many neighbors to consult? Touch the curve, or set k, and compare the three errors."),
  dimension: tr("On ajoute à chaque client des colonnes tirées au hasard, sans aucun rapport avec le défaut. La distance, elle, les compte.",
    "We add to each client columns drawn at random, with no relation to default. Distance, however, counts them."),
};

export const CELLS = 40;
export const ODD = Array.from({ length: 100 }, (_, i) => 2 * i + 1);
export const MOST_K = ODD[ODD.length - 1];
/** The numbers of columns of pure chance that are tried, with this many neighbours. */
export const ADDED = [0, 1, 2, 3, 5, 8, 12, 18, 25, 35, 50];
export const SWEEP_K = 15;
export const FIRST_CLIENT: [number, number] = [0.72, 0.62];
export const FIRST_K = 15;

export const percent = (v: number, digits = 1) => percentOf(v, digits);
export const defaultShare = BORROWERS.test.filter((r) => r.y === 1).length / BORROWERS.test.length;

let curves: { train: number[]; validated: number[]; fresh: number[]; best: number } | null = null;
/** The three errors of every odd k; computed once, when first looked at. */
export function errorCurves() {
  if (!curves) {
    const validated = crossValidatedErrors(BORROWERS.train, ODD, 5);
    curves = {
      train: errorsByK(BORROWERS.train, BORROWERS.train, ODD),
      validated,
      fresh: errorsByK(BORROWERS.train, BORROWERS.test, ODD),
      best: ODD[validated.indexOf(Math.min(...validated))],
    };
  }
  return curves;
}

let swept: { error: number[]; near: number[] } | null = null;
/** Error and nearness with more and more columns of pure chance: each step keeps the columns of the one before. */
export function sweep() {
  if (!swept) {
    const most = ADDED[ADDED.length - 1];
    const train = withNoise(BORROWERS.train, most, 21);
    const test = withNoise(BORROWERS.test, most, 22);
    const cut = (rows: typeof train, extra: number) => rows.map((r) => ({ y: r.y, x: r.x.slice(0, 2 + extra) }));
    swept = {
      error: ADDED.map((extra) => errorsByK(cut(train, extra), cut(test, extra), [SWEEP_K])[0]),
      near: ADDED.map((extra) => nearness(cut(train, extra), cut(test, extra))),
    };
  }
  return swept;
}

export const K_Q = tr("Combien de voisins consulter (k) ?", "How many neighbors to consult (k)?");
export const K_ENDS: [string, string] = [tr("un seul", "only one"), tr("presque tous", "almost all")];
export const X1_Q = tr("Première caractéristique du nouveau client (x₁)", "First feature of the new client (x₁)");
export const X2_Q = tr("Seconde caractéristique (x₂)", "Second feature (x₂)");
export const COLUMNS_Q = tr("Combien de colonnes sans rapport ajouter ?", "How many unrelated columns to add?");
export const WRITE_Q = tr("Comment écrire les deux colonnes ?", "How to write the two columns?");
export const SPLIT_Q = tr("Comment choisir les mois de test ?", "How to choose the test months?");

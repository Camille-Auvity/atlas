import { SIZES, K, LAMBDA, type Method, type Source, type Unit, type Writing, column } from "../../lib/demos/scaling";
import { LOCALE, tr } from "../../lib/i18n";
import { money, num, percentOf } from "../../lib/format";

export const PARTS = [
  { id: "write", name: tr("Réécrire les colonnes", "Rewrite the columns") },
  { id: "who", name: tr("Qui y est sensible", "Who is sensitive to it") },
  { id: "new", name: tr("De nouveaux clients", "New clients") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  write: tr(
    "Le revenu et le taux d’endettement de clients simulés. Réécrivez les deux colonnes de la même façon, ajoutez un client hors norme, et regardez où vont les revenus.",
    "The income and debt ratio of simulated clients. Rewrite both columns the same way, add an outlier client, and see where the incomes go.",
  ),
  who: tr(
    "Quatre méthodes apprennent à prévoir un défaut à partir du revenu et du taux d’endettement. Changez l’unité du revenu, puis standardisez.",
    "Four methods learn to predict a default from income and debt ratio. Change the unit of income, then standardize.",
  ),
  new: tr(
    "Un modèle a appris sur des colonnes standardisées. De nouveaux clients arrivent, plus endettés : avec quels nombres les écrire ?",
    "A model has learned on standardized columns. New clients arrive, more indebted: which numbers should you write them with?",
  ),
};

export const BOTH_COLUMNS = tr("Comment écrire les deux colonnes ?", "How to write the two columns?");
export const FAR = tr("Quel revenu déclare un client hors norme ?", "What income does an outlier client report?");
export const UNIT = tr("En quelle unité écrire le revenu ?", "In which unit to write income?");
export const STANDARD = tr("Standardiser les colonnes d’abord ?", "Standardize the columns first?");
export const RISE_Q = tr("De combien de points les nouveaux clients sont-ils plus endettés ?", "By how many points are the new clients more indebted?");
export const SIZE = tr("Combien de nouveaux clients arrivent ensemble ?", "How many new clients arrive together?");
export const WHOSE = tr("Avec quels nombres les écrire ?", "Which numbers to write them with?");

export const WRITINGS: [Writing, string][] = [
  ["raw", tr("telles quelles", "as they are")], ["zscore", tr("centrées-réduites", "standardized")],
  ["minmax", tr("ramenées entre 0 et 1", "scaled between 0 and 1")], ["clipped", tr("rognées, puis centrées-réduites", "clipped, then standardized")],
];
export const UNIT_OPTIONS: [Unit, string][] = [[1, "euros"], [1000, tr("milliers", "thousands")], [1_000_000, tr("millions", "millions")]];
export const YES_NO: [boolean, string][] = [[false, tr("non", "no")], [true, tr("oui", "yes")]];
export const SOURCE_OPTIONS: [Source, string][] = [
  ["train", tr("ceux de l’entraînement", "those of the training set")], ["own", tr("les leurs", "their own")], ["both", tr("les deux réunis", "both combined")],
];

export const METHODS: [Method, string][] = [
  ["knn", tr(`${K} plus proches voisins`, `${K} nearest neighbors`)], ["ridge", tr(`Régression ridge (λ = ${LAMBDA})`, `Ridge regression (λ = ${LAMBDA})`)],
  ["ols", tr("Droite sans pénalité", "Line without a penalty")], ["tree", tr("Arbre de décision", "Decision tree")],
];

export const OPENING = { writing: "zscore" as Writing, extreme: 0, unit: 1 as Unit, standard: false, rise: 10, size: SIZES.length - 1, source: "train" as Source };

export const percent = (v: number) => percentOf(v, 1);
export const grouped = (v: number) => v.toLocaleString(LOCALE);
export const euros = (v: number) => money(grouped(Math.round(v)));
/** A value of the income column, as the writing leaves it. */
export const shown = (v: number, writing: Writing) => (writing === "raw" ? euros(v) : num(v, 3));

/** What is done to the columns before the model reads them, told for the income. */
export function recipe(writing: Writing, extreme: number): string {
  const { column: c } = column(writing, extreme);
  if (writing === "raw") return tr("Les deux colonnes telles quelles. Le graphique montre les revenus, en euros.", "Both columns as they are. The chart shows the incomes, in euros.");
  const rule = `(${tr("revenu", "income")} − ${grouped(Math.round(c.shift))}) / ${grouped(Math.round(c.scale))}`;
  const income = writing === "clipped"
    ? tr(`Revenu d’abord rogné entre ${euros(c.floor)} et ${euros(c.ceiling)}, puis ${rule}.`, `Income first clipped between ${euros(c.floor)} and ${euros(c.ceiling)}, then ${rule}.`)
    : tr(`Chaque revenu devient ${rule}.`, `Each income becomes ${rule}.`);
  return tr(`${income} Le taux d’endettement est réécrit de la même façon.`, `${income} The debt ratio is rewritten the same way.`);
}

/** What the new clients are counted against, when the model reads them. */
export function counted(n: number, source: Source): string {
  if (source === "train") return tr("Taux d’endettement, en écarts-types autour de la moyenne de l’entraînement (trait pointillé).", "Debt ratio, in standard deviations around the training mean (dashed line).");
  const who = n === 1 ? tr("le nouveau est compté", "the new client is counted") : tr("les nouveaux sont comptés", "the new clients are counted");
  const against = source === "own"
    ? (n === 1 ? tr("autour de sa propre moyenne", "around their own mean") : tr("autour de leur propre moyenne, en écarts-types à eux", "around their own mean, in their own standard deviations"))
    : tr("autour d’une moyenne prise sur l’entraînement et eux réunis", "around a mean taken over the training set and them combined");
  return tr(`En bas, ${who} ${against} ; le modèle lit ces nombres comme des mesures de l’entraînement. Trait pointillé : zéro.`, `Below, ${who} ${against}; the model reads these numbers as training measurements. Dashed line: zero.`);
}

export const WRITTEN_AS: Record<Writing, string> = {
  raw: tr("en euros", "in euros"), zscore: tr("centrés-réduits", "standardized"), minmax: tr("ramenés entre 0 et 1", "scaled between 0 and 1"), clipped: tr("rognés puis centrés-réduits", "clipped then standardized"),
};


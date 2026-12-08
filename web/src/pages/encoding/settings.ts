import { BASE, euros } from "../../lib/challenges/encoding";
import type { Handling, Order, Scheme, TargetScheme } from "../../lib/demos/encoding";
import { percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const PARTS = [
  { id: "codes", name: tr("Des codes ou des colonnes", "Codes or columns") }, { id: "columns", name: tr("Les colonnes, une à une", "The columns, one by one") },
  { id: "rare", name: tr("Les quartiers rares", "Rare neighborhoods") }, { id: "name", name: tr("Quand le nom est presque unique", "When the name is almost unique") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  codes: tr("Des ventes de logements dans six quartiers, dont le prix ne dépend que du quartier. Écrivez le quartier en un nombre, ou en une colonne chacun, et voyez ce que le modèle peut en dire.",
    "Home sales in six neighborhoods, where the price depends only on the neighborhood. Write the neighborhood as one number, or as one column each, and see what the model can say about it."),
  columns: tr("Une colonne par quartier, avec ou sans constante. Voyez ce que chaque écriture donne au modèle, et ce qui change quand toutes les colonnes y sont.",
    "One column per neighborhood, with or without an intercept. See what each way of writing gives the model, and what changes when all the columns are in."),
  rare: tr("Le prix d’un quartier où l’on a vendu très peu. Tirez trente fois d’autres ventes, et voyez à quel point l’estimation change.",
    "The price of a neighborhood where very few sales were made. Draw other sales thirty times, and see how much the estimate changes."),
  name: tr("Cent vingt communes, deux ou trois ventes chacune. Écrire la commune par son prix moyen : à quelle condition cela donne-t-il une vraie information ?",
    "One hundred twenty towns, two or three sales each. Writing the town by its mean price: under what condition does that give real information?"),
};

export const SCHEME_Q = tr("Comment écrire le quartier ?", "How to write the neighborhood?");
export const ORDER_Q = tr("Dans quel ordre numéroter les quartiers ?", "In what order to number the neighborhoods?");
export const COLUMNS_Q = tr("Quelles colonnes écrire ?", "Which columns to write?");
export const MOVE_Q = tr("De combien déplacer la constante ?", "By how much to shift the intercept?");
export const SALES_Q = tr("Combien de ventes dans ce quartier ?", "How many sales in this neighborhood?");
export const PULL_Q = tr("Rapprocher de la moyenne comme avec combien de ventes ?", "Pull toward the mean as if with how many sales?");
export const TARGET_Q = tr("Avec quelle moyenne écrire la commune ?", "With which mean to write the town?");
export const HANDLING_Q = tr("Avec quoi écrire un quartier jamais vu ?", "What to write a never-seen neighborhood with?");
export const NOT_AT_ALL: [string, string] = [tr("pas du tout", "not at all"), tr("vingt", "twenty")];

export const CODE_SCHEMES: [Scheme, string][] = [["codes", tr("un nombre par quartier", "one number per neighborhood")], ["onehot", tr("une colonne par quartier", "one column per neighborhood")]];
export const ALL_SCHEMES: [Scheme, string][] = [
  ...CODE_SCHEMES, ["drop", tr("une colonne de moins et une constante", "one column fewer and an intercept")], ["trap", tr("toutes les colonnes et une constante", "all the columns and an intercept")],
];
export const COLUMN_SCHEMES: [Scheme, string][] = ALL_SCHEMES.slice(1);
export const ORDER_OPTIONS: [Order, string][] = [
  ["alphabetical", tr("alphabétique", "alphabetical")], ["price", tr("du moins cher au plus cher", "cheapest to most expensive")], ["shuffled", tr("au hasard", "at random")],
];
export const HANDLING_OPTIONS: [Handling, string][] = [
  ["zeros", tr("des zéros partout", "zeros everywhere")], ["reference", tr("le quartier de référence", "the reference neighborhood")], ["overall", tr("le prix moyen de tous", "the average price of all")],
];
export const TARGET_OPTIONS: [TargetScheme, string][] = [
  ["naive", tr("avec la vente dedans", "with the sale in it")], ["folds", tr("sur les autres parts des ventes", "on the other folds of the sales")],
  ["smooth", tr("rapprochée de la moyenne générale", "pulled toward the overall mean")],
];

export const OPENING = { scheme: BASE.scheme, order: BASE.order, columns: "drop" as Scheme, move: 0, sales: 3, pull: 0, target: BASE.target, pullTarget: 0 };

export const k = euros;
export const percent = (v: number) => percentOf(v, 0);

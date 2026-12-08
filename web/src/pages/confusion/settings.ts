import type { Direction } from "../../components/lab/confusionTables";
import type { Place, View } from "../../lib/demos/confusion";
import type { Counts } from "../../lib/demos/roc";
import { LOCALE, tr } from "../../lib/i18n";
import { num, percentOf } from "../../lib/format";
import { HEAVY } from "../../lib/challenges/confusion";

export const PARTS = [
  { id: "four", name: tr("Les quatre cases", "The four cells") }, { id: "ten", name: tr("Dix chiffres", "Ten digits") }, { id: "groups", name: tr("Deux groupes", "Two groups") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  four: tr("Déplacez le seuil, puis changez le sens de lecture : le même tableau répond à trois questions différentes.",
    "Move the threshold, then change the reading direction: the same table answers three different questions."),
  ten: tr("Un modèle simple lit 1 000 chiffres jamais vus : il compare chaque image à l’image moyenne de chaque chiffre. Cliquez une case pour voir ce qu’elle contient.",
    "A simple model reads 1,000 digits it has never seen: it compares each image with the average image of each digit. Click a cell to see what it holds."),
  groups: tr("Deux groupes de clients, dont l’un fait deux fois plus souvent défaut, sont jugés au même seuil. Réglez-le et comparez les deux matrices.",
    "Two groups of clients, one of which defaults twice as often, are judged at the same threshold. Set it and compare the two matrices."),
};

export const WAY = tr("Dans quel sens lire le tableau ?", "Which way should the table be read?");
export const REFUSE = tr("À partir de quelle probabilité refuser le client ?", "From what probability should the client be refused?");
export const SHOWN = tr("Que montre chaque case ?", "What does each cell show?");
export const COLOURED = tr("Que montre la couleur des cases ?", "What does the color of the cells show?");
export const WRITTEN = tr("Quel chiffre était écrit ?", "Which digit was written?");
export const ANSWERED = tr("Quelle réponse du modèle regarder ?", "Which answer of the model to look at?");
export const BOTH = tr("À partir de quel risque estimé refuser un client, quel que soit son groupe ?", "From what estimated risk should a client be refused, whatever the group?");
export const KNOWS = tr("Que sait le modèle du groupe ?", "What does the model know about the group?");
export const LAYOUT = tr("Que valent les quatre nombres, dans l’ordre d’affichage ?", "What do the four numbers stand for, in the order printed?");
export const FREQUENT = tr(`Combien de fois plus de ${HEAVY} que des autres chiffres ?`, `How many times more ${HEAVY}s than the other digits?`);
export const FOR_B = tr("À partir de quel risque refuser un client du groupe B ?", "From what risk should a client of group B be refused?");
export const OFTEN: [string, string] = [tr("refuser souvent", "refuse often"), tr("rarement", "rarely")];
export const NONE = tr("aucun refus", "no refusals");

export const DIRECTIONS: [Direction, string][] = [
  ["row", tr("par ligne : ce qui s’est passé", "by row: what happened")], ["column", tr("par colonne : la décision", "by column: the decision")],
  ["total", tr("sur tous les clients", "over all clients")],
];
export const VIEWS: [View, string][] = [
  ["count", tr("le nombre d’images", "the number of images")], ["row", tr("la part de la ligne", "the share of the row")], ["column", tr("la part de la colonne", "the share of the column")],
];

export const percent = (v: number) => percentOf(v, 1);
export const share = (v: number | null) => (v === null ? tr("non définie", "undefined") : percent(v));
export const grouped = (v: number) => v.toLocaleString(LOCALE);
export const two = (v: number) => num(v, 2);
export const defaults = (c: Counts) => (c.tp + c.fn) / (c.tp + c.fn + c.fp + c.tn);
export const refusedShare = (c: Counts) => (c.tp + c.fp) / (c.tp + c.fn + c.fp + c.tn);

export const AUDIT_MODELS: Record<string, string> = { "avec le sexe": tr("avec le sexe", "with sex"), "sans le sexe": tr("sans le sexe", "without sex") };

export const OPENING = { threshold: 0.3, direction: "row" as Direction, view: "count" as View, place: { truth: 8, answered: 3 } as Place, common: 0.22, knows: true };

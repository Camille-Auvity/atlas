import type { FutureFix, OrderFix, RootFix } from "../../lib/challenges/attention";
import { DIM, HAND_SENTENCES, PHRASES, READINGS, UNSEEN } from "../../lib/challenges/attention";
import { attend, QUESTIONS, said, SENTENCES, shown, type Question } from "../../lib/demos/attention";
import { fixed, percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { dmath } from "../../lib/dmath";

/** A sentence as it is written: the article elided before « avocat » takes no space. */
export const joined = (words: string[]) => words.map(shown).join(" ").replace("’ ", "’");
export const SENSES: [number, string][] = HAND_SENTENCES.map((s, i) => [i, joined(s)]);
export const ASKED_PHRASES: [number, string][] = PHRASES.map((p, i) => [i, said(...p, "agit").slice(0, 5).map(shown).join(" ")]);
export const ASKED: [Question, string][] = [["agit", tr("Qui agit ?", "Who acts?")], ["subit", tr("Envers qui ?", "To whom?")]];
export const READ_PHRASES: [number, string][] = READINGS.map((r, i) => [i, said(...r).slice(0, 5).map(shown).join(" ")]);
export const ORDER_OPTIONS: [OrderFix, string][] = [
  ["none", tr("Rien", "Nothing")], ["wider", tr("Seize nombres par mot", "Sixteen numbers per word")],
  ["longer", tr("Trois fois plus de passages", "Three times as many passes")], ["positions", tr("Donner la place de chaque mot", "Give the place of each word")],
];
export const FUTURE_OPTIONS: [FutureFix, string][] = [
  ["none", tr("Rien", "Nothing")], ["more", tr("Deux fois plus de phrases", "Twice as many sentences")],
  ["longer", tr("Deux fois plus de passages", "Twice as many passes")], ["mask", tr("Cacher les mots qui suivent", "Hide the words that follow")],
];
export const ROOT_OPTIONS: [RootFix, string][] = [
  ["none", tr("Rien", "Nothing")], ["words", tr("Trente-deux mots à regarder", "Thirty-two words to look at")],
  ["shorter", tr("Des vecteurs de 32 nombres", "Vectors of 32 numbers")], ["root", tr("Diviser par √64", "Divide by √64")],
];

export const SENTENCE = tr("Quelle phrase ?", "Which sentence?");
export const INSIST = tr("Avec quelle insistance chercher des indices ?", "How hard to look for clues?");
export const QUESTION = tr("Quelle question poser ?", "Which question to ask?");
export const READ_SENTENCE = tr("Quelle phrase lire ?", "Which sentence to read?");
export const READ = tr("Combien de mots ont été lus ?", "How many words have been read?");
export const ORDER = tr("Que donner de plus au modèle ?", "What more to give the model?");
export const FUTURE = tr("Que changer à l’entraînement ?", "What to change in training?");
export const ROOT = tr("Que changer au calcul ?", "What to change in the calculation?");

export const two = (v: number) => fixed(v, 2);
const ASKING: string[] = Object.values(QUESTIONS);
/** The names of the words in a chart's margin, too narrow for a whole question. */
export const marked = (words: string[]) => words.map((w) => (ASKING.includes(w) ? "question" : shown(w)));
export const percent = (v: number) => percentOf(v);
/** A word between quotes, as the language of the page writes them. */
export const quoted = (word: string) => tr(`« ${word} »`, `“${shown(word)}”`);

/** The example of the sheet: one question, three keys of four numbers, and a number for each value. */
export const BY_HAND = attend([1, 1, 1, 1], [[1, 1, 1, 1], [1, 1, 0, 0], [0, 0, 0, 0]], [[10], [4], [0]]);
export const HAND = ["A", "B", "C"].map((name, i) => [name, String(BY_HAND.scores[i]), two(dmath.exp(BY_HAND.scores[i])), two(BY_HAND.weights[i]), ["10", "4", "0"][i]]);

export const learnNote = tr(`Une seule tête d’attention, ${DIM} nombres par mot et par place, entraînée sur ${SENTENCES.length - UNSEEN} phrases ; chaque question compte pour un seul mot.`,
  `A single attention head, ${DIM} numbers per word and per place, trained on ${SENTENCES.length - UNSEEN} sentences; each question counts as a single word.`);

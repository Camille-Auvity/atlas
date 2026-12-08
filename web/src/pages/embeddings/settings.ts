import type { EmbeddingChallenge, EmbeddingKnobs, LengthFix, RoomFix, Weight, WindowFix } from "../../lib/challenges/embeddings";
import { ANALOGIES, DIM, SENTENCES, written } from "../../lib/challenges/embeddings";
import { shown } from "../../lib/demos/embeddings";
import { fixed } from "../../lib/format";
import { tr } from "../../lib/i18n";

export type { EmbeddingChallenge, EmbeddingKnobs };

export const PICKED: [string, string][] = ["reine", "roi", "fille", "chat", "vache", "pomme"].map((w) => [w, shown(w)]);
export const WEIGHTS: [Weight, string][] = [["raw", tr("Comptes bruts", "Raw counts")], ["ppmi", "PPMI"]];
export const CALCULATIONS: [number, string][] = [0, 1, 4, 6].map((i) => [i, written(ANALOGIES[i])]);
export const DIMENSIONS: [number, string][] = [[2, "2"], [4, "4"], [DIM, String(DIM)]];
const NOTHING = tr("Rien", "Nothing");
export const WINDOW_OPTIONS: [WindowFix, string][] = [
  ["none", NOTHING], ["wider", tr("Une fenêtre de 50 mots", "A 50-word window")], ["more", tr("Deux fois plus de phrases", "Twice as many sentences")],
  ["ppmi", tr("Pondérer par PPMI", "Weight by PPMI")], ["narrow", tr("Une fenêtre de 2 mots", "A 2-word window")],
];
export const LENGTH_OPTIONS: [LengthFix, string][] = [
  ["none", NOTHING], ["more", tr("Cinq fois plus de phrases", "Five times as many sentences")], ["window", tr("Une fenêtre de 5 mots", "A 5-word window")],
  ["cosine", tr("Comparer les angles", "Compare the angles")],
];
export const ROOM_OPTIONS: [RoomFix, string][] = [
  ["none", NOTHING], ["more", tr("Dix fois plus de phrases", "Ten times as many sentences")], ["longer", tr("Dix fois plus de passages", "Ten times as many passes")],
  ["eight", tr("Huit coordonnées", "Eight coordinates")],
];

export const WORD = tr("Quel mot regarder ?", "Which word to look at?");
export const NEAR = tr("Combien de mots de chaque côté ?", "How many words on each side?");
export const COUNT = tr("Comment compter ?", "How to count?");
export const CALCULATION = tr("Quel calcul faire ?", "Which calculation to do?");
export const COORDINATES = tr("Combien de coordonnées par mot ?", "How many coordinates per word?");
export const WINDOW = tr("Que changer au comptage ?", "What to change in the counting?");
export const LENGTH = tr("Que changer à la comparaison ?", "What to change in the comparison?");
export const ROOM = tr("Que changer à l’apprentissage ?", "What to change in the learning?");

export const two = (v: number) => fixed(v, 2);
/** Four sentences of the text that hold the word, each said differently. */
export const examples = (word: string) => [...new Set(SENTENCES.filter((s) => s.includes(word)).map((s) => s.map(shown).join(" ")))].slice(0, 4);

/** The pairs of the sheet, with round counts: the word « reine » among a thousand pairs. */
export const HAND = [
  ["une", tr("40 × 200 / 1 000 = 8", "40 × 200 / 1,000 = 8"), "32", "log₂(32 / 8) = 2"],
  ["règne", tr("40 × 25 / 1 000 = 1", "40 × 25 / 1,000 = 1"), "8", "log₂(8 / 1) = 3"],
  ["dort", tr("40 × 100 / 1 000 = 4", "40 × 100 / 1,000 = 4"), "2", tr("moins que le hasard : 0", "less than chance: 0")],
];

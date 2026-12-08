import { MINGLE_PASSES, mingleRun, type Extra, type Keep } from "../../lib/challenges/perceptron";
import { perceptron, score, type Labelled, type Line } from "../../lib/demos/perceptron";
import { tr } from "../../lib/i18n";

export const PARTS = [
  { id: "one", name: tr("Une correction à la fois", "One correction at a time") },
  { id: "gap", name: tr("La largeur du couloir", "The width of the corridor") },
  { id: "mingle", name: tr("Quand les classes se mêlent", "When the classes overlap") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  one: tr("Les observations sont visitées une à une. Chaque fois que la droite se trompe sur l’une d’elles, elle est corrigée ; sinon, rien ne bouge.",
    "The observations are visited one by one. Each time the line gets one of them wrong, it is corrected; otherwise nothing moves."),
  gap: tr("Les deux classes laissent entre elles un couloir vide. Resserrez-le et comptez les corrections.",
    "The two classes leave an empty corridor between them. Narrow it and count the corrections."),
  mingle: tr("Deux nuages qui se recouvrent : aucune droite ne les sépare, le perceptron ne s’arrête donc jamais de lui-même.",
    "Two clouds that overlap: no line separates them, so the perceptron never stops on its own."),
};
export const KEEPS: [Keep, string][] = [["last", tr("La dernière", "The last one")], ["pocket", tr("La meilleure, en poche", "The best, in the pocket")], ["average", tr("La moyenne", "The average")]];
export const EXTRA_OPTIONS: [Extra, string][] = [["none", tr("Aucune", "None")], ["x1sq", "x₁²"], ["x2sq", "x₂²"], ["product", "x₁ · x₂"]];

export const ORDER = tr("Quel ordre de visite ?", "Which visiting order?");
export const WIDTH = tr("Quelle largeur laisser entre les classes ?", "How wide a gap between the classes?");
export const STOP = tr("Après combien de passages s’arrêter ?", "After how many epochs to stop?");
export const KEEP = tr("Quelle droite garder ?", "Which line to keep?");
export const EXTRA = tr("Quelle variable ajouter ?", "Which feature to add?");
export const ROOM = tr("Quelle marge exiger avant de laisser un point ?", "What margin to demand before leaving a point?");

/** The lesson shows the two ends of the corridors, and a visiting order that is not the opening one. */
export const WIDE_GAP = 0.8;
export const NARROW_GAP = 0.05;
export const OTHER_ORDER = 7;

/** Three observations corrected by hand in the going-further sheet. */
export const HAND: Labelled = { points: [[2, 1], [-1, 1], [1, -2]], labels: [1, -1, -1] };
export const HAND_RUN = perceptron(HAND, { passes: 10 });
export const HAND_ROWS = HAND_RUN.visits.slice(0, HAND.points.length).map((visit, i) => ({
  ...visit,
  before: score(i === 0 ? { w: [0, 0], b: 0 } : HAND_RUN.visits[i - 1].line, HAND.points[i]),
}));
export const whole = (v: number) => String(v).replace("-", "−");
/** The side of a line on which a point of the plane falls. */
export const sideOf = (line: Line) => (p: number[]) => score(line, p);

/** Every mistake count of the mingled classes, pass after pass. */
export const traced = () => Array.from({ length: MINGLE_PASSES }, (_, i) => mingleRun(i + 1));

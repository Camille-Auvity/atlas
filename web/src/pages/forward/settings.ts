import type { FlatFix, UnitsFix } from "../../lib/challenges/forward";
import { CORNERS } from "../../lib/challenges/forward";
import { courseSteps, type Final } from "../../lib/demos/forward";
import { COURSE_SAMPLE, type Activation, type Sample } from "../../lib/demos/net";
import type { Labelled } from "../../lib/demos/perceptron";
import { LANG, tr } from "../../lib/i18n";

/** The width of the viewBox of each of the two planes of the corners, drawn side by side. */
export const TWIN = 360;

export const PARTS = [
  { id: "pass", name: tr("La passe, neurone après neurone", "The pass, neuron by neuron") },
  { id: "hidden", name: tr("Ce que la couche cachée fabrique", "What the hidden layer builds") },
  { id: "pieces", name: tr("Compter les morceaux", "Counting the pieces") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  pass: tr("Le petit réseau calculé à la main dans le cours. Choisissez l’observation, puis suivez le calcul de gauche à droite.",
    "The small network worked out by hand in the course. Pick the observation, then follow the calculation from left to right."),
  hidden: tr("Un autre réseau de deux neurones cachés, réglé à la main. Voyez les observations telles qu’elles arrivent, puis telles que la sortie les voit.",
    "Another network with two hidden neurons, set by hand. See the observations as they arrive, then as the output sees them."),
  pieces: tr("Des réseaux aux poids tirés au hasard, quatre neurones par couche. Aucun n’a appris : on regarde seulement ce qu’ils peuvent dessiner.",
    "Networks with randomly drawn weights, four neurons per layer. None has learned: we only look at what they can draw."),
};
export const FUNCTIONS: [Activation, string][] = [["relu", tr("Oui", "Yes")], ["none", tr("Non", "No")]];
export const FLAT_OPTIONS: [FlatFix, string][] = [
  ["none", tr("Rien", "Nothing")],
  ["deeper", tr("Une couche de plus", "One more layer")],
  ["wider", tr("Quatre fois plus de neurones", "Four times as many neurons")],
  ["relu", tr("Une ReLU entre les couches", "A ReLU between the layers")],
];
export const UNITS_OPTIONS: [UnitsFix, string][] = [
  ["raw", tr("Les donner telles quelles", "Feed them as they are")],
  ["own", tr("Les centrer et réduire entre elles", "Center and scale them among themselves")],
  ["train", tr("Reprendre les nombres de l’entraînement", "Reuse the numbers from training")],
];
export const FINAL_OPTIONS: [Final, string][] = [["relu", "ReLU"], ["sigmoid", tr("Sigmoïde", "Sigmoid")], ["none", tr("Aucune", "None")]];

export const FIRST = tr("Que vaut la première entrée ?", "What is the first input?");
export const SECOND = tr("Que vaut la seconde entrée ?", "What is the second input?");
export const CUT = tr("Où couper dans le nouveau plan ?", "Where to cut in the new plane?");
export const LAYERS = tr("Combien de couches cachées ?", "How many hidden layers?");
export const RELU = tr("Une ReLU après chaque somme ?", "A ReLU after each sum?");
export const FLAT = tr("Que changer au réseau ?", "What to change in the network?");
export const UNITS = tr("Que faire des nouvelles observations ?", "What to do with the new observations?");
export const FINAL = tr("Quelle fonction à la sortie ?", "Which function at the output?");

export const short = (v: number) => {
  const text = String(Math.round(v * 1000) / 1000);
  return (LANG === "en" ? text : text.replace(".", ",")).replace("-", "−");
};
export const NOT_YET = tr("pas encore", "not yet");

/** The pass of the slide, for its observation (1, 2). */
export const BY_HAND = courseSteps(COURSE_SAMPLE.x);
export const HAND_ROWS = [
  [tr("Neurone 1", "Neuron 1"), tr("max(0 ; 1 + 0,5×1 − 1×2)", "max(0, 1 + 0.5×1 − 1×2)"), short(BY_HAND.hidden[0].h)],
  [tr("Neurone 2", "Neuron 2"), tr("max(0 ; −1 + 1×1 + 0,5×2)", "max(0, −1 + 1×1 + 0.5×2)"), short(BY_HAND.hidden[1].h)],
  [tr("Sortie", "Output"), tr("0,5 + 1×0 + 2×1", "0.5 + 1×0 + 2×1"), short(BY_HAND.output)],
  [tr("Perte", "Loss"), tr("½ (2,5 − 2)²", "½ (2.5 − 2)²"), short(BY_HAND.loss)],
];

/** Observations marked one and nothing, drawn as the two classes of the plane. */
export const drawn = (data: Sample[]): Labelled => ({ points: data.map((d) => d.x), labels: data.map((d) => (d.y === 1 ? 1 : -1)) });
export const CLASSES = drawn(CORNERS);

/** The cuts of the new plane that leave no corner misclassified, found on the grid of the slider. */
export const CUTS = Array.from({ length: 33 }, (_, i) => Math.round(i * 5) / 100);

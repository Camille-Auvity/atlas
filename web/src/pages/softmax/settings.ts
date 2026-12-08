import type { Paint } from "../../components/lab/softmaxCharts";
import { CLASS_COLORS } from "../../components/lab/view";
import { CLASSES, TEMPERATURES, THRESHOLDS, WEIGHTS, type SoftmaxKnobs } from "../../lib/challenges/softmax";
import { LOCALE, tr } from "../../lib/i18n";
import { percentOf } from "../../lib/format";

export const PARTS = [
  { id: "scores", name: tr("Des scores aux probabilités", "From scores to probabilities") },
  { id: "learn", name: tr("Apprendre les frontières", "Learning the boundaries") },
  { id: "rest", name: tr("Un contre tous", "One against the rest") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  scores: tr(
    "Un client reçoit un score par classe. Softmax en fait des probabilités qui se partagent 100 %. Déplacez les scores.",
    "A client gets one score per class. Softmax turns them into probabilities that share 100%. Move the scores.",
  ),
  learn: tr(
    "Le modèle apprend les poids de chaque score. Rejouez l’apprentissage et regardez les trois territoires se former.",
    "The model learns the weights of each score. Replay the training and watch the three territories form.",
  ),
  rest: tr(
    "Autre façon de faire : trois régressions logistiques, chacune répondant oui ou non pour sa classe, sans consulter les autres.",
    "Another way: three logistic regressions, each answering yes or no for its own class, without consulting the others.",
  ),
};

export type Done = "none" | "shift" | "double";
export const APPLIED: Record<Done, (z: number) => number> = { none: (z) => z, shift: (z) => z + 10, double: (z) => 2 * z };
export const FIRST_SCORES = [2, 1, 0];
export const SCORES = tr(
  ["Score « remboursé » (z₁)", "Score « en retard » (z₂)", "Score « défaut » (z₃)"],
  ["Score “repaid” (z₁)", "Score “late” (z₂)", "Score “default” (z₃)"],
);
export const VIOLET = "var(--violet)";

/** A client at the heart of the three clouds, and one low down where two models fight over it. */
export const FIRST_CLIENT: [number, number] = [0.5, 0.52];
export const LOW_CLIENT: [number, number] = [0.5, 0.2];
/** A temperature that restores the doubt, a weight that finds the late clients, a confidence that is enough. */
export const FINE_TEMPERATURE = 10;
export const FINE_WEIGHT = 8;
export const SURE_ENOUGH = 0.9;
/** Every setting at rest: the broken models as they come. */
export const RESTING: SoftmaxKnobs = { temperature: TEMPERATURES[0], weight: WEIGHTS.min, threshold: THRESHOLDS[0] };

export const percent = (v: number, digits = 0) => percentOf(v, digits);
/** A number of any size, written out in full with three significant figures. */
export const written = (v: number) => v.toLocaleString(LOCALE, { maximumSignificantDigits: 3 });
export const quoted = (k: number) => tr(`« ${CLASSES[k]} »`, `“${CLASSES[k]}”`);
export const mostLikely = (p: number[]) => p.indexOf(Math.max(...p));

/** The colour of the likeliest class, paler the less it stands out from a third. */
export const shade = (p: number[]): Paint => ({ color: CLASS_COLORS[mostLikely(p)], opacity: 0.05 + 0.6 * Math.max(0, Math.max(...p) - 1 / 3) });

/** Where one model alone says yes, its colour; where two do, violet; where none does, nothing. */
export const claimed = (p: number[]): Paint => {
  const yes = p.flatMap((v, k) => (v > 0.5 ? [k] : []));
  if (yes.length === 0) return null;
  return { color: yes.length > 1 ? VIOLET : CLASS_COLORS[yes[0]], opacity: 0.28 };
};

export const X1_Q = tr("Première caractéristique du client (x₁)", "First feature of the client (x₁)");
export const X2_Q = tr("Seconde caractéristique (x₂)", "Second feature (x₂)");
export const WHAT_Q = tr("Que faire aux trois scores ?", "What should be done to the three scores?");
export const TEMPERATURE_Q = tr("Par quelle température diviser les scores (T) ?", "By what temperature should the scores be divided (T)?");
export const TEMPERATURE_ENDS: [string, string] = tr(["tels quels", "très aplatis"], ["as they are", "very flattened"]);
export const WEIGHT_Q = tr("Combien de fois compter un client en retard ?", "How many times should a late client be counted?");
export const THRESHOLD_Q = tr("En dessous de quelle confiance ne pas répondre ?", "Below what confidence should the model not answer?");
export const THRESHOLD_ENDS: [string, string] = tr(["toujours répondre", "presque jamais"], ["always answer", "almost never"]);

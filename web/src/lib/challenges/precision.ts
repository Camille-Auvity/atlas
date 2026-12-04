import { repaired, type Challenge } from "../challenge";
import { evaluation, f1 } from "../demos/precision";
import { countsAt, POPULATION, type Scored } from "../demos/roc";
import { fr } from "../format";

// The broken evaluations of the precision and recall fiche, on the credit clients it opens with.

const F1_GOAL = 0.5;
const RECALL_FLOOR = 0.8;
const PRECISION_FLOOR = 0.3;
/** The share of defaulters in the portfolio the third challenge is about. */
export const PORTFOLIO = 0.02;
export const BALANCED_THRESHOLD = 0.3;
const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;

export type PrecisionKnobs = { threshold: number; balanced: boolean };
export type PrecisionId = "accuracy" | "floor" | "balanced";
export type PrecisionChallenge = Challenge<PrecisionKnobs> & { id: PrecisionId; offers: (keyof PrecisionKnobs)[] };
const BASE: PrecisionKnobs = { threshold: 0.5, balanced: true };

const population = evaluation(POPULATION.rate);
const balancedSet = evaluation(0.5);
const portfolio = evaluation(PORTFOLIO);

const measured = (sample: Scored[], threshold: number) => {
  const at = countsAt(sample, threshold);
  return { ...at, f1: f1(at.precision, at.recall) };
};

/** What a challenge draws: its test set and the threshold applied to it. */
export function precisionRun(id: PrecisionId, k: PrecisionKnobs): { sample: Scored[]; threshold: number } {
  if (id === "balanced") return { sample: k.balanced ? balancedSet : portfolio, threshold: BALANCED_THRESHOLD };
  return { sample: population, threshold: k.threshold };
}

export const PRECISION_CHALLENGES: PrecisionChallenge[] = [
  {
    id: "accuracy", name: "Une exactitude rassurante", offers: ["threshold"], broken: { ...BASE, threshold: 0.9 },
    goal: `Obtenez un F1 d’au moins ${fr(F1_GOAL, 2)}.`,
    story: () => {
      const at = measured(population, 0.9);
      return `Au seuil 0,90, le modèle affiche ${percent(at.accuracy)} d’exactitude. Il ne détecte pourtant que ${percent(at.recall)} des défauts : son F1 vaut ${fr(at.f1, 3)}.`;
    },
    judge: (k) => {
      const at = measured(population, k.threshold);
      const met = at.f1 >= F1_GOAL;
      return {
        measure: ["F1", fr(at.f1, 3)],
        figures: [["Exactitude", percent(at.accuracy)], ["Précision", percent(at.precision)], ["Rappel", percent(at.recall)]],
        repaired: met,
        status: repaired(met, "le modèle détecte enfin des défauts sans refuser n’importe qui, quitte à perdre un peu d’exactitude.",
          at.recall < at.precision ? "trop peu de défauts sont détectés : baissez le seuil." : "trop de refus sont injustifiés : remontez le seuil."),
      };
    },
  },
  {
    id: "floor", name: "Un rappel imposé", offers: ["threshold"], broken: BASE,
    goal: `Détectez au moins ${percent(RECALL_FLOOR, 0)} des défauts en gardant une précision d’au moins ${percent(PRECISION_FLOOR, 0)}.`,
    story: () => {
      const at = measured(population, BASE.threshold);
      return `La banque exige de détecter ${percent(RECALL_FLOOR, 0)} des défauts. Au seuil 0,50, le modèle n’en détecte que ${percent(at.recall)}.`;
    },
    judge: (k) => {
      const at = measured(population, k.threshold);
      const met = at.recall >= RECALL_FLOOR && at.precision >= PRECISION_FLOOR;
      return {
        measure: ["Rappel", percent(at.recall)],
        figures: [["Précision", percent(at.precision)], ["F1", fr(at.f1, 3)], ["Seuil", fr(k.threshold, 2)]],
        repaired: met,
        status: repaired(met, "le rappel exigé est atteint, et la précision reste acceptable.",
          at.recall < RECALL_FLOOR ? "trop de défauts passent encore : baissez le seuil." : "le rappel est là, mais au prix de trop de refus à tort : remontez le seuil."),
      };
    },
  },
  {
    id: "balanced", name: "Un test rééquilibré", offers: ["balanced"], broken: BASE,
    goal: "Annoncez la précision que le modèle aura réellement sur le portefeuille.",
    story: () => {
      const at = measured(balancedSet, BALANCED_THRESHOLD);
      return `Pour avoir assez de défauts, le test a été rééquilibré : un client sur deux fait défaut. La précision annoncée est de ${percent(at.precision)}. Dans le portefeuille réel, seuls ${percent(PORTFOLIO, 0)} des clients font défaut.`;
    },
    judge: (k) => {
      const at = measured(k.balanced ? balancedSet : portfolio, BALANCED_THRESHOLD);
      const met = !k.balanced;
      return {
        measure: ["Précision annoncée", percent(at.precision)],
        figures: [["Rappel", percent(at.recall)], ["Faux positifs", percent(at.falsePositiveRate)], ["Défauts dans le test", percent(k.balanced ? 0.5 : PORTFOLIO, 0)]],
        repaired: met,
        status: repaired(met, "le rappel a à peine bougé, mais la précision est enfin celle du portefeuille.", "ce test contient bien plus de défauts que la réalité, ce qui gonfle la précision."),
      };
    },
  },
];

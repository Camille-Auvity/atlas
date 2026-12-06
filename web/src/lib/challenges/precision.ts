import { repaired, type Challenge } from "../challenge";
import { evaluation, f1 } from "../demos/precision";
import { countsAt, POPULATION, type Scored } from "../demos/roc";
import { num, percentOf } from "../format";
import { tr } from "../i18n";

// The broken evaluations of the precision and recall fiche, on the credit clients it opens with.

const F1_GOAL = 0.5;
const RECALL_FLOOR = 0.8;
const PRECISION_FLOOR = 0.3;
/** The share of defaulters in the portfolio the third challenge is about. */
export const PORTFOLIO = 0.02;
export const BALANCED_THRESHOLD = 0.3;
const percent = percentOf;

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
    id: "accuracy", name: tr("Une exactitude rassurante", "A reassuring accuracy"), offers: ["threshold"], broken: { ...BASE, threshold: 0.9 },
    goal: tr(`Obtenez un F1 d’au moins ${num(F1_GOAL, 2)}.`, `Get an F1 of at least ${num(F1_GOAL, 2)}.`),
    story: () => {
      const at = measured(population, 0.9);
      return tr(
        `Au seuil 0,90, le modèle affiche ${percent(at.accuracy)} d’exactitude. Il ne détecte pourtant que ${percent(at.recall)} des défauts : son F1 vaut ${num(at.f1, 3)}.`,
        `At threshold 0.90, the model shows ${percent(at.accuracy)} accuracy. Yet it detects only ${percent(at.recall)} of the defaults: its F1 is ${num(at.f1, 3)}.`,
      );
    },
    judge: (k) => {
      const at = measured(population, k.threshold);
      const met = at.f1 >= F1_GOAL;
      return {
        measure: ["F1", num(at.f1, 3)],
        figures: [[tr("Exactitude", "Accuracy"), percent(at.accuracy)], [tr("Précision", "Precision"), percent(at.precision)], [tr("Rappel", "Recall"), percent(at.recall)]],
        repaired: met,
        status: repaired(met, tr("le modèle détecte enfin des défauts sans refuser n’importe qui, quitte à perdre un peu d’exactitude.", "the model finally detects defaults without turning anyone away, even if it loses a bit of accuracy."),
          at.recall < at.precision ? tr("trop peu de défauts sont détectés : baissez le seuil.", "too few defaults are detected: lower the threshold.") : tr("trop de refus sont injustifiés : remontez le seuil.", "too many refusals are unjustified: raise the threshold.")),
      };
    },
  },
  {
    id: "floor", name: tr("Un rappel imposé", "A required recall"), offers: ["threshold"], broken: BASE,
    goal: tr(`Détectez au moins ${percent(RECALL_FLOOR, 0)} des défauts en gardant une précision d’au moins ${percent(PRECISION_FLOOR, 0)}.`, `Detect at least ${percent(RECALL_FLOOR, 0)} of the defaults while keeping a precision of at least ${percent(PRECISION_FLOOR, 0)}.`),
    story: () => {
      const at = measured(population, BASE.threshold);
      return tr(
        `La banque exige de détecter ${percent(RECALL_FLOOR, 0)} des défauts. Au seuil 0,50, le modèle n’en détecte que ${percent(at.recall)}.`,
        `The bank requires detecting ${percent(RECALL_FLOOR, 0)} of the defaults. At threshold 0.50, the model detects only ${percent(at.recall)}.`,
      );
    },
    judge: (k) => {
      const at = measured(population, k.threshold);
      const met = at.recall >= RECALL_FLOOR && at.precision >= PRECISION_FLOOR;
      return {
        measure: [tr("Rappel", "Recall"), percent(at.recall)],
        figures: [[tr("Précision", "Precision"), percent(at.precision)], ["F1", num(at.f1, 3)], [tr("Seuil", "Threshold"), num(k.threshold, 2)]],
        repaired: met,
        status: repaired(met, tr("le rappel exigé est atteint, et la précision reste acceptable.", "the required recall is reached, and the precision stays acceptable."),
          at.recall < RECALL_FLOOR ? tr("trop de défauts passent encore : baissez le seuil.", "too many defaults still get through: lower the threshold.") : tr("le rappel est là, mais au prix de trop de refus à tort : remontez le seuil.", "the recall is there, but at the cost of too many wrongful refusals: raise the threshold.")),
      };
    },
  },
  {
    id: "balanced", name: tr("Un test rééquilibré", "A rebalanced test"), offers: ["balanced"], broken: BASE,
    goal: tr("Annoncez la précision que le modèle aura réellement sur le portefeuille.", "Report the precision the model will really have on the portfolio."),
    story: () => {
      const at = measured(balancedSet, BALANCED_THRESHOLD);
      return tr(
        `Pour avoir assez de défauts, le test a été rééquilibré : un client sur deux fait défaut. La précision annoncée est de ${percent(at.precision)}. Dans le portefeuille réel, seuls ${percent(PORTFOLIO, 0)} des clients font défaut.`,
        `To get enough defaults, the test was rebalanced: one client in two defaults. The precision reported is ${percent(at.precision)}. In the real portfolio, only ${percent(PORTFOLIO, 0)} of clients default.`,
      );
    },
    judge: (k) => {
      const at = measured(k.balanced ? balancedSet : portfolio, BALANCED_THRESHOLD);
      const met = !k.balanced;
      return {
        measure: [tr("Précision annoncée", "Precision reported"), percent(at.precision)],
        figures: [[tr("Rappel", "Recall"), percent(at.recall)], [tr("Faux positifs", "False positives"), percent(at.falsePositiveRate)], [tr("Défauts dans le test", "Defaults in the test"), percent(k.balanced ? 0.5 : PORTFOLIO, 0)]],
        repaired: met,
        status: repaired(met, tr("le rappel a à peine bougé, mais la précision est enfin celle du portefeuille.", "the recall has barely moved, but the precision is finally the portfolio’s."), tr("ce test contient bien plus de défauts que la réalité, ce qui gonfle la précision.", "this test holds far more defaults than reality, which inflates the precision.")),
      };
    },
  },
];

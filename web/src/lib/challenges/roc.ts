import { repaired, type Challenge } from "../challenge";
import { cheapest, clients, countsAt, POPULATION, rankAuc, rocCurve, scored, SEPARATION, totalCost, type RocPoint, type Scored } from "../demos/roc";
import { num, percentOf } from "../format";
import { tr } from "../i18n";
import { dmath } from "../dmath";

// The broken evaluations of the ROC fiche, on the credit clients its fiche opens with.

export const COSTS = { missed: 5, refused: 1 };
export const LEAK = 6;
export const TEST_SIZES = { min: 50, max: 800, step: 50 };
const NEAR = 1.05; // a total cost within 5 % of the cheapest threshold
const CREDIBLE = 0.9; // an honest credit AUC does not reach this
const STEADY = 0.03; // the AUC moves by less than this from one test sample to the next
const SAMPLES = 20;
const percent = (v: number, digits = 1) => percentOf(v, digits);

export type RocKnobs = { threshold: number; leak: boolean; testSize: number };
export type RocId = "default" | "leak" | "small";
export type RocChallenge = Challenge<RocKnobs> & { id: RocId; offers: (keyof RocKnobs)[] };
const BASE: RocKnobs = { threshold: 0.5, leak: true, testSize: 50 };

const obs = clients(POPULATION.seed, POPULATION.n, SEPARATION.start, POPULATION.rate);
const honest = scored(obs);
/** The same clients, with one more column: whether they were late on a payment after the default itself. */
const leaked = scored(obs.map((o) => ({ s: o.s + LEAK * o.y, y: o.y })));
const cheapestAt = cheapest(honest, COSTS.missed, COSTS.refused);

/** Test samples of one size, cut one after the other from the same clients. */
export const testSamples = (size: number): Scored[][] =>
  Array.from({ length: Math.min(SAMPLES, Math.floor(honest.length / size)) }, (_, i) => honest.slice(i * size, (i + 1) * size));

const spread = (values: number[]) => {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return { mean, sd: Math.sqrt(values.reduce((a, b) => a + dmath.pow(b - mean, 2), 0) / values.length), low: Math.min(...values), high: Math.max(...values) };
};

/** What a challenge draws: the curve, the faint curves of other samples, and the dot of the chosen threshold. */
export type RocRun = { main: RocPoint[]; others: RocPoint[][]; dot: { fpr: number; tpr: number } | null };

export function rocRun(id: RocId, k: RocKnobs): RocRun {
  if (id === "default") {
    const at = countsAt(honest, k.threshold);
    return { main: rocCurve(honest), others: [], dot: { fpr: at.falsePositiveRate, tpr: at.recall } };
  }
  if (id === "leak") return { main: rocCurve(k.leak ? leaked : honest), others: [], dot: null };
  return { main: rocCurve(honest), others: testSamples(k.testSize).map(rocCurve), dot: null };
}

export const ROC_CHALLENGES: RocChallenge[] = [
  {
    id: "default", name: tr("Le seuil par défaut", "The default threshold"), offers: ["threshold"], broken: BASE,
    goal: tr(`Un défaut manqué coûte ${COSTS.missed} fois un bon client refusé : ramenez le coût total à moins de 5 % au-dessus du minimum.`,
      `A missed default costs ${COSTS.missed} times a good client turned away: bring the total cost to within 5% of the minimum.`),
    story: () => {
      const at = countsAt(honest, 0.5);
      const cost = totalCost(at, COSTS.missed, COSTS.refused);
      return tr(`Au seuil 0,5, le modèle ne détecte que ${percent(at.recall, 0)} des défauts et sa précision est de ${percent(at.accuracy)}. Le coût total est de ${num(cost, 0)}, alors qu’un seuil choisi d’après les coûts descendrait à ${num(cheapestAt.cost, 0)}.`,
        `At threshold 0.5, the model catches only ${percent(at.recall, 0)} of the defaults and its accuracy is ${percent(at.accuracy)}. The total cost is ${num(cost, 0)}, whereas a threshold chosen from the costs would bring it down to ${num(cheapestAt.cost, 0)}.`);
    },
    judge: (k) => {
      const at = countsAt(honest, k.threshold);
      const cost = totalCost(at, COSTS.missed, COSTS.refused);
      const met = cost <= cheapestAt.cost * NEAR;
      return {
        measure: [tr("Coût total", "Total cost"), num(cost, 0)],
        figures: [[tr("Défauts détectés", "Defaults caught"), percent(at.recall, 0)], [tr("Bons clients refusés", "Good clients turned away"), percent(at.falsePositiveRate, 0)], [tr("Seuil", "Threshold"), num(k.threshold, 2)]],
        repaired: met,
        status: repaired(met, tr("le seuil suit les coûts, pas la valeur 0,5 par habitude.", "the threshold follows the costs, not the value 0.5 out of habit."),
          k.threshold > cheapestAt.threshold ? tr("le seuil est trop haut : trop de défauts passent entre les mailles.", "the threshold is too high: too many defaults slip through.") : tr("le seuil est trop bas : on refuse trop de bons clients.", "the threshold is too low: too many good clients are turned away.")),
      };
    },
  },
  {
    id: "leak", name: tr("Un AUC de 1,000", "An AUC of 1.000"), offers: ["leak"], broken: BASE,
    goal: tr(`Obtenez un AUC crédible, sous ${num(CREDIBLE, 2)}.`, `Get a credible AUC, under ${num(CREDIBLE, 2)}.`),
    story: () => tr(`Le modèle reçoit une colonne de plus : le retard de paiement observé après le défaut. Son AUC est de ${num(rankAuc(leaked), 3)}. Ce n’est pas du talent : au moment de décider, cette colonne n’existe pas encore.`,
      `The model gets one more column: the payment delay observed after the default. Its AUC is ${num(rankAuc(leaked), 3)}. That is not skill: at the moment of deciding, this column does not exist yet.`),
    judge: (k) => {
      const value = rankAuc(k.leak ? leaked : honest);
      const met = value < CREDIBLE;
      return {
        measure: ["AUC", num(value, 3)],
        figures: [[tr("Informations", "Information"), k.leak ? tr("avec le retard observé après coup", "with the delay observed afterwards") : tr("connues à l’octroi", "known at approval")]],
        repaired: met,
        status: repaired(met, tr("sans l’information du futur, l’AUC redevient celui d’un vrai modèle.", "without information from the future, the AUC is back to that of a real model."), tr("un AUC aussi proche de 1 est un signal d’alarme : cherchez la fuite.", "an AUC this close to 1 is a warning sign: look for the leak.")),
      };
    },
  },
  {
    id: "small", name: tr("Un petit échantillon de test", "A small test sample"), offers: ["testSize"], broken: BASE,
    goal: tr(`L’AUC doit peu changer d’un échantillon de test à l’autre : écart-type sous ${num(STEADY, 3)}.`,
      `The AUC should change little from one test sample to the next: standard deviation under ${num(STEADY, 3)}.`),
    story: () => {
      const s = spread(testSamples(BASE.testSize).map(rankAuc));
      return tr(`Sur ${BASE.testSize} clients, l’AUC du même modèle va de ${num(s.low, 2)} à ${num(s.high, 2)} selon l’échantillon. Annoncer un AUC à partir d’un seul tirage n’a pas de sens.`,
        `On ${BASE.testSize} clients, the AUC of the same model runs from ${num(s.low, 2)} to ${num(s.high, 2)} depending on the sample. Reporting an AUC from a single draw makes no sense.`);
    },
    judge: (k) => {
      const s = spread(testSamples(k.testSize).map(rankAuc));
      const met = s.sd <= STEADY;
      return {
        measure: [tr("Écart-type de l’AUC", "Standard deviation of the AUC"), num(s.sd, 3)],
        figures: [[tr("Clients par échantillon", "Clients per sample"), String(k.testSize)], [tr("Plus bas", "Lowest"), num(s.low, 2)], [tr("Plus haut", "Highest"), num(s.high, 2)]],
        repaired: met,
        status: repaired(met, tr("assez de clients de test pour que l’AUC se stabilise.", "enough test clients for the AUC to settle."), tr("l’AUC change encore trop d’un échantillon à l’autre : ajoutez des clients de test.", "the AUC still changes too much from one sample to the next: add test clients.")),
      };
    },
  },
];

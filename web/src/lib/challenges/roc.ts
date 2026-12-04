import { repaired, type Challenge } from "../challenge";
import { cheapest, clients, countsAt, POPULATION, rankAuc, rocCurve, scored, SEPARATION, totalCost, type RocPoint, type Scored } from "../demos/roc";
import { fr } from "../format";

// The broken evaluations of the ROC fiche, on the credit clients its fiche opens with.

export const COSTS = { missed: 5, refused: 1 };
export const LEAK = 6;
export const TEST_SIZES = { min: 50, max: 800, step: 50 };
const NEAR = 1.05; // a total cost within 5 % of the cheapest threshold
const CREDIBLE = 0.9; // an honest credit AUC does not reach this
const STEADY = 0.03; // the AUC moves by less than this from one test sample to the next
const SAMPLES = 20;
const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;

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
  return { mean, sd: Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length), low: Math.min(...values), high: Math.max(...values) };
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
    id: "default", name: "Le seuil par défaut", offers: ["threshold"], broken: BASE,
    goal: `Un défaut manqué coûte ${COSTS.missed} fois un bon client refusé : ramenez le coût total à moins de 5 % au-dessus du minimum.`,
    story: () => {
      const at = countsAt(honest, 0.5);
      const cost = totalCost(at, COSTS.missed, COSTS.refused);
      return `Au seuil 0,5, le modèle ne détecte que ${percent(at.recall, 0)} des défauts et sa précision est de ${percent(at.accuracy)}. Le coût total est de ${fr(cost, 0)}, alors qu’un seuil choisi d’après les coûts descendrait à ${fr(cheapestAt.cost, 0)}.`;
    },
    judge: (k) => {
      const at = countsAt(honest, k.threshold);
      const cost = totalCost(at, COSTS.missed, COSTS.refused);
      const met = cost <= cheapestAt.cost * NEAR;
      return {
        measure: ["Coût total", fr(cost, 0)],
        figures: [["Défauts détectés", percent(at.recall, 0)], ["Bons clients refusés", percent(at.falsePositiveRate, 0)], ["Seuil", fr(k.threshold, 2)]],
        repaired: met,
        status: repaired(met, "le seuil suit les coûts, pas la valeur 0,5 par habitude.",
          k.threshold > cheapestAt.threshold ? "le seuil est trop haut : trop de défauts passent entre les mailles." : "le seuil est trop bas : on refuse trop de bons clients."),
      };
    },
  },
  {
    id: "leak", name: "Un AUC de 1,000", offers: ["leak"], broken: BASE,
    goal: `Obtenez un AUC crédible, sous ${fr(CREDIBLE, 2)}.`,
    story: () => `Le modèle reçoit une colonne de plus : le retard de paiement observé après le défaut. Son AUC est de ${fr(rankAuc(leaked), 3)}. Ce n’est pas du talent : au moment de décider, cette colonne n’existe pas encore.`,
    judge: (k) => {
      const value = rankAuc(k.leak ? leaked : honest);
      const met = value < CREDIBLE;
      return {
        measure: ["AUC", fr(value, 3)],
        figures: [["Informations", k.leak ? "avec le retard observé après coup" : "connues à l’octroi"]],
        repaired: met,
        status: repaired(met, "sans l’information du futur, l’AUC redevient celui d’un vrai modèle.", "un AUC aussi proche de 1 est un signal d’alarme : cherchez la fuite."),
      };
    },
  },
  {
    id: "small", name: "Un petit échantillon de test", offers: ["testSize"], broken: BASE,
    goal: `L’AUC doit peu changer d’un échantillon de test à l’autre : écart-type sous ${fr(STEADY, 3)}.`,
    story: () => {
      const s = spread(testSamples(BASE.testSize).map(rankAuc));
      return `Sur ${BASE.testSize} clients, l’AUC du même modèle va de ${fr(s.low, 2)} à ${fr(s.high, 2)} selon l’échantillon. Annoncer un AUC à partir d’un seul tirage n’a pas de sens.`;
    },
    judge: (k) => {
      const s = spread(testSamples(k.testSize).map(rankAuc));
      const met = s.sd <= STEADY;
      return {
        measure: ["Écart-type de l’AUC", fr(s.sd, 3)],
        figures: [["Clients par échantillon", String(k.testSize)], ["Plus bas", fr(s.low, 2)], ["Plus haut", fr(s.high, 2)]],
        repaired: met,
        status: repaired(met, "assez de clients de test pour que l’AUC se stabilise.", "l’AUC change encore trop d’un échantillon à l’autre : ajoutez des clients de test."),
      };
    },
  },
];

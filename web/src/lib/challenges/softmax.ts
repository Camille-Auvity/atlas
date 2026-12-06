import { repaired, type Challenge } from "../challenge";
import {
  abstention, crossEntropy, errorRate, fitOneVsRest, probabilities, recall, threeClouds, trained, trainingPath,
  type Labelled, type Multi,
} from "../demos/softmax";
import { num, percentOf } from "../format";
import { tr } from "../i18n";

// The three classes of borrowers of the fiche, and the three ways it breaks a model of them.

export const CLASSES = tr(["remboursé", "en retard", "défaut"], ["repaid", "late", "default"]);
export const MAIN = { train: threeClouds(1, 150, 0.16), test: threeClouds(901, 1500, 0.16) };
export const STEPS = [0, 1, 2, 5, 10, 20, 50, 100, 300];

function once<T>(build: () => T): () => T {
  let value: T | undefined;
  return () => (value ??= build());
}

export const mainPath = once(() => trainingPath(MAIN.train, STEPS[STEPS.length - 1]));
export const oneVsRest = once(() => fitOneVsRest(MAIN.train));

// Eighteen clients, learnt without restraint.
const FEW = threeClouds(5, 18, 0.16);
const facade = once(() => trained(FEW, 5000, { rate: 1 }));
export const TEMPERATURES = [1, 1.5, 2, 3, 4, 5, 6, 8, 10, 15, 20, 30, 50];

// A rare class between the two others.
const IN_A_ROW = [[0.28, 0.35], [0.5, 0.5], [0.72, 0.65]];
const squeezed = (seed: number, n: number) => threeClouds(seed, n, 0.13, [0.55, 0.08, 0.37], IN_A_ROW);
const MIDDLE = { train: squeezed(4, 300), test: squeezed(904, 3000) };
export const WEIGHTS = { min: 1, max: 30 };

export const THRESHOLDS = [0.34, 0.4, 0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 0.99];

const LOSS = 0.55;
const FOUND = 0.6;
const ERROR = 0.22;
const WRONG = 0.07;
const ANSWERED = 0.65;
const SURE = 0.99;

const percent = (v: number, digits = 1) => percentOf(v, digits);

export type SoftmaxKnobs = { temperature: number; weight: number; threshold: number };
export type SoftmaxId = "facade" | "middle" | "abstain";
export type SoftmaxChallenge = Challenge<SoftmaxKnobs> & { id: SoftmaxId; offers: (keyof SoftmaxKnobs)[] };
const BASE: SoftmaxKnobs = { temperature: TEMPERATURES[0], weight: WEIGHTS.min, threshold: THRESHOLDS[0] };

export type SoftmaxRun = {
  model: Multi;
  /** The clients drawn: the ones learnt from. */
  rows: Labelled[];
  /** Measured on new clients. */
  loss: number; error: number;
  /** The share of new clients announced as all but certain. */
  sure: number;
  /** The share of the clients late with their payments who are found. */
  found: number;
  answered: number; wrong: number;
};

const runs = new Map<string, SoftmaxRun>();

function build(id: SoftmaxId, k: SoftmaxKnobs): SoftmaxRun {
  const [model, rows, fresh] = id === "facade" ? [facade(), FEW, MAIN.test]
    : id === "middle" ? [trained(MIDDLE.train, 500, { weights: [1, k.weight, 1] }), MIDDLE.train, MIDDLE.test]
      : [mainPath()[STEPS[STEPS.length - 1]], MAIN.train, MAIN.test];
  const temperature = id === "facade" ? k.temperature : 1;
  const kept = abstention(model, fresh, id === "abstain" ? k.threshold : 0);
  return {
    model, rows,
    loss: crossEntropy(model, fresh, temperature),
    error: errorRate(model, fresh),
    sure: fresh.filter((r) => Math.max(...probabilities(model, r.x, temperature)) > SURE).length / fresh.length,
    found: recall(model, fresh, 1),
    answered: kept.answered, wrong: kept.error,
  };
}

/** What a challenge draws and judges; each setting is computed once. */
export function softmaxRun(id: SoftmaxId, k: SoftmaxKnobs): SoftmaxRun {
  const key = `${id} ${id === "facade" ? k.temperature : id === "middle" ? k.weight : k.threshold}`;
  let run = runs.get(key);
  if (!run) runs.set(key, (run = build(id, k)));
  return run;
}

export const SOFTMAX_CHALLENGES: SoftmaxChallenge[] = [
  {
    id: "facade", name: tr("Des certitudes de façade", "Certainty for show"), offers: ["temperature"], broken: BASE,
    goal: tr(`Divisez les scores par une température qui ramène la perte sur de nouveaux clients à ${num(LOSS, 2)} au plus.`, `Divide the scores by a temperature that brings the loss on new clients down to ${num(LOSS, 2)} at most.`),
    story: () => {
      const run = softmaxRun("facade", BASE);
      return tr(
        `Appris sur ${FEW.length} clients sans aucune retenue, le modèle annonce ${percent(run.sure, 0)} des nouveaux à plus de ${percent(SURE, 0)}, et se trompe sur ${percent(run.error)} d’entre eux.`,
        `Trained on ${FEW.length} clients with no restraint, the model announces ${percent(run.sure, 0)} of the new ones at over ${percent(SURE, 0)}, and gets ${percent(run.error)} of them wrong.`,
      );
    },
    judge: (k) => {
      const run = softmaxRun("facade", k);
      const met = run.loss <= LOSS;
      return {
        measure: [tr("Perte sur de nouveaux clients", "Loss on new clients"), num(run.loss, 3)],
        figures: [
          [tr("Erreur sur de nouveaux clients", "Error on new clients"), percent(run.error)],
          [tr(`Annoncés à plus de ${percent(SURE, 0).replace(/\s%$/, "\u00a0%")}`, `Announced at over ${percent(SURE, 0)}`), percent(run.sure, 0)],
        ],
        repaired: met,
        status: repaired(met,
          tr("les probabilités disent de nouveau le doute, et aucun classement n’a changé.", "the probabilities express doubt again, and no ranking has changed."),
          k.temperature < 10
            ? tr("le modèle reste trop sûr de lui : une erreur annoncée à coup sûr coûte très cher.", "the model is still too sure of itself: an error announced with certainty costs a great deal.")
            : tr("température trop haute : tout redevient presque un tiers.", "temperature too high: everything drifts back to almost one third.")),
      };
    },
  },
  {
    id: "middle", name: tr("La classe coincée au milieu", "The class stuck in the middle"), offers: ["weight"], broken: BASE,
    goal: tr(`Retrouvez au moins ${percent(FOUND, 0)} des clients en retard, sans dépasser ${percent(ERROR, 0)} d’erreur en tout.`, `Find at least ${percent(FOUND, 0)} of the late clients, without going over ${percent(ERROR, 0)} error overall.`),
    story: () => {
      const run = softmaxRun("middle", BASE);
      return tr(
        `Le modèle ne se trompe que sur ${percent(run.error)} des clients, mais ne retrouve que ${percent(run.found, 0)} des retards : rare et coincée entre les deux autres, leur classe n’a presque pas de région.`,
        `The model is wrong on only ${percent(run.error)} of the clients, but finds only ${percent(run.found, 0)} of the late ones: rare and wedged between the other two, their class has almost no region.`,
      );
    },
    judge: (k) => {
      const run = softmaxRun("middle", k);
      const met = run.found >= FOUND && run.error <= ERROR;
      return {
        measure: [tr("Retards retrouvés", "Late clients found"), percent(run.found, 0)],
        figures: [[tr("Erreur sur l’ensemble", "Error overall"), percent(run.error)], [tr("Poids d’un client en retard", "Weight of a late client"), `× ${k.weight}`]],
        repaired: met,
        status: repaired(met,
          tr("en comptant davantage les retards, leur classe reprend une région du plan.", "by counting late clients more, their class takes back a region of the plane."),
          run.error > ERROR
            ? tr("trop d’erreurs ailleurs : les retards pèsent maintenant trop lourd.", "too many errors elsewhere: late clients now weigh too much.")
            : tr("trop de retards passent encore : leur région reste trop petite.", "too many late clients still slip through: their region is still too small.")),
      };
    },
  },
  {
    id: "abstain", name: tr("Répondre à tout prix", "Answering at any cost"), offers: ["threshold"], broken: BASE,
    goal: tr(
      `Ne répondez que lorsque le modèle est assez sûr : au plus ${percent(WRONG, 0)} d’erreur parmi les réponses, en répondant à au moins ${percent(ANSWERED, 0)} des clients.`,
      `Answer only when the model is sure enough: at most ${percent(WRONG, 0)} error among the answers, while answering at least ${percent(ANSWERED, 0)} of the clients.`,
    ),
    story: () => {
      const run = softmaxRun("abstain", BASE);
      return tr(
        `Le modèle tranche pour chaque client, même à un carrefour des trois classes : ${percent(run.wrong)} de ses réponses sont fausses.`,
        `The model decides for every client, even at a crossroads of the three classes: ${percent(run.wrong)} of its answers are wrong.`,
      );
    },
    judge: (k) => {
      const run = softmaxRun("abstain", k);
      const met = run.wrong <= WRONG && run.answered >= ANSWERED;
      return {
        measure: [tr("Erreur parmi les réponses données", "Error among the answers given"), percent(run.wrong)],
        figures: [[tr("Clients qui reçoivent une réponse", "Clients who get an answer"), percent(run.answered, 0)], [tr("Seuil de confiance", "Confidence threshold"), percent(k.threshold, 0)]],
        repaired: met,
        status: repaired(met,
          tr("les cas douteux partent chez un humain, et les réponses données sont bien plus fiables.", "the doubtful cases go to a human, and the answers given are far more reliable."),
          run.answered < ANSWERED
            ? tr("le modèle se tait trop souvent : abaissez le seuil.", "the model stays silent too often: lower the threshold.")
            : tr("il répond encore à des clients pris entre deux classes.", "it still answers clients caught between two classes.")),
      };
    },
  },
];

import { repaired, type Challenge } from "../challenge";
import {
  abstention, crossEntropy, errorRate, fitOneVsRest, probabilities, recall, threeClouds, trained, trainingPath,
  type Labelled, type Multi,
} from "../demos/softmax";
import { fr } from "../format";

// The three classes of borrowers of the fiche, and the three ways it breaks a model of them.

export const CLASSES = ["remboursé", "en retard", "défaut"];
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

const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;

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
    id: "facade", name: "Des certitudes de façade", offers: ["temperature"], broken: BASE,
    goal: `Divisez les scores par une température qui ramène la perte sur de nouveaux clients à ${fr(LOSS, 2)} au plus.`,
    story: () => {
      const run = softmaxRun("facade", BASE);
      return `Appris sur ${FEW.length} clients sans aucune retenue, le modèle annonce ${percent(run.sure, 0)} des nouveaux à plus de ${percent(SURE, 0)}, et se trompe sur ${percent(run.error)} d’entre eux.`;
    },
    judge: (k) => {
      const run = softmaxRun("facade", k);
      const met = run.loss <= LOSS;
      return {
        measure: ["Perte sur de nouveaux clients", fr(run.loss, 3)],
        figures: [["Erreur sur de nouveaux clients", percent(run.error)], [`Annoncés à plus de ${percent(SURE, 0).replace(/\s%$/, "\u00a0%")}`, percent(run.sure, 0)]],
        repaired: met,
        status: repaired(met, "les probabilités disent de nouveau le doute, et aucun classement n’a changé.",
          k.temperature < 10 ? "le modèle reste trop sûr de lui : une erreur annoncée à coup sûr coûte très cher." : "température trop haute : tout redevient presque un tiers."),
      };
    },
  },
  {
    id: "middle", name: "La classe coincée au milieu", offers: ["weight"], broken: BASE,
    goal: `Retrouvez au moins ${percent(FOUND, 0)} des clients en retard, sans dépasser ${percent(ERROR, 0)} d’erreur en tout.`,
    story: () => {
      const run = softmaxRun("middle", BASE);
      return `Le modèle ne se trompe que sur ${percent(run.error)} des clients, mais ne retrouve que ${percent(run.found, 0)} des retards : rare et coincée entre les deux autres, leur classe n’a presque pas de région.`;
    },
    judge: (k) => {
      const run = softmaxRun("middle", k);
      const met = run.found >= FOUND && run.error <= ERROR;
      return {
        measure: ["Retards retrouvés", percent(run.found, 0)],
        figures: [["Erreur sur l’ensemble", percent(run.error)], ["Poids d’un client en retard", `× ${k.weight}`]],
        repaired: met,
        status: repaired(met, "en comptant davantage les retards, leur classe reprend une région du plan.",
          run.error > ERROR ? "trop d’erreurs ailleurs : les retards pèsent maintenant trop lourd." : "trop de retards passent encore : leur région reste trop petite."),
      };
    },
  },
  {
    id: "abstain", name: "Répondre à tout prix", offers: ["threshold"], broken: BASE,
    goal: `Ne répondez que lorsque le modèle est assez sûr : au plus ${percent(WRONG, 0)} d’erreur parmi les réponses, en répondant à au moins ${percent(ANSWERED, 0)} des clients.`,
    story: () => {
      const run = softmaxRun("abstain", BASE);
      return `Le modèle tranche pour chaque client, même à un carrefour des trois classes : ${percent(run.wrong)} de ses réponses sont fausses.`;
    },
    judge: (k) => {
      const run = softmaxRun("abstain", k);
      const met = run.wrong <= WRONG && run.answered >= ANSWERED;
      return {
        measure: ["Erreur parmi les réponses données", percent(run.wrong)],
        figures: [["Clients qui reçoivent une réponse", percent(run.answered, 0)], ["Seuil de confiance", percent(k.threshold, 0)]],
        repaired: met,
        status: repaired(met, "les cas douteux partent chez un humain, et les réponses données sont bien plus fiables.",
          run.answered < ANSWERED ? "le modèle se tait trop souvent : abaissez le seuil." : "il répond encore à des clients pris entre deux classes."),
      };
    },
  },
];

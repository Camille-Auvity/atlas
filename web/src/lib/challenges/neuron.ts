import { repaired, type Challenge } from "../challenge";
import { chain, gradient, hinge, mistakes, offOrigin, samples, total, train, activate, type Activation, type Chain, type Loss, type Neuron, type Sample } from "../demos/neuron";
import { corridor, mingled } from "../demos/perceptron";
import { fixed, num, percentOf } from "../format";
import { tr } from "../i18n";

// The data of the three parts of the fiche, and the three ways it breaks a neuron.

/** The settings the three parts open with. */
export const OPENING = { w: 2, b: -1, g: "sigmoid" as Activation, z: -4, pair: "sigmoid-log" as PairId, rate: 1, epoch: 5 };

function memo<T>(build: (key: string) => T): (key: string) => T {
  const known = new Map<string, T>();
  return (key) => {
    let value = known.get(key);
    if (value === undefined) known.set(key, (value = build(key)));
    return value;
  };
}

/** The input the first part follows. */
export const PROBE = 1;

export type ComputeRun = {
  z: number;
  a: number;
  /** The input at which the sum is nothing: the bend of a ReLU, the middle of a sigmoid. */
  zero: number | null;
};

export function computeRun(w: number, b: number, g: Activation): ComputeRun {
  const z = total({ w: [w], b }, [PROBE]);
  return { z, a: activate(g, z), zero: w === 0 ? null : -b / w };
}

export type PairId = "sigmoid-log" | "sigmoid-squared" | "relu-squared";
export const PAIRS: Record<PairId, { g: Activation; loss: Loss; name: string }> = {
  "sigmoid-log": { g: "sigmoid", loss: "log", name: tr("Sigmoïde, log-loss", "Sigmoid, log loss") },
  "sigmoid-squared": { g: "sigmoid", loss: "squared", name: tr("Sigmoïde, perte au carré", "Sigmoid, squared loss") },
  "relu-squared": { g: "relu", loss: "squared", name: tr("ReLU, perte au carré", "ReLU, squared loss") },
};
/** The target of the one observation of the second part; its input is one. */
export const TARGET = 1;

export const slopeRun = (z: number, pair: PairId): Chain => chain(PAIRS[pair].loss, PAIRS[pair].g, z, TARGET);

export const LEARN = samples(mingled());
export const LEARN_EPOCHS = 100;
export const RATES = [0.1, 0.3, 1, 3, 10, 20, 30];
const ZERO: Neuron = { w: [0, 0], b: 0 };

/** The lowest mean log-loss on these observations: that of their logistic regression. */
let lowest: number | undefined;
const floorOf = () => (lowest ??= train(LEARN, { start: ZERO, g: "sigmoid", loss: "log", rate: 2, epochs: 6000 }).losses[6000]);

export type LearnRun = {
  data: Sample[];
  states: Neuron[];
  losses: number[];
  errors: number[];
  floor: number;
};

const learnt = memo((rate): LearnRun => {
  const { states, losses } = train(LEARN, { start: ZERO, g: "sigmoid", loss: "log", rate: Number(rate), epochs: LEARN_EPOCHS });
  return { data: LEARN, states, losses, errors: states.map((n) => mistakes(n, LEARN).length), floor: floorOf() };
});
export const learnRun = (rate: number): LearnRun => learnt(String(rate));

export type SureFix = "squared" | "longer" | "log";
export type OriginFix = "none" | "longer" | "stride" | "bias";
export type NeuronKnobs = { sure: SureFix; start: number; origin: OriginFix };
export type NeuronId = "sure" | "off" | "origin";
export type NeuronChallenge = Challenge<NeuronKnobs> & { id: NeuronId; offers: (keyof NeuronKnobs)[] };

const SURE = samples(corridor(0.3, 2, 40));
/** Twenty times the true line, the wrong way round. */
const BACKWARDS: Neuron = { w: [12, -16], b: 2 };
const SURE_RUNS: Record<SureFix, { loss: Loss; epochs: number }> = {
  squared: { loss: "squared", epochs: 200 }, longer: { loss: "squared", epochs: 2000 }, log: { loss: "log", epochs: 200 },
};

export const HINGE = hinge();
const OFF_EPOCHS = 300;

const ORIGIN = offOrigin();
const FRESH_ORIGIN = offOrigin(99, 2000);
const ORIGIN_RUNS: Record<OriginFix, { rate: number; epochs: number; bias: boolean }> = {
  none: { rate: 1, epochs: 200, bias: false },
  longer: { rate: 1, epochs: 2000, bias: false },
  stride: { rate: 10, epochs: 200, bias: false },
  bias: { rate: 1, epochs: 200, bias: true },
};

export type Trial = {
  data: Sample[];
  neuron: Neuron;
  /** The observations on the wrong side, for the two problems with classes. */
  wrong: number[];
  epochs: number;
  /** The mean loss before the first step and after the last. */
  first: number;
  last: number;
  /** How steep the loss is at the start, along all the weights and the bias. */
  push: number;
  /** For the dead neuron: the observations that light it at the start. */
  lit: number;
  /** For the line off the origin: the share of new observations missed. */
  fresh: number;
};

const trials = memo((key): Trial => {
  const [id, value] = key.split(" ") as [NeuronId, string];
  const run = (data: Sample[], start: Neuron, g: Activation, loss: Loss, rate: number, epochs: number, bias = true) => {
    const { states, losses } = train(data, { start, g, loss, rate, epochs, bias });
    const neuron = states[epochs];
    const slope = gradient(start, data, g, loss);
    return { data, neuron, wrong: mistakes(neuron, data), epochs, first: losses[0], last: losses[epochs], push: Math.sqrt(slope.w.reduce((t, v) => t + v * v, slope.b * slope.b)), lit: 0, fresh: 0 };
  };
  if (id === "sure") {
    const { loss, epochs } = SURE_RUNS[value as SureFix];
    return run(SURE, BACKWARDS, "sigmoid", loss, 1, epochs);
  }
  if (id === "off") {
    const start: Neuron = { w: [1], b: Number(value) };
    return { ...run(HINGE, start, "relu", "squared", 0.5, OFF_EPOCHS), wrong: [], lit: HINGE.filter((d) => total(start, d.x) > 0).length };
  }
  const { rate, epochs, bias } = ORIGIN_RUNS[value as OriginFix];
  const trial = run(ORIGIN, ZERO, "sigmoid", "log", rate, epochs, bias);
  return { ...trial, fresh: mistakes(trial.neuron, FRESH_ORIGIN).length / FRESH_ORIGIN.length };
});
export const trialRun = (id: NeuronId, k: NeuronKnobs): Trial =>
  trials(`${id} ${id === "sure" ? k.sure : id === "off" ? k.start : k.origin}`);

const percent = (v: number) => percentOf(v, 1);
const FEW = 2;
const CLOSE = 0.01;
const SMALL = 0.03;
const BROKEN: NeuronKnobs = { sure: "squared", start: -2, origin: "none" };
/** The mean squared error: twice the mean loss, which carries a half. */
const squared = (trial: Trial) => 2 * trial.last;

export const NEURON_CHALLENGES: NeuronChallenge[] = [
  {
    id: "sure", name: tr("Sûr de lui, à l’envers", "Confident and backwards"), offers: ["sure"], broken: BROKEN,
    goal: tr(`Faites apprendre ce neurone jusqu’à ce qu’il se trompe sur ${FEW} observations au plus.`,
      `Train this neuron until it gets at most ${FEW} observations wrong.`),
    story: () => {
      const { wrong, data, epochs } = trialRun("sure", BROKEN);
      return tr(`Le neurone part très sûr de lui et exactement à l’envers. Après ${epochs} passages avec la perte au carré, il se trompe encore sur ${wrong.length} observations sur ${data.length}.`,
        `The neuron starts out very confident and exactly backwards. After ${epochs} epochs with the squared loss, it still gets ${wrong.length} of ${data.length} observations wrong.`);
    },
    judge: (k) => {
      const { wrong, data, epochs, push } = trialRun("sure", k);
      const met = wrong.length <= FEW;
      return {
        measure: [tr("Observations mal classées", "Misclassified observations"), tr(`${wrong.length} sur ${data.length}`, `${wrong.length} of ${data.length}`)],
        figures: [[tr("Passages", "Epochs"), String(epochs)], [tr("Pente de la perte au départ", "Slope of the loss at the start"), fixed(push, 4)]],
        repaired: met,
        status: repaired(met, tr("avec la log-loss, la pente reste forte tant que le neurone se trompe.", "with the log loss, the slope stays steep as long as the neuron is wrong."),
          tr("là où le neurone se trompe le plus, la sigmoïde est plate et la perte au carré ne pousse presque pas.", "where the neuron is most wrong, the sigmoid is flat and the squared loss hardly pushes at all.")),
      };
    },
  },
  {
    id: "off", name: tr("Le neurone éteint", "The dead neuron"), offers: ["start"], broken: BROKEN,
    goal: tr(`Choisissez un biais de départ qui permette au neurone d’apprendre, jusqu’à une erreur quadratique moyenne de ${num(CLOSE, 2)} au plus.`,
      `Choose a starting bias that lets the neuron learn, down to a mean squared error of ${num(CLOSE, 2)} at most.`),
    story: () => {
      const trial = trialRun("off", BROKEN);
      return tr(`Avec un biais de départ de ${num(BROKEN.start, 2)}, la somme est négative pour les ${trial.data.length} observations : la ReLU répond 0 partout, et après ${trial.epochs} passages rien n’a bougé.`,
        `With a starting bias of ${num(BROKEN.start, 2)}, the sum is negative for all ${trial.data.length} observations: the ReLU answers 0 everywhere, and after ${trial.epochs} epochs nothing has moved.`);
    },
    judge: (k) => {
      const trial = trialRun("off", k);
      const met = squared(trial) <= CLOSE;
      return {
        measure: [tr("Erreur quadratique moyenne", "Mean squared error"), num(squared(trial), 4)],
        figures: [[tr("Observations qui l’allument au départ", "Observations that light it at the start"), tr(`${trial.lit} sur ${trial.data.length}`, `${trial.lit} of ${trial.data.length}`)], [tr("Biais à l’arrivée", "Bias at the end"), num(trial.neuron.b, 2)]],
        repaired: met,
        status: repaired(met, tr("quelques observations allument le neurone, et leur erreur suffit à le mettre en route.", "a few observations light the neuron, and their error is enough to get it going."),
          tr("éteint sur toutes les observations, le neurone ne reçoit aucune correction.", "off on every observation, the neuron gets no correction at all.")),
      };
    },
  },
  {
    id: "origin", name: tr("Coincé à l’origine", "Stuck at the origin"), offers: ["origin"], broken: BROKEN,
    goal: tr(`Obtenez un neurone qui manque au plus ${percent(SMALL)} des nouvelles observations.`,
      `Get a neuron that misses at most ${percent(SMALL)} of new observations.`),
    story: () => {
      const { wrong, data, fresh } = trialRun("origin", BROKEN);
      return tr(`Ce neurone n’a pas de biais. Il se trompe sur ${wrong.length} observations sur ${data.length}, et manque ${percent(fresh)} des nouvelles.`,
        `This neuron has no bias. It gets ${wrong.length} of ${data.length} observations wrong, and misses ${percent(fresh)} of new ones.`);
    },
    judge: (k) => {
      const { wrong, data, fresh, neuron, epochs } = trialRun("origin", k);
      const met = fresh <= SMALL;
      return {
        measure: [tr("Nouvelles observations manquées", "New observations missed"), percent(fresh)],
        figures: [[tr("Erreurs à l’apprentissage", "Training errors"), tr(`${wrong.length} sur ${data.length}`, `${wrong.length} of ${data.length}`)], [tr("Biais", "Bias"), num(neuron.b, 2)], [tr("Passages", "Epochs"), String(epochs)]],
        repaired: met,
        status: repaired(met, tr("le biais décale la droite jusqu’à la frontière.", "the bias shifts the line over to the boundary."),
          tr("sans biais, la droite passe forcément par l’origine.", "without a bias, the line has to pass through the origin.")),
      };
    },
  },
];

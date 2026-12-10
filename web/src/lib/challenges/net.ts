import { repaired, type Challenge } from "../challenge";
import { sampleRows, type Row } from "../demos/cart";
import {
  distinctNeurons, parameterCount, predict, train, waveSample,
  type Activation, type Net, type Sample, type Training,
} from "../demos/net";
import { num, percentOf } from "../format";
import { tr } from "../i18n";
import { createRng, gaussian } from "../rng";
import { dmath } from "../dmath";

// The neural network fiche: what the page computes, and the broken networks of its second moment.

export type Problem = "wave" | "disk";
export type Settings = {
  hidden: number; layers: number; eta: number; decay: number; seed: number; activation: Activation; equal: boolean; raw: boolean;
  epochs: number; batch: number;
};

const FRAMES = 60;
export const SEEDS = Array.from({ length: 10 }, (_, i) => i + 1);
const BASE = { decay: 0, activation: "relu" as Activation, equal: false, raw: false, batch: 16 };
export const START: Record<Problem, Settings> = {
  wave: { ...BASE, hidden: 4, layers: 1, eta: 0.02, seed: 1, epochs: 500 },
  disk: { ...BASE, hidden: 8, layers: 2, eta: 0.03, seed: 1, epochs: 150 },
};
export const WAVE = { n: 60, noise: 0.15, seed: 3 };
/** Few, noisy observations and a large network: the recipe for learning the noise. */
export const SMALL = { n: 15, noise: 0.4, seed: 7 };
export const LONG: Settings = { ...BASE, hidden: 16, layers: 2, eta: 0.03, seed: 2, epochs: 1500, batch: 8 };

export const percent = (v: number, digits = 1) => percentOf(v, digits);
export const hiddenOf = (s: Settings) => Array<number>(s.layers).fill(s.hidden);

/** What the inputs look like once they enter the network. */
export const encodeWave = (rows: Sample[], raw: boolean): Sample[] => (raw ? rows.map((r) => ({ x: [r.x[0] * 100], y: r.y })) : rows);
export const encodePoint = (x: number[], raw: boolean): number[] => x.map((v) => (raw ? v * 100 : (v - 0.5) * Math.sqrt(12)));
export const encodeDisk = (rows: Row[], raw: boolean): Sample[] => rows.map((r) => ({ x: encodePoint(r.x, raw), y: r.y }));

export const waveData = (set: typeof WAVE) => ({ ...set, rows: waveSample(set.seed, set.n, set.noise) });
export const waveHeld = (set: typeof WAVE) => waveSample(900 + set.seed, 150, set.noise);
export const VALID = sampleRows("disk", 502, 150);
export const TEST = sampleRows("disk", 902, 600);
export const CLIENTS = 150;
export const CLIENTS_SEED = 2;

const frames = (epochs: number) => Array.from({ length: FRAMES }, (_, i) => Math.max(1, Math.round(epochs * dmath.pow((i + 1) / FRAMES, 2))));
const options = (s: Settings) => ({ ...s, hidden: hiddenOf(s), keep: frames(s.epochs) });
export const fitWave = (rows: Sample[], held: Sample[], s: Settings): Training =>
  train(encodeWave(rows, s.raw), encodeWave(held, s.raw), "regression", options(s));
export const fitDisk = (rows: Row[], s: Settings): Training => train(encodeDisk(rows, s.raw), encodeDisk(VALID, s.raw), "classification", options(s));

export const probability = (net: Net, x: number[], s: Settings) => predict(net, encodePoint(x, s.raw), "classification", s.activation);
export const mistakes = (rows: Row[], p: (x: number[]) => number) => rows.filter((r) => (p(r.x) > 0.5) !== (r.y === 1)).length / rows.length;
export const lowest = (values: number[]) => values.reduce((best, v, i) => (v < values[best] ? i : best), 0);

export function tenNetworks(rows: Row[], s: Settings) {
  const nets = SEEDS.map((seed) => fitDisk(rows, { ...s, seed }).net);
  const mean = (x: number[]) => nets.reduce((t, net) => t + probability(net, x, s), 0) / nets.length;
  return {
    nets,
    mean,
    valid: nets.map((net) => mistakes(VALID, (x) => probability(net, x, s))),
    test: nets.map((net) => mistakes(TEST, (x) => probability(net, x, s))),
    together: mistakes(TEST, mean),
  };
}

// ---- The broken networks ----

export type NetKnobs = {
  hidden: number; layers: number; eta: number; decay: number; epochs: number;
  activation: Activation; equal: boolean; raw: boolean;
  /** Which of the ten networks to keep. */
  pick: "best" | "mean";
  /** The data run over [−range, range]. */
  range: number;
};
export type NetId = "flat" | "equal" | "raw" | "long" | "outside" | "best";
export type NetChallenge = Challenge<NetKnobs> & { id: NetId; offers: (keyof NetKnobs)[] };

const START_KNOBS: NetKnobs = {
  hidden: START.wave.hidden, layers: START.wave.layers, eta: START.wave.eta, decay: 0, epochs: START.wave.epochs,
  activation: "relu", equal: false, raw: false, pick: "best", range: 3,
};
const LONG_KNOBS: NetKnobs = { ...START_KNOBS, hidden: LONG.hidden, layers: LONG.layers, eta: LONG.eta, epochs: LONG.epochs };
const OUTSIDE_KNOBS: NetKnobs = { ...START_KNOBS, hidden: 10 };
const DISK_KNOBS: NetKnobs = { ...START_KNOBS, hidden: START.disk.hidden, layers: START.disk.layers, eta: START.disk.eta, epochs: START.disk.epochs };

export const FIT = 0.05; // validation loss that counts as a good fit of the sine
const LATE = 0.085; // the same, for the 15 noisy points: even the best epoch stays near 0.067
const OUT = 0.5; // distance to sin x allowed at x = ±6

const settingsOf = (k: NetKnobs, base: Settings): Settings => ({
  ...base, hidden: k.hidden, layers: k.layers, eta: k.eta, decay: k.decay, epochs: k.epochs, activation: k.activation, equal: k.equal, raw: k.raw,
});

/** The sine, observed over [−range, range]. */
const sine = (range: number) => {
  const sample = (seed: number, n: number) => {
    const rng = createRng(seed);
    return Array.from({ length: n }, (_, i) => {
      const x = -range + (2 * range * (i + rng())) / n;
      return { x: [x], y: dmath.sin(x) + WAVE.noise * gaussian(rng) };
    });
  };
  return { rows: sample(WAVE.seed, 20 * range), held: sample(900 + WAVE.seed, 50 * range) };
};

const cache = new Map<string, unknown>();
const remembered = <T>(key: string, make: () => T): T => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) as T;
};

/** The sine fiche's training: data, held-out data and the trained run. */
export function waveRun(id: NetId, k: NetKnobs) {
  return remembered(`wave:${id}:${JSON.stringify(k)}`, () => {
    const s = settingsOf(k, id === "long" ? LONG : START.wave);
    const set = id === "long" ? SMALL : WAVE;
    const { rows, held } = id === "outside" ? sine(k.range) : { rows: waveData(set).rows, held: waveHeld(set) };
    return { rows, held, settings: s, run: fitWave(rows, held, s) };
  });
}

/** The ten networks of the last challenge, on the clients the fiche opens with. */
export function seedsRun(k: NetKnobs) {
  return remembered(`seeds:${JSON.stringify(k)}`, () => {
    const s = settingsOf(k, START.disk);
    const rows = sampleRows("disk", CLIENTS_SEED, CLIENTS);
    return { rows, settings: s, ten: tenNetworks(rows, s) };
  });
}

const finalLoss = (id: NetId, k: NetKnobs) => {
  const { run, settings } = waveRun(id, k);
  return run.valid[settings.epochs];
};
const loss = (v: number) => (Number.isFinite(v) ? num(v) : tr("explose", "blows up"));
const reach = (k: NetKnobs) => {
  const net = waveRun("outside", k).run.net;
  return [-6, 6].map((x) => ({ x, predicted: predict(net, [x], "regression"), truth: dmath.sin(x) }));
};

export const NET_CHALLENGES: NetChallenge[] = [
  {
    id: "flat", name: tr("Oublier l’activation", "Forgetting the activation"), offers: ["activation"], broken: { ...START_KNOBS, activation: "none" },
    goal: tr(`Ramenez la perte de validation sous ${num(FIT, 2)}.`, `Bring the validation loss below ${num(FIT, 2)}.`),
    story: () => {
      const linear = waveRun("flat", { ...START_KNOBS, activation: "none" });
      return tr(`Sans activation, les couches s’emboîtent en un seul modèle linéaire : une droite. Perte de validation : ${loss(linear.run.valid[linear.settings.epochs])}, contre ${loss(finalLoss("flat", START_KNOBS))} avec ReLU.`,
        `Without an activation, the layers collapse into a single linear model: a straight line. Validation loss: ${loss(linear.run.valid[linear.settings.epochs])}, against ${loss(finalLoss("flat", START_KNOBS))} with ReLU.`);
    },
    judge: (k) => {
      const v = finalLoss("flat", k);
      const met = v < FIT;
      return {
        measure: [tr("Perte de validation", "Validation loss"), loss(v)],
        figures: [[tr("Activation", "Activation"), k.activation === "relu" ? "ReLU" : tr("aucune", "none")], [tr("Paramètres", "Parameters"), String(parameterCount(waveRun("flat", k).run.net))]],
        repaired: met,
        status: repaired(met, tr("le réseau plie de nouveau : il suit la courbe au lieu d’une droite.", "the network bends again: it follows the curve instead of a straight line."), tr(`la perte de validation vaut encore ${loss(v)}.`, `the validation loss is still ${loss(v)}.`)),
      };
    },
  },
  {
    id: "equal", name: tr("Partir de poids égaux", "Starting from equal weights"), offers: ["equal"], broken: { ...START_KNOBS, equal: true },
    goal: tr("Obtenez quatre neurones différents dans la première couche.", "Get four different neurons in the first layer."),
    story: () => {
      const same = waveRun("equal", { ...START_KNOBS, equal: true });
      const left = distinctNeurons(same.run.net);
      return tr(`Partis du même poids, les ${START_KNOBS.hidden} neurones de la première couche reçoivent la même correction : il reste ${left} neurone différent. Perte de validation : ${loss(finalLoss("equal", { ...START_KNOBS, equal: true }))}, contre ${loss(finalLoss("equal", START_KNOBS))} avec un départ au hasard.`,
        `Starting from the same weight, the ${START_KNOBS.hidden} neurons of the first layer get the same correction: ${left} different neuron${left === 1 ? " is" : "s are"} left. Validation loss: ${loss(finalLoss("equal", { ...START_KNOBS, equal: true }))}, against ${loss(finalLoss("equal", START_KNOBS))} with a random start.`);
    },
    judge: (k) => {
      const { run } = waveRun("equal", k);
      const distinct = distinctNeurons(run.net);
      const met = distinct === k.hidden;
      return {
        measure: [tr("Neurones différents, couche 1", "Different neurons, layer 1"), `${distinct} / ${k.hidden}`],
        figures: [[tr("Perte de validation", "Validation loss"), loss(finalLoss("equal", k))], [tr("Poids de départ", "Starting weights"), k.equal ? tr("tous égaux", "all equal") : tr("au hasard", "random")]],
        repaired: met,
        status: repaired(met, tr("chaque neurone est parti d’ailleurs, donc chacun apporte son pli.", "each neuron started from somewhere else, so each adds its own bend."),
          tr(`${distinct} neurone${distinct > 1 ? "s" : ""} seulement se distingue${distinct > 1 ? "nt" : ""} : le réseau se comporte comme s’il n’en avait qu’un.`,
            `only ${distinct} neuron${distinct > 1 ? "s stand" : " stands"} apart: the network behaves as if it had just one.`)),
      };
    },
  },
  {
    id: "raw", name: tr("Oublier de standardiser", "Forgetting to standardize"), offers: ["raw", "eta"], broken: { ...START_KNOBS, raw: true },
    goal: tr(`Ramenez la perte de validation sous ${num(FIT, 2)}.`, `Bring the validation loss below ${num(FIT, 2)}.`),
    story: () =>
      tr(`Entrées multipliées par 100, comme des montants laissés en euros. Perte de validation : ${loss(finalLoss("raw", { ...START_KNOBS, raw: true }))}, contre ${loss(finalLoss("raw", START_KNOBS))} avec des entrées à leur échelle.`,
        `Inputs multiplied by 100, like amounts left in euros. Validation loss: ${loss(finalLoss("raw", { ...START_KNOBS, raw: true }))}, against ${loss(finalLoss("raw", START_KNOBS))} with inputs on their own scale.`),
    judge: (k) => {
      const v = finalLoss("raw", k);
      const met = v < FIT;
      return {
        measure: [tr("Perte de validation", "Validation loss"), loss(v)],
        figures: [[tr("Entrées", "Inputs"), k.raw ? "× 100" : tr("à leur échelle", "on their own scale")], [tr("Pas η", "Learning rate η"), num(k.eta)]],
        repaired: met,
        status: repaired(met, tr("les entrées sont à une échelle que le réseau sait digérer.", "the inputs are on a scale the network can digest."),
          tr(`la perte de validation vaut encore ${loss(v)} : l’échelle des entrées écrase l’entraînement.`, `the validation loss is still ${loss(v)}: the scale of the inputs crushes the training.`)),
      };
    },
  },
  {
    id: "long", name: tr("Entraîner trop longtemps", "Training for too long"), offers: ["epochs", "decay"], broken: LONG_KNOBS,
    goal: tr(`Ramenez la perte de validation finale sous ${num(LATE, 2)}.`, `Bring the final validation loss below ${num(LATE, 2)}.`),
    story: () => {
      const { run, settings } = waveRun("long", LONG_KNOBS);
      const low = lowest(run.valid);
      return tr(`${SMALL.n} points bruités et un réseau de ${parameterCount(run.net)} paramètres. La validation est au plus bas à l’époque ${low} (${loss(run.valid[low])}), puis remonte à ${loss(run.valid[settings.epochs])} pendant que l’entraînement tombe à ${loss(run.train[settings.epochs])}.`,
        `${SMALL.n} noisy points and a network of ${parameterCount(run.net)} parameters. Validation is at its lowest at epoch ${low} (${loss(run.valid[low])}), then climbs back to ${loss(run.valid[settings.epochs])} while the training loss falls to ${loss(run.train[settings.epochs])}.`);
    },
    judge: (k) => {
      const { run, settings } = waveRun("long", k);
      const v = run.valid[settings.epochs];
      const met = v < LATE;
      return {
        measure: [tr("Perte de validation, à la fin", "Validation loss, at the end"), loss(v)],
        figures: [[tr("Perte d’entraînement, à la fin", "Training loss, at the end"), loss(run.train[settings.epochs])], [tr("Meilleure époque", "Best epoch"), String(lowest(run.valid))]],
        repaired: met,
        status: repaired(met, tr("la validation ne remonte plus, le bruit n’est pas appris.", "the validation loss no longer climbs back, the noise is not learned."),
          tr(`la validation finit à ${loss(v)} alors que l’entraînement est à ${loss(run.train[settings.epochs])} : le réseau apprend le bruit.`, `validation ends at ${loss(v)} while training is at ${loss(run.train[settings.epochs])}: the network learns the noise.`)),
      };
    },
  },
  {
    id: "outside", name: tr("Sortir des données", "Going outside the data"), offers: ["range"], broken: OUTSIDE_KNOBS,
    goal: tr(`Prédisez sin x à moins de ${num(OUT, 1)} en x = −6 et en x = 6.`, `Predict sin x to within ${num(OUT, 1)} at x = −6 and at x = 6.`),
    story: () => {
      const [left, right] = reach(OUTSIDE_KNOBS);
      const at = (p: (typeof left)) => tr(`${num(p.predicted, 2)} en x = ${num(p.x, 0)} (sin : ${num(p.truth, 2)})`, `${num(p.predicted, 2)} at x = ${num(p.x, 0)} (sin: ${num(p.truth, 2)})`);
      return tr(`Hors des données, un réseau ReLU continue en ligne droite : il prédit ${at(left)} et ${at(right)}. Il n’a rien appris de la période du sinus.`,
        `Outside the data, a ReLU network carries on in a straight line: it predicts ${at(left)} and ${at(right)}. It has learned nothing of the sine’s period.`);
    },
    judge: (k) => {
      const worst = Math.max(...reach(k).map((p) => Math.abs(p.predicted - p.truth)));
      const met = worst < OUT;
      return {
        measure: [tr("Plus grand écart à sin x, en x = ±6", "Largest gap to sin x, at x = ±6"), loss(worst)],
        figures: [[tr("Les données vont de", "The data run from"), tr(`−${k.range} à ${k.range}`, `−${k.range} to ${k.range}`)], [tr("Observations", "Observations"), String(waveRun("outside", k).rows.length)]],
        repaired: met,
        status: repaired(met, tr("les données couvrent la zone où l’on prédit.", "the data cover the zone where you predict."),
          tr(`l’écart atteint ${loss(worst)} : un réseau ne devine pas ce qu’il n’a jamais vu.`, `the gap reaches ${loss(worst)}: a network does not guess what it has never seen.`)),
      };
    },
  },
  {
    id: "best", name: tr("Garder la meilleure graine", "Keeping the best seed"), offers: ["pick"], broken: { ...DISK_KNOBS, pick: "best" },
    goal: tr("Atteignez, sur du neuf, l’erreur de la moyenne des dix réseaux.", "On new data, match the error of the mean of the ten networks."),
    story: () => {
      const { ten } = seedsRun(DISK_KNOBS);
      const pick = lowest(ten.valid);
      const typical = ten.test.reduce((t, v) => t + v, 0) / ten.test.length;
      return tr(`La graine ${pick + 1} gagne sur la validation (${percent(ten.valid[pick])}). Sur du neuf elle fait ${percent(ten.test[pick])}, un réseau en moyenne ${percent(typical)}, et la moyenne des dix réseaux ${percent(ten.together)}. La graine n’est pas un réglage.`,
        `Seed ${pick + 1} wins on validation (${percent(ten.valid[pick])}). On new data it scores ${percent(ten.test[pick])}, a network averages ${percent(typical)}, and the mean of the ten networks ${percent(ten.together)}. The seed is not a setting.`);
    },
    judge: (k) => {
      const { ten } = seedsRun(k);
      const pick = lowest(ten.valid);
      const fresh = k.pick === "best" ? ten.test[pick] : ten.together;
      const met = fresh <= ten.together + 1e-9;
      return {
        measure: [tr("Erreur sur du neuf", "Error on new data"), percent(fresh)],
        figures: [[tr("Réseau gardé", "Network kept"), k.pick === "best" ? tr(`graine ${pick + 1}`, `seed ${pick + 1}`) : tr("moyenne des dix", "mean of the ten")], [tr("Moyenne des dix", "Mean of the ten"), percent(ten.together)]],
        repaired: met,
        status: repaired(met, tr("moyenner les réseaux fait au moins aussi bien que le gagnant de la validation.", "averaging the networks does at least as well as the validation winner."),
          tr(`la graine ${pick + 1}, choisie sur la validation, se trompe sur ${percent(fresh)} des cas neufs, contre ${percent(ten.together)} pour la moyenne.`, `seed ${pick + 1}, picked on validation, is wrong on ${percent(fresh)} of the new cases, against ${percent(ten.together)} for the mean.`)),
      };
    },
  },
];

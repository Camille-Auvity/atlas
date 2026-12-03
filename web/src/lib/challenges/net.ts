import { repaired, type Challenge } from "../challenge";
import { sampleRows, type Row } from "../demos/cart";
import {
  distinctNeurons, parameterCount, predict, train, waveSample,
  type Activation, type Net, type Sample, type Training,
} from "../demos/net";
import { fr } from "../format";
import { createRng, gaussian } from "../rng";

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

export const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;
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

const frames = (epochs: number) => Array.from({ length: FRAMES }, (_, i) => Math.max(1, Math.round(epochs * ((i + 1) / FRAMES) ** 2)));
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

const FIT = 0.05; // validation loss that counts as a good fit of the sine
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
      return { x: [x], y: Math.sin(x) + WAVE.noise * gaussian(rng) };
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
const loss = (v: number) => (Number.isFinite(v) ? fr(v) : "explose");
const reach = (k: NetKnobs) => {
  const net = waveRun("outside", k).run.net;
  return [-6, 6].map((x) => ({ x, predicted: predict(net, [x], "regression"), truth: Math.sin(x) }));
};

export const NET_CHALLENGES: NetChallenge[] = [
  {
    id: "flat", name: "Oublier l’activation", offers: ["activation"], broken: { ...START_KNOBS, activation: "none" },
    goal: `Ramenez la perte de validation sous ${fr(FIT, 2)}.`,
    story: () => {
      const linear = waveRun("flat", { ...START_KNOBS, activation: "none" });
      return `Sans activation, les couches s’emboîtent en un seul modèle linéaire : une droite. Perte de validation : ${loss(linear.run.valid[linear.settings.epochs])}, contre ${loss(finalLoss("flat", START_KNOBS))} avec ReLU.`;
    },
    judge: (k) => {
      const v = finalLoss("flat", k);
      const met = v < FIT;
      return {
        measure: ["Perte de validation", loss(v)],
        figures: [["Activation", k.activation === "relu" ? "ReLU" : "aucune"], ["Paramètres", String(parameterCount(waveRun("flat", k).run.net))]],
        repaired: met,
        status: repaired(met, "le réseau plie de nouveau : il suit la courbe au lieu d’une droite.", `la perte de validation vaut encore ${loss(v)}.`),
      };
    },
  },
  {
    id: "equal", name: "Partir de poids égaux", offers: ["equal"], broken: { ...START_KNOBS, equal: true },
    goal: "Obtenez quatre neurones différents dans la première couche.",
    story: () => {
      const same = waveRun("equal", { ...START_KNOBS, equal: true });
      return `Partis du même poids, les ${START_KNOBS.hidden} neurones de la première couche reçoivent la même correction : il reste ${distinctNeurons(same.run.net)} neurone différent. Perte de validation : ${loss(finalLoss("equal", { ...START_KNOBS, equal: true }))}, contre ${loss(finalLoss("equal", START_KNOBS))} avec un départ au hasard.`;
    },
    judge: (k) => {
      const { run } = waveRun("equal", k);
      const distinct = distinctNeurons(run.net);
      const met = distinct === k.hidden;
      return {
        measure: ["Neurones différents, couche 1", `${distinct} / ${k.hidden}`],
        figures: [["Perte de validation", loss(finalLoss("equal", k))], ["Poids de départ", k.equal ? "tous égaux" : "au hasard"]],
        repaired: met,
        status: repaired(met, "chaque neurone est parti d’ailleurs, donc chacun apporte son pli.", `${distinct} neurone${distinct > 1 ? "s" : ""} seulement se distingue${distinct > 1 ? "nt" : ""} : le réseau se comporte comme s’il n’en avait qu’un.`),
      };
    },
  },
  {
    id: "raw", name: "Oublier de standardiser", offers: ["raw", "eta"], broken: { ...START_KNOBS, raw: true },
    goal: `Ramenez la perte de validation sous ${fr(FIT, 2)}.`,
    story: () =>
      `Entrées multipliées par 100, comme des montants laissés en euros. Perte de validation : ${loss(finalLoss("raw", { ...START_KNOBS, raw: true }))}, contre ${loss(finalLoss("raw", START_KNOBS))} avec des entrées à leur échelle.`,
    judge: (k) => {
      const v = finalLoss("raw", k);
      const met = v < FIT;
      return {
        measure: ["Perte de validation", loss(v)],
        figures: [["Entrées", k.raw ? "× 100" : "à leur échelle"], ["Pas η", fr(k.eta)]],
        repaired: met,
        status: repaired(met, "les entrées sont à une échelle que le réseau sait digérer.", `la perte de validation vaut encore ${loss(v)} : l’échelle des entrées écrase l’entraînement.`),
      };
    },
  },
  {
    id: "long", name: "Entraîner trop longtemps", offers: ["epochs", "decay"], broken: LONG_KNOBS,
    goal: `Ramenez la perte de validation finale sous ${fr(LATE, 2)}.`,
    story: () => {
      const { run, settings } = waveRun("long", LONG_KNOBS);
      const low = lowest(run.valid);
      return `${SMALL.n} points bruités et un réseau de ${parameterCount(run.net)} paramètres. La validation est au plus bas à l’époque ${low} (${loss(run.valid[low])}), puis remonte à ${loss(run.valid[settings.epochs])} pendant que l’entraînement tombe à ${loss(run.train[settings.epochs])}.`;
    },
    judge: (k) => {
      const { run, settings } = waveRun("long", k);
      const v = run.valid[settings.epochs];
      const met = v < LATE;
      return {
        measure: ["Perte de validation, à la fin", loss(v)],
        figures: [["Perte d’entraînement, à la fin", loss(run.train[settings.epochs])], ["Meilleure époque", String(lowest(run.valid))]],
        repaired: met,
        status: repaired(met, "la validation ne remonte plus, le bruit n’est pas appris.", `la validation finit à ${loss(v)} alors que l’entraînement est à ${loss(run.train[settings.epochs])} : le réseau apprend le bruit.`),
      };
    },
  },
  {
    id: "outside", name: "Sortir des données", offers: ["range"], broken: OUTSIDE_KNOBS,
    goal: `Prédisez sin x à moins de ${fr(OUT, 1)} en x = −6 et en x = 6.`,
    story: () => {
      const [left, right] = reach(OUTSIDE_KNOBS);
      const at = (p: (typeof left)) => `${fr(p.predicted, 2)} en x = ${fr(p.x, 0)} (sin : ${fr(p.truth, 2)})`;
      return `Hors des données, un réseau ReLU continue en ligne droite : il prédit ${at(left)} et ${at(right)}. Il n’a rien appris de la période du sinus.`;
    },
    judge: (k) => {
      const worst = Math.max(...reach(k).map((p) => Math.abs(p.predicted - p.truth)));
      const met = worst < OUT;
      return {
        measure: ["Plus grand écart à sin x, en x = ±6", loss(worst)],
        figures: [["Les données vont de", `−${k.range} à ${k.range}`], ["Observations", String(waveRun("outside", k).rows.length)]],
        repaired: met,
        status: repaired(met, "les données couvrent la zone où l’on prédit.", `l’écart atteint ${loss(worst)} : un réseau ne devine pas ce qu’il n’a jamais vu.`),
      };
    },
  },
  {
    id: "best", name: "Garder la meilleure graine", offers: ["pick"], broken: { ...DISK_KNOBS, pick: "best" },
    goal: "Atteignez, sur du neuf, l’erreur de la moyenne des dix réseaux.",
    story: () => {
      const { ten } = seedsRun(DISK_KNOBS);
      const pick = lowest(ten.valid);
      const typical = ten.test.reduce((t, v) => t + v, 0) / ten.test.length;
      return `La graine ${pick + 1} gagne sur la validation (${percent(ten.valid[pick])}). Sur du neuf elle fait ${percent(ten.test[pick])}, un réseau en moyenne ${percent(typical)}, et la moyenne des dix réseaux ${percent(ten.together)}. La graine n’est pas un réglage.`;
    },
    judge: (k) => {
      const { ten } = seedsRun(k);
      const pick = lowest(ten.valid);
      const fresh = k.pick === "best" ? ten.test[pick] : ten.together;
      const met = fresh <= ten.together + 1e-9;
      return {
        measure: ["Erreur sur du neuf", percent(fresh)],
        figures: [["Réseau gardé", k.pick === "best" ? `graine ${pick + 1}` : "moyenne des dix"], ["Moyenne des dix", percent(ten.together)]],
        repaired: met,
        status: repaired(met, "moyenner les réseaux fait au moins aussi bien que le gagnant de la validation.", `la graine ${pick + 1}, choisie sur la validation, se trompe sur ${percent(fresh)} des cas neufs, contre ${percent(ten.together)} pour la moyenne.`),
      };
    },
  },
];

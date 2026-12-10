import { createRng, gaussian } from "../rng";
import { pca, rebuild, rebuildError, yieldChanges } from "./pca";
import { dmath } from "../dmath";

// Autoencoders (Session 6, part E): a network whose target is its own input.
// An encoder squeezes each observation into a few numbers (the bottleneck), a
// decoder rebuilds it, and training minimises the squared rebuilding error.
// Without activation functions it finds the same dimensions as PCA.

type Layer = { w: number[][]; b: number[] }; // w[neuron][input]

export type Autoencoder = {
  /** Inputs, hidden, bottleneck, hidden, outputs. */
  layers: Layer[];
  /** The column means and one common spread, in which the network works. */
  mean: number[];
  scale: number;
  /** Whether the two hidden layers apply tanh; without it the whole network is linear. */
  bend: boolean;
};

export type AutoOptions = {
  code: number; hidden: number; seed: number; epochs: number; bend: boolean;
  eta?: number; batch?: number;
  /** Epochs at which to keep a copy, besides the start and the end. */
  keep?: number[];
};

export type AutoTraining = { snapshots: { epoch: number; net: Autoencoder }[]; net: Autoencoder };

/** The tanh layers: the first of the encoder and the first of the decoder. */
const bends = (l: number) => l === 0 || l === 2;

function start(inputs: number, { code, hidden, seed }: AutoOptions): Layer[] {
  const rng = createRng(seed);
  const sizes = [inputs, hidden, code, hidden, inputs];
  return sizes.slice(1).map((out, l) => ({
    w: Array.from({ length: out }, () => Array.from({ length: sizes[l] }, () => gaussian(rng) / Math.sqrt(sizes[l]))),
    b: Array.from({ length: out }, () => (bends(l) ? 2 * rng() - 1 : 0)),
  }));
}

/** The values of every layer from `from` up to `to`, the first being the input. */
function pass(net: { layers: Layer[]; bend: boolean }, input: number[], from = 0, to = 4): number[][] {
  const values = [input];
  for (let l = from; l < to; l++) {
    const before = values[values.length - 1];
    const { w, b } = net.layers[l];
    values.push(w.map((row, j) => {
      let s = b[j];
      for (let i = 0; i < row.length; i++) s += row[i] * before[i];
      return net.bend && bends(l) ? dmath.tanh(s) : s;
    }));
  }
  return values;
}

const last = (values: number[][]) => values[values.length - 1];
const inward = (net: Autoencoder, row: number[]) => row.map((v, j) => (v - net.mean[j]) / net.scale);
const outward = (net: Autoencoder, row: number[]) => row.map((v, j) => v * net.scale + net.mean[j]);

/** The few numbers the encoder keeps of an observation. */
export const codeOf = (net: Autoencoder, row: number[]): number[] => last(pass(net, inward(net, row), 0, 2));
/** The observation the decoder rebuilds from those numbers. */
export const decode = (net: Autoencoder, code: number[]): number[] => outward(net, last(pass(net, code, 2, 4)));
export const rebuildOne = (net: Autoencoder, row: number[]): number[] => decode(net, codeOf(net, row));

/** Mean absolute gap between the observations and their rebuilt versions, as for PCA. */
export function rebuildGap(net: Autoencoder, rows: number[][]): number {
  let total = 0;
  for (const row of rows) {
    const back = rebuildOne(net, row);
    row.forEach((v, j) => { total += Math.abs(v - back[j]); });
  }
  return total / (rows.length * rows[0].length);
}

/** For a one-number bottleneck: every observation the network can rebuild, from the lowest code met to the highest. */
export function manifold(net: Autoencoder, rows: number[][], points: number): number[][] {
  const codes = rows.map((row) => codeOf(net, row)[0]);
  const low = Math.min(...codes);
  const high = Math.max(...codes);
  return Array.from({ length: points }, (_, i) => decode(net, [low + ((high - low) * i) / (points - 1)]));
}

const copy = (net: Autoencoder): Autoencoder => ({ ...net, layers: net.layers.map((l) => ({ w: l.w.map((row) => [...row]), b: [...l.b] })) });
const zeros = (layers: Layer[]): Layer[] => layers.map((l) => ({ w: l.w.map((row) => row.map(() => 0)), b: l.b.map(() => 0) }));

/** Adds the gradient of ½‖rebuilt − input‖² to `into`, by the chain rule from the output back. */
function backward(net: Autoencoder, row: number[], into: Layer[]): void {
  const values = pass(net, row);
  let error = last(values).map((v, j) => v - row[j]);
  for (let l = 3; l >= 0; l--) {
    const input = values[l];
    for (let j = 0; j < error.length; j++) {
      into[l].b[j] += error[j];
      const row_ = into[l].w[j];
      for (let i = 0; i < input.length; i++) row_[i] += error[j] * input[i];
    }
    if (l === 0) break;
    const above = error;
    error = input.map((value, i) => {
      let s = 0;
      for (let j = 0; j < above.length; j++) s += above[j] * net.layers[l].w[j][i];
      // The slope of tanh is 1 − tanh².
      return net.bend && bends(l - 1) ? s * (1 - value * value) : s;
    });
  }
}

/** Adam on shuffled mini-batches, the same recipe as the network fiche. */
export function trainAutoencoder(rows: number[][], options: AutoOptions): AutoTraining {
  const { seed, epochs, bend, eta = 0.02, batch = 16, keep = [] } = options;
  const d = rows[0].length;
  const mean = Array.from({ length: d }, (_, j) => rows.reduce((t, r) => t + r[j], 0) / rows.length);
  const scale = Math.sqrt(rows.reduce((t, r) => t + r.reduce((s, v, j) => s + dmath.pow(v - mean[j], 2), 0), 0) / (rows.length * d)) || 1;
  const net: Autoencoder = { layers: start(d, options), mean, scale, bend };
  const data = rows.map((row) => inward(net, row));
  const first = zeros(net.layers);
  const second = zeros(net.layers);
  const rng = createRng(seed + 1000);
  const order = data.map((_, i) => i);
  const wanted = new Set(keep);
  const snapshots = [{ epoch: 0, net: copy(net) }];
  let t = 0;

  const step = (values: number[], slopes: number[], m: number[], v: number[], size: number) => {
    for (let i = 0; i < values.length; i++) {
      const g = slopes[i] / size;
      m[i] = 0.9 * m[i] + 0.1 * g;
      v[i] = 0.999 * v[i] + 0.001 * g * g;
      values[i] -= (eta * (m[i] / (1 - dmath.pow(0.9, t)))) / (Math.sqrt(v[i] / (1 - dmath.pow(0.999, t))) + 1e-8);
    }
  };

  for (let epoch = 1; epoch <= epochs; epoch++) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (let at = 0; at < order.length; at += batch) {
      const picked = order.slice(at, at + batch);
      const g = zeros(net.layers);
      for (const index of picked) backward(net, data[index], g);
      t += 1;
      net.layers.forEach((layer, l) => {
        layer.w.forEach((weights, j) => step(weights, g[l].w[j], first[l].w[j], second[l].w[j], picked.length));
        step(layer.b, g[l].b, first[l].b, second[l].b, picked.length);
      });
    }
    if (wanted.has(epoch) || epoch === epochs) snapshots.push({ epoch, net: copy(net) });
  }
  return { snapshots, net };
}

export type Shape = "line" | "bend";

/** Points of the plane that nearly follow one hidden number: along a straight line, or along a parabola. */
export function shapeCloud(shape: Shape, seed: number, n: number, noise = 0.06): number[][] {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => {
    const t = 2 * rng() - 1;
    const y = shape === "line" ? 0.7 * t : 1.4 * t * t - 0.5;
    return [t + noise * gaussian(rng), y + noise * gaussian(rng)];
  });
}

/** The settings of the yield-curve comparison: months in each period, bottleneck, hidden width and training length. */
export const RATES = { months: 120, code: 3, hidden: 16, epochs: 900, seeds: [1, 2, 3] };

export type RateExperiment = {
  pca: { train: number; test: number };
  /** One autoencoder per starting point, errors in basis points. */
  seeds: { seed: number; train: number; test: number }[];
  /** A test month and its two rebuilt versions, by the first autoencoder. */
  rebuilt: (month: number) => { real: number[]; pca: number[]; autoencoder: number[] };
};

let computed: RateExperiment | null = null;

/**
 * 30 monthly yield changes through 3 numbers, by PCA and by three autoencoders,
 * on simulated months. About a second of training: done once, on first use.
 */
export function rateExperiment(): RateExperiment {
  if (computed) return computed;
  const train = yieldChanges(6, RATES.months);
  const test = yieldChanges(9, RATES.months);
  const model = pca(train);
  const nets = RATES.seeds.map((seed) =>
    trainAutoencoder(train, { code: RATES.code, hidden: RATES.hidden, seed, epochs: RATES.epochs, bend: true, eta: 0.01, batch: 32 }).net);
  computed = {
    pca: { train: rebuildError(model, train, RATES.code), test: rebuildError(model, test, RATES.code) },
    seeds: nets.map((net, i) => ({ seed: RATES.seeds[i], train: rebuildGap(net, train), test: rebuildGap(net, test) })),
    rebuilt: (month) => ({ real: test[month], pca: rebuild(model, test[month], RATES.code), autoencoder: rebuildOne(nets[0], test[month]) }),
  };
  return computed;
}

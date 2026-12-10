import { createRng, gaussian } from "../rng";
import { dmath } from "../dmath";

// A small fully connected network, as in Session 5: layers of weighted sums
// followed by an activation, a linear output, trained by backpropagation with
// Adam on mini-batches. Regression uses ½(ŷ − y)²; classification passes the
// output through a sigmoid and uses the log-loss. In both, the derivative of
// the loss with respect to the raw output is prediction − target.

export type Layer = { w: number[][]; b: number[] }; // w[neuron][input]
export type Net = Layer[];
export type Sample = { x: number[]; y: number };
export type Task = "regression" | "classification";
export type Activation = "relu" | "none";

const sigmoid = (z: number) => 1 / (1 + dmath.exp(-z));

/** Random starting weights (He scaling); `equal` gives every weight the same value instead. */
export function initNet(inputs: number, hidden: number[], seed: number, equal = false): Net {
  const rng = createRng(seed);
  const sizes = [inputs, ...hidden, 1];
  return sizes.slice(1).map((out, l) => {
    const spread = Math.sqrt(2 / sizes[l]);
    return {
      w: Array.from({ length: out }, () => Array.from({ length: sizes[l] }, () => (equal ? 0.5 : spread * gaussian(rng)))),
      // Spread biases put the first bends at different places.
      b: Array.from({ length: out }, () => (equal ? 0 : l === sizes.length - 2 ? 0 : 3 * rng() - 1.5)),
    };
  });
}

export type Pass = { z: number[][]; h: number[][]; output: number };

/** Layer after layer: z = Wh + b, h = g(z); the last layer stays linear. */
export function forward(net: Net, x: number[], activation: Activation = "relu"): Pass {
  const z: number[][] = [];
  const h: number[][] = [x];
  for (let l = 0; l < net.length; l++) {
    const input = h[l];
    const sums = net[l].w.map((row, j) => {
      let s = net[l].b[j];
      for (let i = 0; i < row.length; i++) s += row[i] * input[i];
      return s;
    });
    z.push(sums);
    h.push(l < net.length - 1 && activation === "relu" ? sums.map((v) => Math.max(0, v)) : sums);
  }
  return { z, h, output: h[net.length][0] };
}

export function predict(net: Net, x: number[], task: Task, activation: Activation = "relu"): number {
  const out = forward(net, x, activation).output;
  return task === "classification" ? sigmoid(out) : out;
}

export function lossOf(prediction: number, y: number, task: Task): number {
  if (task === "regression") return 0.5 * dmath.pow(prediction - y, 2);
  const p = Math.min(1 - 1e-12, Math.max(1e-12, prediction));
  return -(y * dmath.log(p) + (1 - y) * dmath.log(1 - p));
}

export const meanLoss = (net: Net, data: Sample[], task: Task, activation: Activation = "relu"): number =>
  data.reduce((s, d) => s + lossOf(predict(net, d.x, task, activation), d.y, task), 0) / data.length;

export const zeros = (net: Net): Net => net.map((layer) => ({ w: layer.w.map((row) => row.map(() => 0)), b: layer.b.map(() => 0) }));

const copy = (net: Net): Net => net.map((layer) => ({ w: layer.w.map((row) => [...row]), b: [...layer.b] }));

/** Adds the gradient of one observation's loss to `into`, by the chain rule from the output back. */
export function backward(net: Net, sample: Sample, task: Task, into: Net, activation: Activation = "relu"): void {
  const pass = forward(net, sample.x, activation);
  const prediction = task === "classification" ? sigmoid(pass.output) : pass.output;
  let error = [prediction - sample.y]; // ∂loss/∂z of the output layer
  for (let l = net.length - 1; l >= 0; l--) {
    const input = pass.h[l];
    for (let j = 0; j < error.length; j++) {
      if (error[j] === 0) continue;
      into[l].b[j] += error[j];
      for (let i = 0; i < input.length; i++) into[l].w[j][i] += error[j] * input[i];
    }
    if (l === 0) break;
    error = input.map((_, i) => {
      // A ReLU neuron that is off blocks the error.
      if (activation === "relu" && pass.z[l - 1][i] <= 0) return 0;
      let s = 0;
      for (let j = 0; j < error.length; j++) s += error[j] * net[l].w[j][i];
      return s;
    });
  }
}

/** One plain gradient step on a set of observations: weights − η × mean gradient. */
export function gradientStep(net: Net, data: Sample[], task: Task, eta: number): Net {
  const g = zeros(net);
  for (const sample of data) backward(net, sample, task, g);
  return net.map((layer, l) => ({
    w: layer.w.map((row, j) => row.map((v, i) => v - (eta * g[l].w[j][i]) / data.length)),
    b: layer.b.map((v, j) => v - (eta * g[l].b[j]) / data.length),
  }));
}

export type Options = {
  hidden: number[]; seed: number; epochs: number; eta: number;
  decay?: number; batch?: number; activation?: Activation; equal?: boolean;
  /** Epochs at which to keep a copy of the weights. */
  keep?: number[];
};

export type Training = { snapshots: { epoch: number; net: Net }[]; train: number[]; valid: number[]; net: Net };

/**
 * Adam on shuffled mini-batches. `decay` is the weight penalty α‖w‖² (biases
 * are left free). `train` and `valid` hold the mean loss after every epoch,
 * epoch 0 being the random start.
 */
export function train(data: Sample[], held: Sample[], task: Task, options: Options): Training {
  const { hidden, seed, epochs, eta, decay = 0, batch = 16, activation = "relu", equal = false, keep = [] } = options;
  const net = initNet(data[0].x.length, hidden, seed, equal);
  const first = zeros(net);
  const second = zeros(net);
  const rng = createRng(seed + 1000);
  const order = data.map((_, i) => i);
  const wanted = new Set(keep);
  const snapshots = [{ epoch: 0, net: copy(net) }];
  const losses = { train: [meanLoss(net, data, task, activation)], valid: [meanLoss(net, held, task, activation)] };
  let t = 0;

  const update = (value: number, g: number, m: Net, v: Net, l: number, kind: "w" | "b", j: number, i: number): number => {
    const mean = kind === "w" ? m[l].w[j] : m[l].b;
    const square = kind === "w" ? v[l].w[j] : v[l].b;
    const k = kind === "w" ? i : j;
    mean[k] = 0.9 * mean[k] + 0.1 * g;
    square[k] = 0.999 * square[k] + 0.001 * g * g;
    return value - (eta * (mean[k] / (1 - dmath.pow(0.9, t)))) / (Math.sqrt(square[k] / (1 - dmath.pow(0.999, t))) + 1e-8);
  };

  for (let epoch = 1; epoch <= epochs; epoch++) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (let start = 0; start < order.length; start += batch) {
      const rows = order.slice(start, start + batch);
      const g = zeros(net);
      for (const index of rows) backward(net, data[index], task, g, activation);
      t += 1;
      for (let l = 0; l < net.length; l++) {
        for (let j = 0; j < net[l].b.length; j++) {
          for (let i = 0; i < net[l].w[j].length; i++) {
            const slope = g[l].w[j][i] / rows.length + 2 * decay * net[l].w[j][i];
            net[l].w[j][i] = update(net[l].w[j][i], slope, first, second, l, "w", j, i);
          }
          net[l].b[j] = update(net[l].b[j], g[l].b[j] / rows.length, first, second, l, "b", j, 0);
        }
      }
    }
    losses.train.push(meanLoss(net, data, task, activation));
    losses.valid.push(meanLoss(net, held, task, activation));
    if (wanted.has(epoch) || epoch === epochs) snapshots.push({ epoch, net: copy(net) });
  }
  return { snapshots, ...losses, net };
}

export const parameterCount = (net: Net): number => net.reduce((s, l) => s + l.b.length + l.w.reduce((n, row) => n + row.length, 0), 0);

/** Neurons of the first layer that differ from every earlier one. */
export function distinctNeurons(net: Net): number {
  const seen = new Set(net[0].w.map((row, j) => [...row, net[0].b[j]].map((v) => v.toFixed(6)).join(",")));
  return seen.size;
}

/** For one input and one hidden layer: where each neuron bends and what it adds, v·max(0, wx + b). */
export function bends(net: Net): { at: number; w: number; b: number; v: number }[] {
  return net[0].w.map((row, j) => ({ at: -net[0].b[j] / row[0], w: row[0], b: net[0].b[j], v: net[1].w[0][j] }));
}

/** The 2–2–1 network worked by hand in the course. */
export const COURSE_NET: Net = [
  { w: [[0.5, -1], [1, 0.5]], b: [1, -1] },
  { w: [[1, 2]], b: [0.5] },
];
export const COURSE_SAMPLE: Sample = { x: [1, 2], y: 2 };

// ---- Data ----

/** y = sin x plus noise on [−3, 3]. */
export function waveSample(seed: number, n: number, noise = 0.15): Sample[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, (_, i) => {
    const x = -3 + (6 * (i + rng())) / n;
    return { x: [x], y: dmath.sin(x) + noise * gaussian(rng) };
  });
}

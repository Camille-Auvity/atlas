import { createRng, gaussian } from "../rng";
import type { Labelled } from "./perceptron";
import { dmath } from "../dmath";

// One neuron, as in Session 5: a weighted sum plus a bias, z = b + w·x, then a
// function g. It learns by gradient descent on all the observations at once,
// each weight moved by ∂ℓ/∂z times its input.

export type Activation = "identity" | "sigmoid" | "relu";
/** The log-loss reads the output as a probability: it goes with the sigmoid only. */
export type Loss = "squared" | "log";
export type Neuron = { w: number[]; b: number };
export type Sample = { x: number[]; y: number };

const sigmoid = (z: number) => 1 / (1 + dmath.exp(-z));

export const activate = (g: Activation, z: number): number => (g === "sigmoid" ? sigmoid(z) : g === "relu" ? Math.max(0, z) : z);

export function slopeOf(g: Activation, z: number): number {
  if (g === "identity") return 1;
  if (g === "relu") return z > 0 ? 1 : 0;
  // Written with both sides, so that it does not round to nothing before it is nothing.
  return sigmoid(z) * sigmoid(-z);
}

export const total = ({ w, b }: Neuron, x: number[]): number => w.reduce((t, v, i) => t + v * x[i], b);
export const output = (neuron: Neuron, x: number[], g: Activation): number => activate(g, total(neuron, x));

/** log(1 + e^z), without overflowing. */
const softplus = (z: number) => (z > 0 ? z + dmath.log1p(dmath.exp(-z)) : dmath.log1p(dmath.exp(z)));

/** The loss of one observation, given the sum the neuron reached. */
export const lossOf = (loss: Loss, g: Activation, z: number, y: number): number =>
  loss === "log" ? softplus(z) - y * z : 0.5 * dmath.pow(activate(g, z) - y, 2);

export type Chain = {
  a: number;
  /** ∂ℓ/∂a, how the loss moves with the output. */
  dLoss: number;
  /** ∂a/∂z = g′(z), how the output moves with the sum. */
  dAct: number;
  /** Their product ∂ℓ/∂z, which the bias receives as it is and each weight times its input. */
  delta: number;
};

export function chain(loss: Loss, g: Activation, z: number, y: number): Chain {
  const a = activate(g, z);
  const dAct = slopeOf(g, z);
  if (loss === "squared") return { a, dLoss: a - y, dAct, delta: (a - y) * dAct };
  // The two factors cancel: what is left of the log-loss through a sigmoid is a − y.
  return { a, dLoss: (a - y) / dAct, dAct, delta: a - y };
}

/** The mean loss over the observations, and its slope along each weight and the bias. */
export function gradient(neuron: Neuron, data: Sample[], g: Activation, loss: Loss): { w: number[]; b: number; loss: number } {
  const w = neuron.w.map(() => 0);
  let b = 0;
  let lost = 0;
  for (const { x, y } of data) {
    const z = total(neuron, x);
    const { delta } = chain(loss, g, z, y);
    x.forEach((v, i) => { w[i] += delta * v; });
    b += delta;
    lost += lossOf(loss, g, z, y);
  }
  const n = data.length;
  return { w: w.map((v) => v / n), b: b / n, loss: lost / n };
}

export type Training = {
  start: Neuron;
  g: Activation;
  loss: Loss;
  /** The size of a step. */
  rate: number;
  epochs: number;
  /** Without it, the constant is left where it starts. */
  bias?: boolean;
};

/** The neuron and its loss before the first step and after each one. */
export function train(data: Sample[], { start, g, loss, rate, epochs, bias = true }: Training): { states: Neuron[]; losses: number[] } {
  let neuron = start;
  let slope = gradient(neuron, data, g, loss);
  const states = [neuron];
  const losses = [slope.loss];
  for (let epoch = 0; epoch < epochs; epoch++) {
    neuron = { w: neuron.w.map((v, i) => v - rate * slope.w[i]), b: bias ? neuron.b - rate * slope.b : neuron.b };
    slope = gradient(neuron, data, g, loss);
    states.push(neuron);
    losses.push(slope.loss);
  }
  return { states, losses };
}

/** For classes marked one and nothing: the observations on the wrong side of z = 0. */
export const mistakes = (neuron: Neuron, data: Sample[]): number[] =>
  data.flatMap(({ x, y }, i) => ((total(neuron, x) > 0 ? 1 : 0) === y ? [] : [i]));

/** Classes labelled with signs, as targets of one and nothing. */
export const samples = ({ points, labels }: Labelled): Sample[] => points.map((x, i) => ({ x, y: labels[i] > 0 ? 1 : 0 }));

const thousandth = (v: number) => Math.round(v * 1000) / 1000;

/** Two classes on both sides of x1 + x2 = 0.8, a line that does not go through the origin. */
export function offOrigin(seed = 1, n = 40): Sample[] {
  const rng = createRng(seed);
  const data: Sample[] = [];
  while (data.length < n) {
    const x = [thousandth(2 * rng() - 1), thousandth(2 * rng() - 1)];
    const side = x[0] + x[1] - 0.8;
    // One observation in two is asked above the line, which covers less of the square.
    if (Math.abs(side) < 0.1 || side > 0 !== (data.length % 2 === 0)) continue;
    data.push({ x, y: side > 0 ? 1 : 0 });
  }
  return data;
}

/** One variable, and a target that is nothing then rises: y = max(0, 1.5 x + 0.3), up to a little noise. */
export function hinge(seed = 1, n = 40): Sample[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => {
    const x = thousandth(2 * rng() - 1);
    return { x: [x], y: thousandth(Math.max(0, 1.5 * x + 0.3) + 0.05 * gaussian(rng)) };
  });
}

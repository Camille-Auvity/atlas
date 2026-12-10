import { createRng } from "../rng";
import { tr } from "../i18n";
import { dmath } from "../dmath";

// The function a neuron applies to its sum, and what it does to a deep network.
// Session 5 gives the sigmoid, the ReLU and its derivative, and a neuron that is
// off learning nothing. The tanh, the leaky ReLU, the slopes fading through the
// layers and the size of the starting weights go beyond the slides.
//
// A small training amplifies a difference in the last bit, and the exponential
// differs by that much from one browser to another. Everything that feeds the
// weights is therefore computed with + − × ÷ and the square root alone.

export type Fn = "sigmoid" | "tanh" | "relu" | "leaky";

/** The share of the sum a leaky ReLU lets through below zero. */
export const LEAK = 0.01;
/** The steepest slope each function reaches. */
export const STEEPEST: Record<Fn, number> = { sigmoid: 0.25, tanh: 1, relu: 1, leaky: 1 };

// ln 2 in two pieces, the first short enough for k × it to be exact.
const LN2_HIGH = 0.693147180369123816490;
const LN2_LOW = 1.90821492927058770002e-10;

/** Powers of two, exact. */
const TWO: number[] = [1];
const HALF: number[] = [1];
for (let k = 1; k <= 1023; k++) {
  TWO.push(TWO[k - 1] * 2);
  HALF.push(HALF[k - 1] / 2);
}

/** e^x as 2^k × e^r with r small, the second factor by its series. */
export function exp(x: number): number {
  if (Number.isNaN(x)) return NaN;
  if (x > 709) return Infinity;
  if (x < -708) return 0;
  const k = Math.round(x / Math.LN2);
  const r = x - k * LN2_HIGH - k * LN2_LOW;
  let term = 1;
  let sum = 1;
  for (let i = 1; i <= 13; i++) {
    term = (term * r) / i;
    sum += term;
  }
  // 2^1024 does not fit: one factor of two is taken apart.
  return k > 1023 ? sum * TWO[1023] * 2 : k >= 0 ? sum * TWO[k] : sum * HALF[-k];
}

const sigmoid = (z: number) => 1 / (1 + exp(-z));

export function value(fn: Fn, z: number): number {
  if (fn === "sigmoid") return sigmoid(z);
  if (fn === "tanh") return 1 - 2 / (exp(2 * z) + 1);
  if (z > 0) return z;
  return fn === "leaky" ? LEAK * z : 0;
}

export function slope(fn: Fn, z: number): number {
  // Written with both sides, so that it does not round to nothing before it is nothing.
  if (fn === "sigmoid") return sigmoid(z) * sigmoid(-z);
  if (fn === "tanh") return 4 * sigmoid(2 * z) * sigmoid(-2 * z);
  if (z > 0) return 1;
  return fn === "leaky" ? LEAK : 0;
}

export type Point = { x: [number, number]; y: 0 | 1 };

/** Points spread over a square, each variable of variance 1; those inside a circle are marked one. */
export function disc(seed = 1, n = 200): Point[] {
  const rng = createRng(seed);
  const side = Math.sqrt(3);
  return Array.from({ length: n }, () => {
    const a = 2 * rng() - 1;
    const b = 2 * rng() - 1;
    return { x: [a * side, b * side], y: a * a + b * b < 2 / Math.PI ? 1 : 0 };
  });
}

/** The log-loss of a network that answers the share of ones whatever the point. */
export function constantLoss(data: Point[]): number {
  const p = data.reduce((s, d) => s + d.y, 0) / data.length;
  return -(p * dmath.log(p) + (1 - p) * dmath.log(1 - p));
}

export type Layer = { w: number[][]; b: number[] }; // w[neuron][input]
export type Net = Layer[];

export const WIDTH = 8;

/**
 * `depth` hidden layers of WIDTH neurons. The weights are drawn evenly around
 * zero with a standard deviation of scale / √(number of inputs); biases start at zero.
 */
export function start(depth: number, scale: number, seed: number): Net {
  const rng = createRng(seed);
  const sizes = [2, ...Array<number>(depth).fill(WIDTH), 1];
  return sizes.slice(1).map((out, l) => {
    const reach = scale * Math.sqrt(3 / sizes[l]);
    return {
      w: Array.from({ length: out }, () => Array.from({ length: sizes[l] }, () => reach * (2 * rng() - 1))),
      b: Array<number>(out).fill(0),
    };
  });
}

/** The room one pass needs, taken once for a whole training: it is walked millions of times. */
function room(net: Net) {
  return {
    z: net.map((layer) => new Float64Array(layer.b.length)),
    h: net.map((layer) => new Float64Array(layer.b.length)),
    error: net.map((layer) => new Float64Array(layer.b.length)),
  };
}
type Room = ReturnType<typeof room>;

/** Layer after layer: the sums z, the outputs h of the hidden layers. Returns the raw answer. */
function forward(net: Net, x: number[], fn: Fn, at: Room): number {
  const last = net.length - 1;
  for (let l = 0; l <= last; l++) {
    const { w, b } = net[l];
    const input: ArrayLike<number> = l === 0 ? x : at.h[l - 1];
    for (let j = 0; j < b.length; j++) {
      const row = w[j];
      let s = b[j];
      for (let i = 0; i < row.length; i++) s += row[i] * input[i];
      at.z[l][j] = s;
      if (l < last) at.h[l][j] = value(fn, s);
    }
  }
  return at.z[last][0];
}

/** The slope of a function, from the sum and the output already computed there. */
const slopeFrom = (fn: Fn, z: number, h: number): number =>
  fn === "sigmoid" ? h * (1 - h) : fn === "tanh" ? 1 - h * h : slope(fn, z);

const zeros = (net: Net): Net => net.map((layer) => ({ w: layer.w.map((row) => row.map(() => 0)), b: layer.b.map(() => 0) }));

/** Adds to `into` the slope of the mean log-loss over `rows`, by the chain rule from the output back. */
function gradient(net: Net, data: Point[], rows: number[], fn: Fn, at: Room, into: Net): Net {
  for (const layer of into) {
    for (const row of layer.w) row.fill(0);
    layer.b.fill(0);
  }
  const last = net.length - 1;
  for (const r of rows) {
    const { x, y } = data[r];
    at.error[last][0] = (sigmoid(forward(net, x, fn, at)) - y) / rows.length;
    for (let l = last; l >= 0; l--) {
      const input: ArrayLike<number> = l === 0 ? x : at.h[l - 1];
      const error = at.error[l];
      for (let j = 0; j < error.length; j++) {
        into[l].b[j] += error[j];
        const row = into[l].w[j];
        for (let i = 0; i < row.length; i++) row[i] += error[j] * input[i];
      }
      if (l === 0) break;
      const back = at.error[l - 1];
      for (let i = 0; i < back.length; i++) {
        let s = 0;
        for (let j = 0; j < error.length; j++) s += error[j] * net[l].w[j][i];
        back[i] = s * slopeFrom(fn, at.z[l - 1][i], at.h[l - 1][i]);
      }
    }
  }
  return into;
}

const every = (data: Point[]) => data.map((_, i) => i);

/** For each layer of weights, from the first to the output: the typical size of the loss slope on one weight. */
export function slopes(net: Net, data: Point[], fn: Fn): number[] {
  return gradient(net, data, every(data), fn, room(net), zeros(net)).map((layer) => {
    const all = layer.w.flat();
    return Math.sqrt(all.reduce((s, v) => s + v * v, 0) / all.length);
  });
}

/** The mean log-loss, and the share of points on the right side. */
function judge(net: Net, data: Point[], fn: Fn, at: Room): { loss: number; right: number } {
  let loss = 0;
  let right = 0;
  for (const { x, y } of data) {
    const z = forward(net, x, fn, at);
    // log(1 + e^z) − y z, without overflowing.
    loss += (z > 0 ? z + dmath.log1p(dmath.exp(-z)) : dmath.log1p(dmath.exp(z))) - y * z;
    if ((z > 0 ? 1 : 0) === y) right += 1;
  }
  return { loss: loss / data.length, right: right / data.length };
}

export const BATCH = 20;

export type Settings = {
  fn: Fn; depth: number; scale: number; rate: number; seed: number; epochs: number;
  /** Weights to start from, in place of those drawn from the seed. */
  from?: Net;
};
/** `losses` and `rights` hold the start, then one value per epoch; `right` is the last. */
export type Run = { losses: number[]; rights: number[]; right: number; net: Net };

/** Gradient descent on shuffled mini-batches. */
export function learn(data: Point[], { fn, depth, scale, rate, seed, epochs, from }: Settings): Run {
  const net = from ?? start(depth, scale, seed);
  const rng = createRng(seed + 1000);
  const order = every(data);
  const at = room(net);
  const g = zeros(net);
  const seen = [judge(net, data, fn, at)];
  for (let epoch = 0; epoch < epochs; epoch++) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (let first = 0; first < data.length; first += BATCH) {
      gradient(net, data, order.slice(first, first + BATCH), fn, at, g);
      for (let l = 0; l < net.length; l++) {
        const { w, b } = net[l];
        for (let j = 0; j < b.length; j++) {
          b[j] -= rate * g[l].b[j];
          for (let i = 0; i < w[j].length; i++) w[j][i] -= rate * g[l].w[j][i];
        }
      }
    }
    seen.push(judge(net, data, fn, at));
  }
  return { losses: seen.map((s) => s.loss), rights: seen.map((s) => s.right), right: seen[seen.length - 1].right, net };
}

/** In each hidden layer, the neurons whose sum is positive for no point: with a ReLU, they answer 0 everywhere. */
export function silent(net: Net, data: Point[], fn: Fn = "relu"): number[] {
  const at = room(net);
  const reached = net.map((layer) => layer.b.map(() => false));
  for (const { x } of data) {
    forward(net, x, fn, at);
    reached.forEach((layer, l) => layer.forEach((seen, j) => { layer[j] = seen || at.z[l][j] > 0; }));
  }
  return reached.slice(0, -1).map((layer) => layer.filter((seen) => !seen).length);
}

export const EPOCHS = 100;
/** The epochs a network is judged on: with mini-batches, one alone moves up and down. */
export const LATE = 10;
/** The epochs each point of a drawn loss is averaged over. */
export const SMOOTH = 5;

/** At each place, the mean of the last `span` values up to it: fewer at the start. */
export function smoothed(values: number[], span: number): number[] {
  return values.map((_, i) => {
    const last = values.slice(Math.max(0, i - span + 1), i + 1);
    return last.reduce((s, v) => s + v, 0) / last.length;
  });
}

/** The share of points to get right for a network to count as having learned. */
export const GOAL = 0.8;
/** The usual size of the starting weights of each function. */
export const USUAL: Record<Fn, number> = { sigmoid: 1, tanh: 1, relu: Math.SQRT2, leaky: Math.SQRT2 };
export const NAMES: Record<Fn, string> = { sigmoid: tr("sigmoïde", "sigmoid"), tanh: "tanh", relu: "ReLU", leaky: tr("ReLU à fuite", "leaky ReLU") };
export const FNS: Fn[] = ["sigmoid", "tanh", "relu", "leaky"];

export const DATA = disc();

/** `right` is the share of points on the right side, averaged over the last LATE epochs. */
export type Outcome = { losses: number[]; right: number; silent: number[] };
const walked = new Map<string, Outcome>();

/** A hundred epochs on the points of the fiche, walked once for each setting. */
export function outcome(fn: Fn, depth: number, scale: number, rate: number, seed: number): Outcome {
  const key = [fn, depth, scale, rate, seed].join(" ");
  let found = walked.get(key);
  if (!found) {
    const { losses, rights, net } = learn(DATA, { fn, depth, scale, rate, seed, epochs: EPOCHS });
    found = { losses, right: rights.slice(-LATE).reduce((a, b) => a + b, 0) / LATE, silent: silent(net, DATA, fn) };
    walked.set(key, found);
  }
  return found;
}

import { createRng } from "../rng";
import { backward, COURSE_NET, forward, zeros, type Net, type Sample } from "./net";

// Backpropagation, as in Session 5: the forward pass stores its values, the
// backward pass multiplies the derivatives from the loss back to each weight.
// The check against moving the weights, the count of what the two cost and the
// three mistakes in a backward pass written by hand go beyond the slides.
//
// A small training amplifies a difference in the last bit, so nothing here
// calls a function whose last bit differs from one browser to another.

// ---- The network of the course, one weight at a time ----

export const WEIGHTS = ["w11", "w12", "w21", "w22", "b1", "b2", "v1", "v2", "c"] as const;
export type Weight = (typeof WEIGHTS)[number];

/** Layer, whether a weight or a bias, neuron, input. */
const PLACE: Record<Weight, [layer: number, kind: "w" | "b", neuron: number, input: number]> = {
  w11: [0, "w", 0, 0], w12: [0, "w", 0, 1], w21: [0, "w", 1, 0], w22: [0, "w", 1, 1],
  b1: [0, "b", 0, 0], b2: [0, "b", 1, 0],
  v1: [1, "w", 0, 0], v2: [1, "w", 0, 1], c: [1, "b", 0, 0],
};

export function read(net: Net, name: Weight): number {
  const [l, kind, j, i] = PLACE[name];
  return kind === "w" ? net[l].w[j][i] : net[l].b[j];
}

const copy = (net: Net): Net => net.map((layer) => ({ w: layer.w.map((row) => [...row]), b: [...layer.b] }));

function put(net: Net, name: Weight, value: number): void {
  const [l, kind, j, i] = PLACE[name];
  if (kind === "w") net[l].w[j][i] = value;
  else net[l].b[j] = value;
}

/** The same network with one weight moved by `delta`. */
export function moved(net: Net, name: Weight, delta: number): Net {
  const next = copy(net);
  put(next, name, Math.round((read(net, name) + delta) * 1e9) / 1e9);
  return next;
}

/** Half a square, by multiplication: the last bit of a power may differ from one engine to another. */
const half = (d: number) => 0.5 * d * d;

/** ½ (ŷ − y)², as on the slides. */
export const lossAt = (net: Net, x: number[], y: number): number => half(forward(net, x).output - y);

export type Walk = {
  z: number[]; h: number[]; output: number; loss: number;
  /** ŷ − y, where the backward pass starts. */
  error: number;
  /** The error that reaches each hidden sum. */
  reaching: number[];
  slope: Record<Weight, number>;
};

/** Both passes of the 2–2–1 network on one observation. */
export function walk(net: Net, x: number[], y: number): Walk {
  const pass = forward(net, x);
  const found = zeros(net);
  backward(net, { x, y }, "regression", found);
  return {
    z: pass.z[0], h: pass.h[1], output: pass.output, loss: lossAt(net, x, y),
    error: pass.output - y,
    // The slope on a bias is the error that reaches its neuron. Adding 0 turns −0 into 0.
    reaching: found[0].b.map((v) => v + 0),
    slope: Object.fromEntries(WEIGHTS.map((name) => [name, read(found, name) + 0])) as Record<Weight, number>,
  };
}

export const NUDGE = 1e-6;

/** The slope measured by moving one weight a little to each side: two forward passes for one weight. */
export function measured(net: Net, x: number[], y: number, name: Weight): number {
  const side = (delta: number) => {
    const next = copy(net);
    put(next, name, read(net, name) + delta);
    return lossAt(next, x, y);
  };
  return (side(NUDGE) - side(-NUDGE)) / (2 * NUDGE);
}

export { COURSE_NET };

// ---- What the slopes cost ----

export type Cost = { parameters: number; forward: number; backward: number; oneByOne: number };

/**
 * Multiplications for one observation, in a network of `depth` hidden layers of
 * `width` neurons and one output. Forward: one per weight. Backward: one per
 * weight for its slope, one per weight past the first layer to carry the error
 * back, one per hidden neuron for g′. One weight at a time: a forward pass to
 * start from, then one more for each number moved, biases included.
 */
export function cost(inputs: number, width: number, depth: number): Cost {
  const sizes = [inputs, ...Array<number>(depth).fill(width), 1];
  const weights = sizes.slice(1).reduce((s, out, l) => s + out * sizes[l], 0);
  const biases = sizes.slice(1).reduce((s, out) => s + out, 0);
  const parameters = weights + biases;
  return {
    parameters,
    forward: weights,
    backward: weights + (weights - inputs * width) + width * depth,
    oneByOne: (parameters + 1) * weights,
  };
}

// ---- A backward pass written by hand, and its mistakes ----

export type Bug = {
  /** What the error is multiplied by when it crosses a hidden neuron: g′(z) is right. */
  through: "slope" | "nothing" | "value";
  /** When the output weights take their step: after the whole backward pass is right. */
  when: "after" | "early";
  /** When the slopes are put back to zero: at every mini-batch is right. */
  reset: "batch" | "epoch" | "never";
};

export const RIGHT: Bug = { through: "slope", when: "after", reset: "batch" };

/** Forty points on a vee, y = |x| − 0,5. */
export const POINTS: Sample[] = (() => {
  const rng = createRng(1);
  return Array.from({ length: 40 }, () => {
    const x = 3 * rng() - 1.5;
    return { x: [x], y: Math.abs(x) - 0.5 };
  });
})();

export const HIDDEN = 8;

/** One input, HIDDEN ReLU neurons, one output; weights drawn evenly around zero. */
export function start(seed: number): Net {
  const rng = createRng(seed);
  const drawn = (reach: number) => reach * (2 * rng() - 1);
  const first = { w: Array.from({ length: HIDDEN }, () => [drawn(1.5)]), b: Array.from({ length: HIDDEN }, () => drawn(1.5)) };
  const reach = Math.sqrt(3 / HIDDEN);
  return [first, { w: [Array.from({ length: HIDDEN }, () => drawn(reach))], b: [0] }];
}

/** The loss of answering the mean of the targets whatever the point. */
export function constantLoss(data: Sample[]): number {
  const mean = data.reduce((s, d) => s + d.y, 0) / data.length;
  return data.reduce((s, d) => s + half(d.y - mean), 0) / data.length;
}

export const meanSquare = (net: Net, data: Sample[]): number =>
  data.reduce((s, d) => s + lossAt(net, d.x, d.y), 0) / data.length;

/** Adds to `into` the slopes of the mean loss over `rows`, as the hand-written pass computes them. */
function accumulate(net: Net, rows: Sample[], bug: Bug, rate: number, into: Net): void {
  const passes = rows.map((sample) => {
    const pass = forward(net, sample.x);
    return { sample, pass, error: (pass.output - sample.y) / rows.length };
  });
  const output = net[1].w[0].map(() => 0);
  for (const { pass, error } of passes) {
    output.forEach((_, j) => { output[j] += error * pass.h[1][j]; });
    into[1].b[0] += error;
  }
  output.forEach((v, j) => { into[1].w[0][j] += v; });
  // The mistake: the error goes back through output weights that have already taken their step.
  const through = bug.when === "after" ? net[1].w[0] : net[1].w[0].map((w, j) => w - rate * output[j]);
  for (const { sample, pass, error } of passes) {
    pass.z[0].forEach((z, j) => {
      const factor = bug.through === "slope" ? (z > 0 ? 1 : 0) : bug.through === "nothing" ? 1 : pass.h[1][j];
      const reaching = error * through[j] * factor;
      into[0].w[j][0] += reaching * sample.x[0];
      into[0].b[j] += reaching;
    });
  }
}

/** The slopes one backward pass gives on a mini-batch, starting from zero. */
export function slopesOf(net: Net, rows: Sample[], bug: Bug, rate: number): Net {
  const found = zeros(net);
  accumulate(net, rows, bug, rate, found);
  return found;
}

const flat = (net: Net) => net.flatMap((layer) => [...layer.w.flat(), ...layer.b]);

/** The slopes measured by moving each number of the network a little to each side. */
function measuredAll(net: Net, rows: Sample[]): number[] {
  const next = copy(net);
  const out: number[] = [];
  const probe = (list: number[], k: number) => {
    const kept = list[k];
    list[k] = kept + NUDGE;
    const up = meanSquare(next, rows);
    list[k] = kept - NUDGE;
    const down = meanSquare(next, rows);
    list[k] = kept;
    out.push((up - down) / (2 * NUDGE));
  };
  for (const layer of next) {
    for (const row of layer.w) row.forEach((_, i) => probe(row, i));
    layer.b.forEach((_, j) => probe(layer.b, j));
  }
  return out;
}

/** The widest difference between slopes found and slopes measured, as a share of the largest measured. */
export function gap(net: Net, rows: Sample[], found: Net): number {
  const truth = measuredAll(net, rows);
  const mine = flat(found);
  return Math.max(...mine.map((v, i) => Math.abs(v - truth[i]))) / Math.max(...truth.map(Math.abs));
}

export const BATCH = 8;
export const EPOCHS = 100;
export const LATE = 10;

export type Run = {
  /** The mean loss at the start, then after each epoch. */
  losses: number[];
  /** The mean of the last LATE epochs. */
  late: number;
  /** The gap between the slopes used and those measured, on the second mini-batch. */
  check: number;
};

/** Gradient descent on shuffled mini-batches, with the backward pass as written. */
export function learn(bug: Bug, rate: number, seed: number): Run {
  const net = start(seed);
  const rng = createRng(seed + 1000);
  const order = POINTS.map((_, i) => i);
  const slopes = zeros(net);
  const empty = () => {
    for (const layer of slopes) {
      for (const row of layer.w) row.fill(0);
      layer.b.fill(0);
    }
  };
  const losses = [meanSquare(net, POINTS)];
  let check = NaN;
  let steps = 0;
  for (let epoch = 0; epoch < EPOCHS; epoch++) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    if (bug.reset === "epoch") empty();
    for (let first = 0; first < order.length; first += BATCH) {
      const rows = order.slice(first, first + BATCH).map((i) => POINTS[i]);
      if (bug.reset === "batch") empty();
      accumulate(net, rows, bug, rate, slopes);
      if (steps === 1) check = gap(net, rows, slopes);
      for (let l = 0; l < net.length; l++) {
        const { w, b } = net[l];
        for (let j = 0; j < b.length; j++) {
          b[j] -= rate * slopes[l].b[j];
          for (let i = 0; i < w[j].length; i++) w[j][i] -= rate * slopes[l].w[j][i];
        }
      }
      steps += 1;
    }
    losses.push(meanSquare(net, POINTS));
  }
  return { losses, late: losses.slice(-LATE).reduce((a, b) => a + b, 0) / LATE, check };
}

const walked = new Map<string, Run>();

/** `learn`, walked once for each setting. */
export function outcome(bug: Bug, rate: number, seed: number): Run {
  const key = [bug.through, bug.when, bug.reset, rate, seed].join(" ");
  let found = walked.get(key);
  if (!found) walked.set(key, (found = learn(bug, rate, seed)));
  return found;
}

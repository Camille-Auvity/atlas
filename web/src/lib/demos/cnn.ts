import { createRng, gaussian } from "../rng";
import { tr } from "../i18n";
import { dmath } from "../dmath";

// A small convolutional network, trained by backpropagation with Adam: layers of filters followed by
// a ReLU and possibly a max pooling of 2 × 2, then one maximum per map (or per half of a map, or every
// cell as it is), and a linear layer with a softmax. A filter as large as the image is a layer linked to every pixel, so the
// same code also trains the dense network it is compared with.

export type Image = number[][];
export type Example = { image: Image; label: number };
export type Block = { filters: number; size: number; pool: boolean };
export type Shape = { side: number; blocks: Block[]; gather: "whole" | "halves" | "cells"; classes: number };
export type Cnn = Shape & { params: Float64Array };

/** Where the weights of each layer start in the one list of parameters, and the sides of its maps. */
function layout({ side, blocks, gather, classes }: Shape) {
  let [at, inputs, wide] = [0, 1, side];
  const layers = blocks.map(({ filters, size, pool }) => {
    const made = wide - size + 1;
    const layer = { filters, size, pool, inputs, wide, made, out: pool ? Math.floor(made / 2) : made, w: at, b: at + filters * inputs * size * size };
    at = layer.b + filters;
    [inputs, wide] = [filters, layer.out];
    return layer;
  });
  // The parts of a last map that each give one feature: the whole of it, its two halves, or its cells.
  const regions = gather === "cells" ? wide * wide : gather === "halves" ? 2 : 1;
  const features = inputs * regions;
  const v = at;
  const c = v + classes * features;
  return { layers, regions, features, v, c, length: c + classes };
}

export const parameterCount = (shape: Shape): number => layout(shape).length;

/** Random starting weights (He scaling), biases at nothing. */
export function init(shape: Shape, seed: number): Cnn {
  const rng = createRng(seed);
  const plan = layout(shape);
  const params = new Float64Array(plan.length);
  for (const l of plan.layers) {
    const spread = Math.sqrt(2 / (l.inputs * l.size * l.size));
    for (let i = l.w; i < l.b; i++) params[i] = spread * gaussian(rng);
  }
  for (let i = plan.v; i < plan.c; i++) params[i] = Math.sqrt(1 / plan.features) * gaussian(rng);
  return { ...shape, params };
}

type Trace = {
  /** Per layer, the maps that enter it. */
  entering: Float64Array[][];
  /** Per layer, its sums, its maps after the ReLU, and for each pooled cell the cell kept. */
  sums: Float64Array[][];
  active: Float64Array[][];
  kept: Int32Array[][];
  /** The maps that leave the last layer, the features taken from them and the cell each comes from. */
  last: Float64Array[];
  features: number[];
  from: number[];
  probabilities: number[];
};

function run(cnn: Cnn, image: Image): Trace {
  const plan = layout(cnn);
  const p = cnn.params;
  let maps: Float64Array[] = [Float64Array.from(image.flat())];
  const trace: Trace = { entering: [], sums: [], active: [], kept: [], last: [], features: [], from: [], probabilities: [] };
  for (const l of plan.layers) {
    trace.entering.push(maps);
    const sums: Float64Array[] = [], active: Float64Array[] = [], kept: Int32Array[] = [], out: Float64Array[] = [];
    for (let f = 0; f < l.filters; f++) {
      const z = new Float64Array(l.made * l.made).fill(p[l.b + f]);
      for (let c = 0; c < l.inputs; c++) {
        const input = maps[c];
        const start = l.w + (f * l.inputs + c) * l.size * l.size;
        for (let a = 0; a < l.size; a++) for (let b = 0; b < l.size; b++) {
          const w = p[start + a * l.size + b];
          for (let i = 0; i < l.made; i++) for (let j = 0; j < l.made; j++) z[i * l.made + j] += w * input[(i + a) * l.wide + j + b];
        }
      }
      const h = z.map((v) => Math.max(0, v));
      sums.push(z);
      active.push(h);
      if (!l.pool) { out.push(h); kept.push(new Int32Array(0)); continue; }
      const small = new Float64Array(l.out * l.out);
      const where = new Int32Array(l.out * l.out);
      for (let i = 0; i < l.out; i++) for (let j = 0; j < l.out; j++) {
        let best = 2 * i * l.made + 2 * j;
        for (const at of [best + 1, best + l.made, best + l.made + 1]) if (h[at] > h[best]) best = at;
        small[i * l.out + j] = h[best];
        where[i * l.out + j] = best;
      }
      out.push(small);
      kept.push(where);
    }
    trace.sums.push(sums);
    trace.active.push(active);
    trace.kept.push(kept);
    maps = out;
  }
  trace.last = maps;
  const wide = plan.layers[plan.layers.length - 1].out;
  const cells = cnn.gather === "cells";
  for (const map of maps) for (let r = 0; r < plan.regions; r++) {
    const [low, high] = cells ? [r, r + 1] : [Math.floor((r * wide) / plan.regions) * wide, Math.floor(((r + 1) * wide) / plan.regions) * wide];
    let best = low;
    for (let i = low + 1; i < high; i++) if (map[i] > map[best]) best = i;
    trace.features.push(map[best]);
    trace.from.push(best);
  }
  const scores = Array.from({ length: cnn.classes }, (_, k) => trace.features.reduce((t, x, i) => t + p[plan.v + k * plan.features + i] * x, p[plan.c + k]));
  const top = Math.max(...scores);
  const exps = scores.map((s) => dmath.exp(s - top));
  const total = exps.reduce((a, b) => a + b, 0);
  trace.probabilities = exps.map((e) => e / total);
  return trace;
}

const square = (flat: Float64Array, side: number): Image => Array.from({ length: side }, (_, r) => Array.from(flat.subarray(r * side, (r + 1) * side)));

export type Seen = {
  /** Per layer, one map per filter, after the ReLU. */
  maps: Image[][];
  features: number[];
  /** The cell of its map each feature comes from. */
  peaks: [number, number][];
  probabilities: number[];
};

export function look(cnn: Cnn, image: Image): Seen {
  const plan = layout(cnn);
  const trace = run(cnn, image);
  const wide = plan.layers[plan.layers.length - 1].out;
  return {
    maps: trace.active.map((maps, i) => maps.map((m) => square(m, plan.layers[i].made))),
    features: trace.features,
    peaks: trace.from.map((at) => [Math.floor(at / wide), at % wide]),
    probabilities: trace.probabilities,
  };
}

/** The last layer: for each class, one weight per feature, and a bias. */
export function linksOf(cnn: Cnn): { weights: Float64Array[]; biases: number[] } {
  const { v, c, features } = layout(cnn);
  return {
    weights: Array.from({ length: cnn.classes }, (_, k) => cnn.params.slice(v + k * features, v + (k + 1) * features) as Float64Array),
    biases: Array.from({ length: cnn.classes }, (_, k) => cnn.params[c + k]),
  };
}

/** The filters of the first layer, as grids. */
export function filtersOf(cnn: Cnn): Image[] {
  const [l] = layout(cnn).layers;
  return Array.from({ length: l.filters }, (_, f) => square(cnn.params.subarray(l.w + f * l.size * l.size, l.w + (f + 1) * l.size * l.size) as Float64Array, l.size));
}

/** The log-loss of one example and its slope along every parameter, added to `grad`. */
export function gradient(cnn: Cnn, { image, label }: Example, grad: Float64Array = new Float64Array(cnn.params.length)): { loss: number; grad: Float64Array } {
  const plan = layout(cnn);
  const p = cnn.params;
  const trace = run(cnn, image);
  const off = trace.probabilities.map((q, k) => q - (k === label ? 1 : 0));
  const back = new Array<number>(plan.features).fill(0);
  off.forEach((d, k) => {
    grad[plan.c + k] += d;
    for (let i = 0; i < plan.features; i++) {
      grad[plan.v + k * plan.features + i] += d * trace.features[i];
      back[i] += d * p[plan.v + k * plan.features + i];
    }
  });
  let slopes = trace.last.map((m) => new Float64Array(m.length));
  trace.from.forEach((at, i) => { slopes[Math.floor(i / plan.regions)][at] += back[i]; });
  for (let n = plan.layers.length - 1; n >= 0; n--) {
    const l = plan.layers[n];
    const below = trace.entering[n].map((m) => new Float64Array(m.length));
    for (let f = 0; f < l.filters; f++) {
      let made = slopes[f];
      if (l.pool) {
        made = new Float64Array(l.made * l.made);
        trace.kept[n][f].forEach((at, cell) => { made[at] += slopes[f][cell]; });
      }
      for (let i = 0; i < l.made; i++) for (let j = 0; j < l.made; j++) {
        const d = made[i * l.made + j];
        // Only the cells that were kept, and lit, pass a slope down.
        if (d === 0 || trace.sums[n][f][i * l.made + j] <= 0) continue;
        grad[l.b + f] += d;
        for (let c = 0; c < l.inputs; c++) {
          const start = l.w + (f * l.inputs + c) * l.size * l.size;
          for (let a = 0; a < l.size; a++) for (let b = 0; b < l.size; b++) {
            const at = (i + a) * l.wide + j + b;
            grad[start + a * l.size + b] += d * trace.entering[n][c][at];
            below[c][at] += d * p[start + a * l.size + b];
          }
        }
      }
    }
    slopes = below;
  }
  return { loss: -dmath.log(Math.max(1e-12, trace.probabilities[label])), grad };
}

export type Trainer = {
  /** The network as it stands; it changes with every step. */
  net: Cnn;
  /** Examples shown so far, and how many there will be. */
  seen: number;
  total: number;
  /** Learns from one more batch; false once every pass is done. */
  step: () => boolean;
};

type Learning = { epochs: number; seed: number; rate?: number; batch?: number };

/** Backpropagation with Adam, one batch at a time, so that a page can stay alive between two. */
export function trainer(start: Cnn, data: Example[], { epochs, seed, rate = 0.02, batch = 10 }: Learning): Trainer {
  const rng = createRng(seed);
  const net: Cnn = { ...start, params: start.params.slice() };
  const size = net.params.length;
  const [first, second] = [new Float64Array(size), new Float64Array(size)];
  const order = data.map((_, i) => i);
  let [t, from] = [0, 0];
  const self: Trainer = {
    net,
    seen: 0,
    total: epochs * data.length,
    step() {
      if (self.seen >= self.total) return false;
      if (from === 0) {
        for (let i = order.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          [order[i], order[j]] = [order[j], order[i]];
        }
      }
      const chosen = order.slice(from, from + batch);
      const grad = new Float64Array(size);
      for (const i of chosen) gradient(net, data[i], grad);
      t++;
      for (let k = 0; k < size; k++) {
        const g = grad[k] / chosen.length;
        first[k] = 0.9 * first[k] + 0.1 * g;
        second[k] = 0.999 * second[k] + 0.001 * g * g;
        net.params[k] -= (rate * (first[k] / (1 - dmath.pow(0.9, t)))) / (Math.sqrt(second[k] / (1 - dmath.pow(0.999, t))) + 1e-8);
      }
      self.seen += chosen.length;
      from = (from + chosen.length) % data.length;
      return true;
    },
  };
  return self;
}

/** The network after each pass over the examples, the one it started as first. */
export function train(start: Cnn, data: Example[], options: Learning): Cnn[] {
  const learning = trainer(start, data, options);
  const steps = [start];
  while (learning.step()) {
    if (learning.seen % data.length === 0) steps.push({ ...learning.net, params: learning.net.params.slice() });
  }
  return steps;
}

export const answerOf = (probabilities: number[]): number => probabilities.indexOf(Math.max(...probabilities));
export const accuracy = (cnn: Cnn, data: Example[]): number => data.filter((d) => answerOf(run(cnn, d.image).probabilities) === d.label).length / data.length;

/** The largest of each block of 2 × 2. */
export const pooled = (map: Image): Image =>
  Array.from({ length: Math.floor(map.length / 2) }, (_, r) => Array.from({ length: Math.floor(map[0].length / 2) }, (_, c) => Math.max(map[2 * r][2 * c], map[2 * r][2 * c + 1], map[2 * r + 1][2 * c], map[2 * r + 1][2 * c + 1])));

/** Side of the square of the image that one cell of the last map depends on. */
export function fieldOfView(blocks: { size: number; pool: boolean }[]): number {
  let [view, jump] = [1, 1];
  for (const { size, pool } of blocks) {
    view += (size - 1) * jump;
    if (pool) { view += jump; jump *= 2; }
  }
  return view;
}

/** An upright bar, a flat bar and a slanted one, of three cells each. */
export const SHAPES3: Image[] = [
  [[0, 1, 0], [0, 1, 0], [0, 1, 0]],
  [[0, 0, 0], [1, 1, 1], [0, 0, 0]],
  [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
];
export const NAMES = [tr("barre debout", "upright bar"), tr("barre couchée", "flat bar"), tr("barre penchée", "slanted bar")];

export function place(side: number, shape: Image, row: number, column: number): Image {
  return Array.from({ length: side }, (_, r) => Array.from({ length: side }, (_, c) => shape[r - row]?.[c - column] ?? 0));
}

const NOISE = 0.15;
const speckle = (image: Image, rng: () => number): Image => image.map((row) => row.map((v) => v + NOISE * gaussian(rng)));
const between = (rng: () => number, low: number, high: number) => low + Math.floor(rng() * (high - low + 1));

/** Noisy images of one of the three bars, its corner drawn between the bounds given. */
export function shapes(seed: number, n: number, { side = 10, rows = [0, side - 3], columns = [0, side - 3] }: { side?: number; rows?: number[]; columns?: number[] } = {}): Example[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, (_, i) => ({ label: i % 3, image: speckle(place(side, SHAPES3[i % 3], between(rng, rows[0], rows[1]), between(rng, columns[0], columns[1])), rng) }));
}

/** One bar, high (class 0) or low (class 1) in an image of twelve. */
export function highOrLow(seed: number, n: number): Example[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, (_, i) => {
    const label = i % 2;
    // At least two cases from the edges: nearer, a bar would be met by fewer windows of three, which
    // would tell its height by the back door.
    const row = label === 0 ? between(rng, 2, 3) : between(rng, 6, 7);
    return { label, image: speckle(place(12, SHAPES3[between(rng, 0, 2)], row, between(rng, 2, 7)), rng) };
  });
}

/** Two upright bars side by side in an image of twelve: two cases apart (class 0) or five (class 1). */
export function nearOrFar(seed: number, n: number): Example[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, (_, i) => {
    const label = i % 2;
    const gap = label === 0 ? 3 : 6;
    const [row, column] = [between(rng, 0, 9), between(rng, 1, 10 - gap)];
    const image = Array.from({ length: 12 }, (_, r) => Array.from({ length: 12 }, (_, c) => (r >= row && r < row + 3 && (c === column || c === column + gap) ? 1 : 0)));
    return { label, image: speckle(image, rng) };
  });
}

import { accuracy, init, linksOf, look, trainer, type Cnn, type Example, type Image, type Seen, type Shape } from "./cnn";
import { tr } from "../i18n";
import { dmath } from "../dmath";

// Handwritten digits from MNIST (see public/data/mnist.LICENSE.txt), and the
// network that learns to name them, in the browser.

export const SIDE = 28;
const PIXELS = SIDE * SIDE;

export type Digits = { train: Example[]; test: Example[] };

/** The bytes of the file, unpacked; some servers already unpack them on the way. */
export async function unpack(bytes: Uint8Array): Promise<Uint8Array> {
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  const stream = new Response(bytes as BodyInit).body!.pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** The digits, from the layout written by scripts/export_mnist.py. */
export function parseDigits(bytes: Uint8Array): Digits {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const [learnt, held] = [view.getUint32(0, true), view.getUint32(4, true)];
  const total = learnt + held;
  if (bytes.length !== 8 + total * (1 + PIXELS)) throw new Error(tr("Le fichier des chiffres est incomplet.", "The digits file is incomplete."));
  const example = (i: number): Example => {
    const from = 8 + total + i * PIXELS;
    const image: Image = Array.from({ length: SIDE }, (_, r) => Array.from(bytes.subarray(from + r * SIDE, from + (r + 1) * SIDE), (v) => v / 255));
    return { image, label: bytes[8 + i] };
  };
  return {
    train: Array.from({ length: learnt }, (_, i) => example(i)),
    test: Array.from({ length: held }, (_, i) => example(learnt + i)),
  };
}

/** Two layers of filters of 5 × 5, each followed by a pooling, and every cell of the last maps linked to the ten digits. */
export const SHAPE: Shape = { side: SIDE, blocks: [{ filters: 6, size: 5, pool: true }, { filters: 12, size: 5, pool: true }], gather: "cells", classes: 10 };
export const PASSES = 3;
const SEED = 1;
const LEARNING = { epochs: PASSES, seed: SEED, rate: 0.005, batch: 20 };
/** The numbers of images seen at which the network is kept and tried, before the last one. */
const MARKS = [100, 200, 500, 1000, 2000, 3000, 5000, 7500, 10000];
/** Images tried in one step: a trial is spread over several, so that the page stays alive. */
const SLICE = 50;

// ——— What can be done to an image ———

const picture = (at: (r: number, c: number) => number): Image => Array.from({ length: SIDE }, (_, r) => Array.from({ length: SIDE }, (_, c) => at(r, c)));

export const inkOf = (image: Image): number => image.reduce((t, row) => row.reduce((u, v) => u + v, t), 0);

/** The image pushed down and to the right; what leaves it is lost. */
export const moved = (image: Image, down: number, right: number): Image => picture((r, c) => image[r - down]?.[c - right] ?? 0);

export const inverted = (image: Image): Image => image.map((row) => row.map((v) => 1 - v));

export const contrasted = (image: Image): Image => image.map((row) => row.map((v) => (v > 0.5 ? 1 : 0)));

/** Every cell takes the strongest ink around it. */
export const thickened = (image: Image): Image => picture((r, c) => {
  let most = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) most = Math.max(most, image[r + i]?.[c + j] ?? 0);
  return most;
});

function weight(image: Image): { mass: number; down: number; across: number } {
  let [mass, down, across] = [0, 0, 0];
  for (let r = 0; r < SIDE; r++) for (let c = 0; c < SIDE; c++) {
    const v = image[r][c];
    mass += v;
    down += v * (r + 0.5);
    across += v * (c + 0.5);
  }
  return { mass, down: mass ? down / mass : SIDE / 2, across: mass ? across / mass : SIDE / 2 };
}

/** The image moved by whole cells until its centre of mass is in the middle, as in MNIST. */
export function recentred(image: Image): Image {
  const at = weight(image);
  return moved(image, Math.round(SIDE / 2 - at.down), Math.round(SIDE / 2 - at.across));
}

// ——— From a drawing to an image ———

/** A point of the drawing square, whose sides run from 0 to 1: across, then down. */
export type Point = [number, number];
export type Stroke = Point[];

/** The side, in cells, of the box a digit of MNIST is fitted into. */
const BOX = 20;
/** Half the width of the pen, in cells: chosen so that it leaves about as much ink as the hands of MNIST. */
const PEN = 1.25;
/** Under this size, in sides of the square, a drawing is not enlarged to fill the box: a dot stays a dot. */
const SMALLEST = 0.15;

/** Strokes given in cells, inked on the grid: full under the pen, fading over one cell at its edge. */
function raster(strokes: Stroke[]): Image {
  const image = picture(() => 0);
  for (const stroke of strokes) {
    for (let k = 0; k < Math.max(1, stroke.length - 1); k++) {
      const [ax, ay] = stroke[k];
      const [bx, by] = stroke[k + 1] ?? stroke[k];
      const [dx, dy] = [bx - ax, by - ay];
      const long = dx * dx + dy * dy;
      const reach = PEN + 1;
      const [top, bottom] = [Math.max(0, Math.floor(Math.min(ay, by) - reach)), Math.min(SIDE - 1, Math.ceil(Math.max(ay, by) + reach))];
      const [left, right] = [Math.max(0, Math.floor(Math.min(ax, bx) - reach)), Math.min(SIDE - 1, Math.ceil(Math.max(ax, bx) + reach))];
      for (let r = top; r <= bottom; r++) for (let c = left; c <= right; c++) {
        const [px, py] = [c + 0.5 - ax, r + 0.5 - ay];
        const along = long ? Math.max(0, Math.min(1, (px * dx + py * dy) / long)) : 0;
        const away = dmath.hypot(px - along * dx, py - along * dy);
        const v = Math.max(0, Math.min(1, PEN + 0.5 - away));
        if (v > image[r][c]) image[r][c] = v;
      }
    }
  }
  return image;
}

/**
 * The image the network receives, prepared as the digits of MNIST were: the drawing is fitted into a
 * box of 20 cells, then placed so that its centre of mass is in the middle of the 28. Nothing if
 * nothing is drawn.
 */
export function drawn(strokes: Stroke[]): Image | null {
  const points = strokes.flat();
  if (points.length === 0) return null;
  const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = (BOX - 2 * PEN) / Math.max(SMALLEST, right - left, bottom - top);
  const placed = (down: number, across: number) => strokes.map((stroke) => stroke.map(([x, y]): Point => [
    (x - (left + right) / 2) * scale + SIDE / 2 + across,
    (y - (top + bottom) / 2) * scale + SIDE / 2 + down,
  ]));
  const at = weight(raster(placed(0, 0)));
  return raster(placed(SIDE / 2 - at.down, SIDE / 2 - at.across));
}

// ——— Reading an image ———

export type Weighed = Seen & {
  /** The two most probable digits. */
  first: number;
  second: number;
  /** What each map of the last layer brings to the score of the first over that of the second. */
  votes: number[];
  /** What the biases bring to it, whatever the image. */
  leaning: number;
  /** The score of the first minus that of the second. */
  lead: number;
};

export function weigh(net: Cnn, image: Image): Weighed {
  const seen = look(net, image);
  const [first, second] = seen.probabilities.map((p, digit) => [p, digit]).sort((a, b) => b[0] - a[0]).map((pair) => pair[1]);
  const { weights, biases } = linksOf(net);
  const maps = SHAPE.blocks[SHAPE.blocks.length - 1].filters;
  const cells = seen.features.length / maps;
  const votes = Array.from({ length: maps }, (_, m) => {
    let total = 0;
    for (let i = m * cells; i < (m + 1) * cells; i++) total += (weights[first][i] - weights[second][i]) * seen.features[i];
    return total;
  });
  const leaning = biases[first] - biases[second];
  return { ...seen, first, second, votes, leaning, lead: votes.reduce((t, v) => t + v, leaning) };
}

// ——— Learning, a little at a time ———

export type Snapshot = { seen: number; net: Cnn; accuracy: number };

export type Course = {
  data: Digits;
  /** The network as it stands; it changes with every step. */
  net: Cnn;
  /** The network kept at each mark reached, with its share of right answers on the images never shown. */
  snapshots: Snapshot[];
  seen: number;
  total: number;
  done: boolean;
  /** One small piece of work: a batch learnt, or a slice of a trial. */
  step: () => void;
  finish: () => void;
};

export function course(data: Digits): Course {
  const learning = trainer(init(SHAPE, SEED), data.train, LEARNING);
  const marks = [...MARKS.filter((m) => m < learning.total), learning.total];
  const copy = (): Cnn => ({ ...learning.net, params: learning.net.params.slice() });
  const start = copy();
  /** The trial under way: the network kept, the images tried and those named right. */
  let trial: { seen: number; net: Cnn; tried: number; right: number } | null = null;
  const self: Course = {
    data,
    net: learning.net,
    snapshots: [{ seen: 0, net: start, accuracy: accuracy(start, data.test) }],
    seen: 0,
    total: learning.total,
    done: false,
    step() {
      if (trial) {
        const slice = data.test.slice(trial.tried, trial.tried + SLICE);
        trial.right += Math.round(accuracy(trial.net, slice) * slice.length);
        trial.tried += slice.length;
        if (trial.tried >= data.test.length) {
          self.snapshots.push({ seen: trial.seen, net: trial.net, accuracy: trial.right / trial.tried });
          trial = null;
          self.done = self.snapshots.length === marks.length + 1;
        }
        return;
      }
      if (!learning.step()) return;
      self.seen = learning.seen;
      // The marks are passed one by one; a batch never jumps over two of them.
      const next = marks[self.snapshots.length - 1];
      if (self.seen >= next) trial = { seen: next, net: copy(), tried: 0, right: 0 };
    },
    finish() {
      while (!self.done) self.step();
    },
  };
  return self;
}

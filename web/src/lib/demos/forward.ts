import { createRng, gaussian } from "../rng";
import { COURSE_NET, COURSE_SAMPLE, forward, initNet, lossOf, type Activation, type Net, type Sample } from "./net";
import { dmath } from "../dmath";

// The forward pass, as in Session 5: computing the answer from the observation,
// layer after layer. Weighted sums, then the ReLU on the hidden layers; the
// output stays a plain weighted sum.

export type Neuron = { z: number; h: number };

/** The 2–2–1 network worked by hand in the course, for any observation; the target stays that of the slide. */
export function courseSteps(x: number[]): { hidden: Neuron[]; output: number; loss: number } {
  const pass = forward(COURSE_NET, x);
  return {
    hidden: pass.z[0].map((z, j) => ({ z, h: pass.h[1][j] })),
    output: pass.output,
    loss: lossOf(pass.output, COURSE_SAMPLE.y, "regression"),
  };
}

const thousandth = (v: number) => Math.round(v * 1000) / 1000;

/** Four clumps in the corners: the class 1 where the two variables share their sign. */
export function corners(seed = 1, per = 10): Sample[] {
  const rng = createRng(seed);
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([a, b]) => Array.from({ length: per }, () => ({
    x: [thousandth(a * (0.45 + 0.3 * rng())), thousandth(b * (0.45 + 0.3 * rng()))],
    y: a * b > 0 ? 1 : 0,
  })));
}

/** A network set by hand for the corners: h1 = max(0, x1 + x2), h2 = max(0, −x1 − x2), answer h1 + h2 − t. */
export const cutAt = (t: number): Net => [{ w: [[1, 1], [-1, -1]], b: [0, 0] }, { w: [[1, 1]], b: [-t] }];
export const CORNERS_NET = cutAt(0.6);

/** The outputs of the first hidden layer. */
export const hiddenOf = (net: Net, x: number[]): number[] => forward(net, x).h[1];

/** For classes marked one and nothing: the observations the sign of the answer gets wrong. */
export const wrongOn = (net: Net, data: Sample[], activation: Activation = "relu"): number[] =>
  data.flatMap(({ x, y }, i) => ((forward(net, x, activation).output > 0 ? 1 : 0) === y ? [] : [i]));

/** A network of random weights with two inputs and hidden layers of four neurons. */
export const randomDeep = (layers: number, seed = 5): Net => initNet(2, Array<number>(layers).fill(4), seed);

export const GRID = 96;

/**
 * The pieces of the square from −1 to 1 on which the same hidden neurons are on:
 * within each, the network is one straight formula. Read on a grid, row after
 * row from the top; `piece` numbers them, `value` is the answer in each cell.
 */
export function linearPieces(net: Net, activation: Activation): { count: number; piece: number[]; value: number[] } {
  const known = new Map<string, number>();
  const piece: number[] = [];
  const value: number[] = [];
  for (let row = 0; row < GRID; row++) {
    for (let column = 0; column < GRID; column++) {
      const pass = forward(net, [-1 + (2 * column + 1) / GRID, 1 - (2 * row + 1) / GRID], activation);
      const pattern = activation === "none" ? "" : pass.z.slice(0, -1).map((layer) => layer.map((z) => (z > 0 ? "1" : "0")).join("")).join("");
      let id = known.get(pattern);
      if (id === undefined) known.set(pattern, (id = known.size));
      piece.push(id);
      value.push(pass.output);
    }
  }
  return { count: known.size, piece, value };
}

/** A network set by hand for y = |x| − 0.5. */
export const VEE_NET: Net = [{ w: [[1], [-1]], b: [0, 0] }, { w: [[1, 1]], b: [-0.5] }];

export function vee(seed = 1, n = 40): Sample[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => {
    const x = thousandth(3 * rng() - 1.5);
    return { x: [x], y: thousandth(Math.abs(x) - 0.5 + 0.02 * gaussian(rng)) };
  });
}

export type Final = "relu" | "sigmoid" | "none";
export const apply = (g: Final, z: number): number => (g === "relu" ? Math.max(0, z) : g === "sigmoid" ? 1 / (1 + dmath.exp(-z)) : z);

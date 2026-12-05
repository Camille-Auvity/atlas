import { describe, expect, test, vi } from "vitest";
import { backward, COURSE_NET, zeros } from "./net";
import {
  constantLoss, cost, gap, learn, lossAt, measured, moved, outcome, POINTS, read, RIGHT, slopesOf, start, walk, WEIGHTS, type Bug,
} from "./backprop";

const X = [1, 2];
const Y = 2;

describe("the backward pass of the course, step by step", () => {
  test("the numbers of the slides: the answer, the error, what reaches each hidden neuron", () => {
    const w = walk(COURSE_NET, X, Y);
    expect(w.z).toEqual([-0.5, 1]);
    expect(w.h).toEqual([0, 1]);
    expect(w.output).toBe(2.5);
    expect(w.loss).toBe(0.125);
    expect(w.error).toBe(0.5);
    expect(w.reaching).toEqual([0, 1]);
    expect(w.slope).toEqual({ w11: 0, w12: 0, w21: 1, w22: 2, b1: 0, b2: 1, v1: 0, v2: 0.5, c: 0.5 });
  });

  test("every slope is the one measured by moving its weight a little", () => {
    expect(WEIGHTS).toHaveLength(9);
    for (const [x1, x2, y] of [[1, 2, 2], [-1.5, 0.5, 0], [2, -1, 1]]) {
      const w = walk(COURSE_NET, [x1, x2], y);
      for (const name of WEIGHTS) expect(measured(COURSE_NET, [x1, x2], y, name), `${name} ${x1}`).toBeCloseTo(w.slope[name], 6);
    }
  });

  test("moving one weight changes that weight alone", () => {
    const net = moved(COURSE_NET, "w21", 0.5);
    expect(read(net, "w21")).toBe(1.5);
    for (const name of WEIGHTS.filter((n) => n !== "w21")) expect(read(net, name)).toBe(read(COURSE_NET, name));
    expect(read(COURSE_NET, "w21")).toBe(1);
    expect(lossAt(COURSE_NET, X, Y)).toBe(0.125);
  });

  test("where a hidden sum is exactly zero, the measure falls between the two sides", () => {
    const corner = moved(COURSE_NET, "b1", 0.5);
    const w = walk(corner, X, Y);
    expect(w.z[0]).toBe(0);
    expect(w.slope.b1).toBe(0);
    expect(measured(corner, X, Y, "b1")).toBeCloseTo(0.25, 5);
  });
});

describe("what the slopes cost", () => {
  test("one multiplication per weight going forward, less than two such passes coming back", () => {
    expect(cost(20, 2, 1)).toEqual({ parameters: 45, forward: 42, backward: 46, oneByOne: 46 * 42 });
    for (const width of [2, 8, 32, 128, 512]) {
      for (const depth of [1, 2, 4, 8]) {
        const c = cost(20, width, depth);
        expect(c.backward, `${width} ${depth}`).toBeGreaterThan(c.forward);
        expect(c.backward, `${width} ${depth}`).toBeLessThan(2 * c.forward);
        expect(c.oneByOne).toBe((c.parameters + 1) * c.forward);
      }
    }
  });
});

const WRONG: [string, Bug][] = [
  ["g′ forgotten", { ...RIGHT, through: "nothing" }],
  ["g in place of g′", { ...RIGHT, through: "value" }],
  ["output weights corrected too early", { ...RIGHT, when: "early" }],
  ["slopes emptied once an epoch", { ...RIGHT, reset: "epoch" }],
  ["slopes never emptied", { ...RIGHT, reset: "never" }],
];

describe("a backward pass written by hand, and its mistakes", () => {
  test("written right, it gives the slopes of the network of the course demos", () => {
    const net = start(5);
    const rows = POINTS.slice(0, 8);
    const expected = zeros(net);
    for (const sample of rows) backward(net, sample, "regression", expected);
    const found = slopesOf(net, rows, RIGHT, 0.1);
    found.forEach((layer, l) => layer.w.forEach((row, j) => row.forEach((v, i) => expect(v).toBeCloseTo(expected[l].w[j][i] / 8, 12))));
    expect(gap(net, rows, found)).toBeLessThan(1e-6);
  });

  test("the check catches each mistake in one pass", () => {
    const net = start(5);
    const rows = POINTS.slice(0, 8);
    for (const [name, bug] of WRONG.slice(0, 3)) expect(gap(net, rows, slopesOf(net, rows, bug, 0.1)), name).toBeGreaterThan(1e-3);
  });

  test("a training is checked on its second mini-batch, where slopes left over would show", () => {
    expect(learn(RIGHT, 0.1, 5).check).toBeLessThan(1e-6);
    for (const [name, bug] of WRONG) expect(learn(bug, 0.1, 5).check, name).toBeGreaterThan(1e-3);
    const run = learn(RIGHT, 0.1, 5);
    expect(run.losses).toHaveLength(101);
    expect(run.late).toBeCloseTo(run.losses.slice(-10).reduce((a, b) => a + b) / 10, 12);
    expect(run.late).toBeLessThan(constantLoss(POINTS) / 20);
  });

  test("forty points on a vee, and the loss of answering their mean", () => {
    expect(POINTS).toHaveLength(40);
    for (const { x, y } of POINTS) expect(y).toBe(Math.abs(x[0]) - 0.5);
    expect(constantLoss(POINTS)).toBeCloseTo(0.0977, 4);
  });

  test("the same training on every machine", () => {
    const run = () => learn({ ...RIGHT, through: "value" }, 0.1, 2).losses;
    const expected = run();
    try {
      for (const name of ["exp", "log", "cos", "tanh", "pow"] as const) {
        const here = Math[name];
        vi.spyOn(Math, name).mockImplementation((v: number, w?: number) => (here as (a: number, b?: number) => number)(v, w) * (1 + Number.EPSILON));
      }
      expect(run()).toEqual(expected);
    } finally {
      vi.restoreAllMocks();
    }
  });

  test("a training asked for twice is walked once", () => {
    expect(outcome(RIGHT, 0.1, 5)).toBe(outcome({ ...RIGHT }, 0.1, 5));
  });
});

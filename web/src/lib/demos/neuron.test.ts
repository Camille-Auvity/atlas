import { describe, expect, test } from "vitest";
import { activate, chain, gradient, hinge, lossOf, mistakes, offOrigin, output, samples, slopeOf, total, train, type Activation, type Loss, type Neuron, type Sample } from "./neuron";
import { mingled } from "./perceptron";

const pairs: [Loss, Activation][] = [["squared", "identity"], ["squared", "sigmoid"], ["squared", "relu"], ["log", "sigmoid"]];

describe("what a neuron computes", () => {
  test("a weighted sum plus a bias, then a function", () => {
    // The first hidden neuron of the forward pass by hand of Session 5.
    const neuron: Neuron = { w: [0.5, -1], b: 1 };
    expect(total(neuron, [1, 2])).toBe(-0.5);
    expect(output(neuron, [1, 2], "relu")).toBe(0);
    expect(output(neuron, [1, 2], "identity")).toBe(-0.5);
    expect(output(neuron, [1, 2], "sigmoid")).toBeCloseTo(0.3775, 4);
  });

  test("the three functions and their slopes", () => {
    expect(activate("identity", -3)).toBe(-3);
    expect(activate("sigmoid", 0)).toBe(0.5);
    expect(activate("relu", -2)).toBe(0);
    expect(activate("relu", 3)).toBe(3);
    expect(slopeOf("identity", -3)).toBe(1);
    expect(slopeOf("sigmoid", 0)).toBe(0.25);
    expect(slopeOf("relu", -1)).toBe(0);
    expect(slopeOf("relu", 1)).toBe(1);
  });
});

describe("the chain rule", () => {
  test("the slope of the loss along the sum is the one measured by moving the sum a little", () => {
    for (const [loss, g] of pairs) {
      for (const z of [-2.3, 0.4, 1.7]) {
        const h = 1e-6;
        const measured = (lossOf(loss, g, z + h, 1) - lossOf(loss, g, z - h, 1)) / (2 * h);
        const { dLoss, dAct, delta } = chain(loss, g, z, 1);
        expect(delta).toBeCloseTo(measured, 5);
        expect(dLoss * dAct).toBeCloseTo(delta, 10);
      }
    }
  });

  test("a sigmoid that is sure and wrong barely learns under the squared loss, and fully under the log-loss", () => {
    expect(Math.abs(chain("squared", "sigmoid", -8, 1).delta)).toBeLessThan(0.001);
    expect(Math.abs(chain("log", "sigmoid", -8, 1).delta)).toBeGreaterThan(0.999);
    expect(chain("log", "sigmoid", -40, 1).delta).toBeCloseTo(-1, 12);
    expect(Number.isFinite(lossOf("log", "sigmoid", -800, 1))).toBe(true);
  });

  test("the gradient of the weights is the mean of the slope times the input", () => {
    const data: Sample[] = [{ x: [1, 2], y: 1 }, { x: [-1, 0.5], y: 0 }];
    const neuron: Neuron = { w: [0.5, -1], b: 1 };
    const found = gradient(neuron, data, "sigmoid", "log");
    const h = 1e-6;
    const at = (n: Neuron) => gradient(n, data, "sigmoid", "log").loss;
    expect(found.w[1]).toBeCloseTo((at({ w: [0.5, -1 + h], b: 1 }) - at({ w: [0.5, -1 - h], b: 1 })) / (2 * h), 5);
    expect(found.b).toBeCloseTo((at({ w: [0.5, -1], b: 1 + h }) - at({ w: [0.5, -1], b: 1 - h })) / (2 * h), 5);
  });
});

describe("a neuron that learns", () => {
  const data = samples(mingled());
  const start: Neuron = { w: [0, 0], b: 0 };

  test("it keeps every state, the first one included, and the loss goes down with a small step", () => {
    const run = train(data, { start, g: "sigmoid", loss: "log", rate: 0.5, epochs: 40 });
    expect(run.states).toHaveLength(41);
    expect(run.losses).toHaveLength(41);
    expect(run.states[0]).toEqual(start);
    run.losses.slice(1).forEach((v, i) => expect(v).toBeLessThan(run.losses[i]));
  });

  test("trained long enough with the log-loss, it sits where the slope is flat: the logistic regression", () => {
    const run = train(data, { start, g: "sigmoid", loss: "log", rate: 2, epochs: 4000 });
    const flat = gradient(run.states[4000], data, "sigmoid", "log");
    expect(Math.hypot(...flat.w, flat.b)).toBeLessThan(1e-4);
  });

  test("without a bias its constant stays at nothing", () => {
    const run = train(data, { start, g: "sigmoid", loss: "log", rate: 1, epochs: 20, bias: false });
    expect(run.states[20].b).toBe(0);
    expect(run.states[20].w).not.toEqual([0, 0]);
  });

  test("a ReLU neuron that is off on every observation never moves", () => {
    const off: Neuron = { w: [1], b: -3 };
    const run = train(hinge(), { start: off, g: "relu", loss: "squared", rate: 0.5, epochs: 50 });
    expect(run.states[50]).toEqual(off);
    expect(run.losses[50]).toBe(run.losses[0]);
  });

  test("an observation is a mistake when the sum is on the wrong side of nothing", () => {
    const two: Sample[] = [{ x: [1], y: 1 }, { x: [-1], y: 0 }];
    expect(mistakes({ w: [1], b: 0 }, two)).toEqual([]);
    expect(mistakes({ w: [-1], b: 0 }, two)).toEqual([0, 1]);
  });
});

describe("the data of the fiche", () => {
  test("classes labelled with signs become targets of one and nothing", () => {
    expect(samples({ points: [[1, 0], [0, 1]], labels: [1, -1] })).toEqual([{ x: [1, 0], y: 1 }, { x: [0, 1], y: 0 }]);
  });

  test("some classes part along a line that does not go through the origin", () => {
    const data = offOrigin();
    data.forEach(({ x, y }) => expect((x[0] + x[1] - 0.8) * (y === 1 ? 1 : -1)).toBeGreaterThan(0));
    expect(new Set(data.map((d) => d.y))).toEqual(new Set([0, 1]));
  });

  test("a bent target is nothing on one side and rises on the other, up to a little noise", () => {
    const data = hinge();
    data.forEach(({ x, y }) => expect(Math.abs(y - Math.max(0, 1.5 * x[0] + 0.3))).toBeLessThan(0.2));
    expect(hinge()).toEqual(data);
    for (const { x, y } of data) for (const v of [x[0], y]) expect(v).toBe(Math.round(v * 1000) / 1000);
  });
});

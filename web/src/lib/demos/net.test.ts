import { describe, expect, test } from "vitest";
import {
  backward, bends, COURSE_NET, COURSE_SAMPLE, distinctNeurons, forward, gradientStep, initNet, lossOf, meanLoss, parameterCount, predict, train,
  waveSample, zeros, type Net, type Sample,
} from "./net";

describe("the network worked by hand in the course", () => {
  test("forward pass", () => {
    const pass = forward(COURSE_NET, COURSE_SAMPLE.x);
    expect(pass.z[0]).toEqual([-0.5, 1]);
    expect(pass.h[1]).toEqual([0, 1]);
    expect(pass.output).toBe(2.5);
    expect(lossOf(pass.output, COURSE_SAMPLE.y, "regression")).toBe(0.125);
  });

  test("the neuron that is off gets no correction", () => {
    const g = zeros(COURSE_NET);
    backward(COURSE_NET, COURSE_SAMPLE, "regression", g);
    expect(g[1]).toEqual({ w: [[0, 0.5]], b: [0.5] });
    expect(g[0]).toEqual({ w: [[0, 0], [1, 2]], b: [0, 1] });
  });

  test("a small step lowers the loss", () => {
    const next = gradientStep(COURSE_NET, [COURSE_SAMPLE], "regression", 0.05);
    expect(meanLoss(next, [COURSE_SAMPLE], "regression")).toBeLessThan(0.125);
  });
});

test.each(["regression", "classification"] as const)("backpropagation matches finite differences, two layers, %s", (task) => {
  const net = initNet(2, [4, 3], 5);
  const sample: Sample = { x: [0.7, -0.4], y: 1 };
  const g = zeros(net);
  backward(net, sample, task, g);
  const h = 1e-6;
  const nudge = (l: number, j: number, i: number, by: number): Net => {
    const copy: Net = net.map((layer) => ({ w: layer.w.map((row) => [...row]), b: [...layer.b] }));
    copy[l].w[j][i] += by;
    return copy;
  };
  for (const [l, j, i] of [[0, 0, 0], [0, 3, 1], [1, 2, 3], [2, 0, 1]]) {
    const slope = (lossOf(predict(nudge(l, j, i, h), sample.x, task), sample.y, task) - lossOf(predict(nudge(l, j, i, -h), sample.x, task), sample.y, task)) / (2 * h);
    expect(g[l].w[j][i]).toBeCloseTo(slope, 5);
  }
});

describe("training", () => {
  const data = waveSample(3, 60);
  const held = waveSample(903, 150);
  const settings = { hidden: [10], seed: 1, epochs: 500, eta: 0.02 };
  const bent = train(data, held, "regression", { ...settings, keep: [10, 100] });

  test("ten ReLU neurons fit the sine far better than a model without activation", () => {
    const flat = train(data, held, "regression", { ...settings, activation: "none" });
    expect(bent.valid[500]).toBeLessThan(0.03);
    expect(flat.valid[500]).toBeGreaterThan(0.07);
  });

  test("snapshots and losses cover the whole run", () => {
    expect(bent.snapshots.map((s) => s.epoch)).toEqual([0, 10, 100, 500]);
    expect(bent.train).toHaveLength(501);
    expect(parameterCount(bent.net)).toBe(31);
    expect(bends(bent.net)).toHaveLength(10);
  });

  test("the same seed gives the same network, another seed a different one", () => {
    const short = { ...settings, epochs: 30 };
    expect(train(data, held, "regression", short).net).toEqual(train(data, held, "regression", short).net);
    expect(train(data, held, "regression", { ...short, seed: 2 }).net).not.toEqual(train(data, held, "regression", short).net);
  });

  test("equal starting weights keep every neuron identical", () => {
    const same = train(data, held, "regression", { ...settings, hidden: [4], epochs: 100, equal: true });
    expect(distinctNeurons(same.net)).toBe(1);
    expect(distinctNeurons(bent.net)).toBe(10);
  });
});

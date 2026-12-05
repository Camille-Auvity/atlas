import { describe, expect, test, vi } from "vitest";
import { constantLoss, DATA, disc, exp, learn, outcome, silent, slope, slopes, smoothed, start, USUAL, value } from "./activations";

describe("the four functions", () => {
  test("their values, as in the course for sigmoid and ReLU", () => {
    expect(value("sigmoid", 0)).toBe(0.5);
    expect(value("tanh", 0)).toBe(0);
    expect(value("relu", -0.5)).toBe(0);
    expect(value("relu", 2)).toBe(2);
    expect(value("leaky", -0.5)).toBeCloseTo(-0.005, 15);
    expect(value("tanh", 1.3)).toBeCloseTo(Math.tanh(1.3), 14);
    expect(value("sigmoid", -40)).toBeGreaterThan(0);
  });

  test("their slopes are those of their values", () => {
    for (const fn of ["sigmoid", "tanh", "relu", "leaky"] as const) {
      for (const z of [-3, -0.5, 0.7, 4]) {
        const measured = (value(fn, z + 1e-6) - value(fn, z - 1e-6)) / 2e-6;
        expect(slope(fn, z), `${fn} ${z}`).toBeCloseTo(measured, 6);
      }
    }
    expect(slope("sigmoid", 0)).toBe(0.25);
    expect(slope("relu", 0)).toBe(0);
  });

  test("the exponential is the usual one, computed with the four operations only", () => {
    for (let x = -30; x <= 30; x += 0.37) expect(Math.abs(exp(x) / Math.exp(x) - 1), String(x)).toBeLessThan(1e-14);
    expect(exp(0)).toBe(1);
    expect(exp(1000)).toBe(Infinity);
    expect(exp(-1000)).toBe(0);
    expect(exp(NaN)).toBeNaN();
  });
});

describe("a deep network", () => {
  const data = disc();

  test("two hundred points, those inside the circle marked one", () => {
    expect(data).toHaveLength(200);
    for (const { x, y } of data) expect(y).toBe((x[0] ** 2 + x[1] ** 2) / 3 < 2 / Math.PI ? 1 : 0);
    // A network that always answers the share of ones: its loss, and nothing learned.
    expect(constantLoss(data)).toBeCloseTo(0.687, 3);
  });

  test("the layers asked for, eight neurons wide, between two inputs and one output", () => {
    const net = start(3, 1, 5);
    expect(net.map((l) => [l.w.length, l.w[0].length])).toEqual([[8, 2], [8, 8], [8, 8], [1, 8]]);
    expect(start(3, 2, 5)[1].w[0][0]).toBeCloseTo(2 * net[1].w[0][0], 12);
  });

  test("the slopes of the loss are those measured by moving a weight", () => {
    for (const fn of ["sigmoid", "tanh", "relu", "leaky"] as const) {
      const net = start(2, 1, 5);
      const found = slopes(net, data, fn);
      expect(found).toHaveLength(3);
      // The first layer, one weight at a time.
      let squares = 0;
      for (let j = 0; j < 8; j++) {
        for (let i = 0; i < 2; i++) {
          const at = (move: number) => {
            const moved = start(2, 1, 5);
            moved[0].w[j][i] += move;
            return learn(data, { fn, depth: 2, scale: 1, rate: 0, epochs: 0, seed: 5, from: moved }).losses[0];
          };
          squares += ((at(1e-5) - at(-1e-5)) / 2e-5) ** 2;
        }
      }
      expect(found[0], fn).toBeCloseTo(Math.sqrt(squares / 16), 6);
    }
  });

  test("through eight sigmoid layers the slope fades on the way back; through ReLU or tanh it does not", () => {
    const ratio = (fn: "sigmoid" | "tanh" | "relu", scale: number) => {
      const s = slopes(start(8, scale, 5), data, fn);
      return s[0] / s[7];
    };
    expect(ratio("sigmoid", 1)).toBeLessThan(1 / 1000);
    expect(ratio("tanh", 1)).toBeGreaterThan(1 / 10);
    expect(ratio("relu", Math.SQRT2)).toBeGreaterThan(1 / 10);
  });

  test("six sigmoid layers learn nothing in a hundred epochs; tanh and ReLU do", () => {
    const run = (fn: "sigmoid" | "tanh" | "relu") => learn(data, { fn, depth: 6, scale: 1, rate: 0.1, epochs: 100, seed: 5 });
    const flat = run("sigmoid");
    expect(flat.losses).toHaveLength(101);
    expect(flat.losses[100]).toBeGreaterThan(constantLoss(data) - 0.005);
    for (const fn of ["tanh", "relu"] as const) expect(run(fn).right, fn).toBeGreaterThan(0.85);
  }, 30000);

  test("at a step of 0,3, one sigmoid layer learns where two or six do not, whatever the draw", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const at = (depth: number) => outcome("sigmoid", depth, 1, 0.3, seed).right;
      expect(at(1), `1 couche, tirage ${seed}`).toBeGreaterThan(0.75);
      expect(at(2), `2 couches, tirage ${seed}`).toBeLessThan(0.65);
      expect(at(6), `6 couches, tirage ${seed}`).toBeLessThan(0.6);
    }
  }, 30000);

  test("among twenty draws, one leaves a whole layer of ReLU silent", () => {
    const dead = Array.from({ length: 20 }, (_, i) => outcome("relu", 6, USUAL.relu, 0.1, i + 1))
      .filter((o) => o.silent.includes(8));
    expect(dead).toHaveLength(1);
  }, 30000);

  test("the same network on every machine, whatever its exponential gives for the last bit", () => {
    const run = () => (["sigmoid", "tanh"] as const).map((fn) => learn(data, { fn, depth: 3, scale: 1, rate: 0.3, epochs: 5, seed: 2 }).net);
    const expected = run();
    try {
      for (const name of ["exp", "tanh", "log", "cos"] as const) {
        const here = Math[name];
        vi.spyOn(Math, name).mockImplementation((x) => here(x) * (1 + Number.EPSILON));
      }
      expect(run()).toEqual(expected);
    } finally {
      vi.restoreAllMocks();
    }
  });

  test("a neuron is silent when its sum is positive for no point at all", () => {
    const net = start(2, 1, 5);
    expect(silent(net, data)).toHaveLength(2);
    net[1].b[0] = -1000;
    net[1].b[1] = -1000;
    expect(silent(net, data)[1]).toBeGreaterThanOrEqual(2);
  });

  test("a training asked for twice is walked once", () => {
    const first = outcome("relu", 2, USUAL.relu, 0.1, 5);
    expect(outcome("relu", 2, USUAL.relu, 0.1, 5)).toBe(first);
    expect(first.losses).toHaveLength(101);
    expect(first.silent).toHaveLength(2);
    expect(first.right).toBeGreaterThan(0.9);
  });

  test("a curve is read through the mean of its last epochs, shorter at the start", () => {
    expect(smoothed([4, 2, 6, 0, 8, 10, 12], 5)).toEqual([4, 3, 4, 3, 4, 5.2, 7.2]);
    expect(smoothed([1, Infinity, 1], 2)).toEqual([1, Infinity, Infinity]);
  });

  test("how well a network ends is its average over the last ten epochs, which move up and down", () => {
    const run = learn(DATA, { fn: "tanh", depth: 6, scale: 3, rate: 0.1, seed: 5, epochs: 100 });
    expect(run.rights).toHaveLength(101);
    expect(run.rights[100]).toBe(run.right);
    const last = run.rights.slice(-10);
    expect(Math.max(...last) - Math.min(...last)).toBeGreaterThan(0.1);
    expect(outcome("tanh", 6, 3, 0.1, 5).right).toBeCloseTo(last.reduce((a, b) => a + b) / 10, 12);
  });
});

import { describe, expect, test } from "vitest";
import { makeDesign, stochastic } from "./descent";
import { arrival, courseStep, ETAS, latest, noisy, settled, slopeAt, stepper, tuned, tunedBoth, tunedNoise, uneven, valley, walk, away } from "./optimizers";

/** L(θ) = (θ − 3)², from nothing. */
const hand = (kind: "sgd" | "momentum" | "adam", steps: number) => {
  const next = stepper(kind, 0.1, 0.9);
  const path = [0];
  for (let i = 0; i < steps; i++) path.push(next([path[i]], [2 * (path[i] - 3)])[0]);
  return path;
};

describe("one step of each optimiser", () => {
  test("two steps by hand on (θ − 3)²", () => {
    expect(hand("sgd", 2)[1]).toBeCloseTo(0.6, 12);
    expect(hand("sgd", 2)[2]).toBeCloseTo(1.08, 12);
    // The speed of the first step is kept at 0,9 and added to the new slope.
    expect(hand("momentum", 2)[2]).toBeCloseTo(0.6 + 0.1 * (0.9 * 6 + 4.8), 12);
    expect(hand("adam", 2)[1]).toBeCloseTo(0.1, 8);
    expect(hand("adam", 2)[2]).toBeCloseTo(0.1999, 4);
  });

  test("Adam's first step is η on every setting, however steep", () => {
    const [a, b] = stepper("adam", 0.05)([0, 0], [-4000, 0.002]);
    expect(a).toBeCloseTo(0.05, 6);
    expect(b).toBeCloseTo(-0.05, 6);
  });

  test("a momentum that keeps nothing is the plain descent", () => {
    const [plain, kept] = [stepper("sgd", 0.1), stepper("momentum", 0.1, 0)];
    let a = [1, 2], b = [1, 2];
    for (let i = 0; i < 5; i++) {
      a = plain(a, a);
      b = kept(b, b);
    }
    expect(b).toEqual(a);
  });

  test("one step can be given a size of its own", () => {
    expect(stepper("sgd", 0.1)([1], [1], 0.05)[0]).toBeCloseTo(0.95, 12);
    expect(stepper("adam", 0.1)([1], [1], 0.05)[0]).toBeCloseTo(0.95, 6);
  });
});

describe("walking a bowl", () => {
  test("the valley of the course: correlated predictors, started away from the answer", () => {
    const s = valley(0.9);
    expect(s.best).toEqual([1, 0.5]);
    expect(slopeAt(s, s.best)).toEqual([0, 0]);
    expect(slopeAt(s, s.start)).toEqual([2 * (-2.5 + 0.9 * 1.5), 2 * (0.9 * -2.5 + 1.5)]);
    expect(courseStep(0.9)).toBe(0.447);
    expect(courseStep(0.95)).toBe(0.436);
  });

  test("arrival is the step from which every setting stays within 0,01", () => {
    expect(arrival([1, 0.5, 0.005, 0.004])).toBe(2);
    expect(arrival([1, 0.005, 0.5, 0.004])).toBe(3);
    expect(arrival([1, 0.5, 0.2])).toBe(Infinity);
    expect(arrival([0.001])).toBe(0);
    expect(arrival([1, NaN])).toBe(Infinity);
  });

  test("on a narrow valley, some momentum is much faster and too much never arrives", () => {
    const s = valley(0.95);
    const steps = (mu: number) => arrival(away(s, walk(s, "momentum", courseStep(0.95), mu)));
    expect(steps(0.7)).toBeLessThan(steps(0) / 3);
    expect(steps(0.95)).toBeGreaterThan(steps(0));
    expect(steps(0.99)).toBe(Infinity);
  });

  test("the plain descent pays for unequal slopes, Adam hardly does", () => {
    const steps = (k: number, kind: "sgd" | "momentum" | "adam") => tuned(uneven(k), kind).steps;
    expect(steps(1, "sgd")).toBe(1);
    expect(steps(100, "sgd")).toBeGreaterThan(300);
    expect(steps(1000, "sgd")).toBe(Infinity);
    for (const k of [1, 10, 100, 1000]) expect(steps(k, "adam"), `k = ${k}`).toBeLessThan(110);
    expect(steps(1000, "momentum")).toBeGreaterThan(steps(1000, "adam"));
  });

  test("the best step is one of the offered ones, even when none arrives", () => {
    const best = tuned(uneven(1000), "sgd");
    expect(ETAS).toContain(best.eta);
    expect(best.path).toHaveLength(501);
    expect(away(uneven(1000), best.path)[500]).toBeLessThan(1.5);
  });
});

describe("with mini-batches", () => {
  test("the plain one is the stochastic descent of the course, to the last digit", () => {
    for (const decay of [false, true]) {
      expect(noisy("sgd", { batch: 8, eta: 0.05, decay }))
        .toEqual(stochastic(makeDesign(0.5), [-1.5, 2], { batch: 8, eta: 0.05, epochs: 10, decay }).gaps);
    }
  });

  test("on one example at a time, momentum at the same step blows up", () => {
    const worst = (g: number[]) => Math.max(...g.slice(-5));
    expect(worst(noisy("sgd", { batch: 1, eta: 0.05 }))).toBeLessThan(2);
    expect(worst(noisy("momentum", { batch: 1, eta: 0.05, mu: 0.9 }))).toBeGreaterThan(100);
    expect(worst(noisy("momentum", { batch: 1, eta: 0.002, mu: 0.9 }))).toBeLessThan(0.1);
  });

  test("a shrinking step brings Adam closer on one example at a time", () => {
    const worst = (decay: boolean) => Math.max(...noisy("adam", { batch: 1, eta: 0.05, decay }).slice(-5));
    expect(worst(true)).toBeLessThan(worst(false) / 5);
  });
});

describe("arriving, and staying", () => {
  test("a walk that only happens to be close on the last step has not arrived", () => {
    // Both still swing around their answer: step 500 falls near it by chance.
    expect(settled(valley(0.5), "adam", 0.7)).toBe(Infinity);
    expect(settled(valley(0), "momentum", courseStep(0), 0.98)).toBe(Infinity);
    expect(settled(valley(0.95), "momentum", courseStep(0.95), 0.7)).toBe(32);
  });
});

describe("each optimiser at its best", () => {
  test("letting the momentum choose its share too can only help it", () => {
    for (const k of [1, 10, 100, 1000]) expect(tunedBoth(uneven(k)).steps, `k = ${k}`).toBeLessThanOrEqual(tuned(uneven(k), "momentum").steps);
    expect(tunedBoth(uneven(100)).steps).toBeLessThan(tuned(uneven(100), "adam").steps);
    expect(tunedBoth(uneven(1)).steps).toBe(1);
    expect(tunedBoth(uneven(1)).mu).toBe(0);
  });

  test("on mini-batches too, each gets the step that keeps its worst late gap smallest", () => {
    for (const kind of ["sgd", "momentum", "adam"] as const) {
      const best = tunedNoise(kind, 1, false);
      expect(ETAS).toContain(best.eta);
      for (const eta of [0.001, 0.005, 0.05]) expect(latest(best.gaps), `${kind} ${eta}`).toBeLessThanOrEqual(latest(noisy(kind, { batch: 1, eta })));
    }
  });

  test("the worst late gap is that of the last five epochs", () => {
    expect(latest([9, 9, 9, 9, 9, 9, 1, 2, 3, 2, 1])).toBe(3);
  });
});


import { describe, expect, test } from "vitest";
import { contour, descend, distance, eigen, gradient, loss, makeDesign, parabolaPath, regime, stepsToShrink, stochastic, worstFactor, type Beta } from "./descent";

describe("one variable", () => {
  test("the three step sizes of the course converge, oscillate and explode", () => {
    expect(parabolaPath(0, 0.1, 1)[1]).toBeCloseTo(0.6);
    expect(Math.abs(parabolaPath(0, 0.9, 30)[30] - 3)).toBeLessThan(0.01);
    expect(Math.abs(parabolaPath(0, 1.1, 30)[30] - 3)).toBeGreaterThan(100);
    expect([0.1, 0.5, 0.9, 1, 1.1].map((eta) => regime(1 - 2 * eta))).toEqual(["régulière", "direct", "oscillante", "bloquée", "explosive"]);
  });
});

describe("two predictors", () => {
  const design = makeDesign(0.9);

  test("the correlation is exactly the one asked for", () => {
    [1, 0.9, 1].forEach((v, i) => expect(design.A[i]).toBeCloseTo(v, 10));
    const e = eigen(design.A);
    expect(e.big).toBeCloseTo(1.9, 10);
    expect(e.small).toBeCloseTo(0.1, 10);
  });

  test("the gradient matches a finite difference and vanishes at the OLS solution", () => {
    const at: Beta = [-0.4, 1.3];
    const h = 1e-5;
    const exact = gradient(design, at);
    const rows = gradient(design, at, design.x.map((_, i) => i));
    expect((loss(design, [at[0] + h, at[1]]) - loss(design, [at[0] - h, at[1]])) / (2 * h)).toBeCloseTo(exact[0], 5);
    expect(rows[1]).toBeCloseTo(exact[1], 8);
    expect(Math.hypot(...gradient(design, design.best))).toBeLessThan(1e-10);
  });

  test("the step counts of the course follow from the eigenvalues", () => {
    expect(stepsToShrink(0.85 / 1.17, { big: 1.17, small: 0.83 })).toBe(20);
    expect(stepsToShrink(0.85 / 1.9, { big: 1.9, small: 1.9 / 19.8 })).toBe(77);
    expect(stepsToShrink(1.01 / 1.9, { big: 1.9, small: 0.1 })).toBe(Infinity);
  });

  test("below 1/λmax the descent reaches OLS, above it explodes", () => {
    const e = eigen(design.A);
    const near = descend(design, [-1.5, 2], 0.85 / e.big, stepsToShrink(0.85 / e.big, e));
    expect(distance(near[near.length - 1], design.best)).toBeLessThan(distance(near[0], design.best) / 500);
    expect(worstFactor(1.1 / e.big, e)).toBeGreaterThan(1);
    expect(distance(descend(design, [-1.5, 2], 1.1 / e.big, 60)[60], design.best)).toBeGreaterThan(100);
  });

  test("a contour is a level line of the loss", () => {
    for (const point of contour(design, 0.7, 12)) expect(loss(design, point) - design.floor).toBeCloseTo(0.7, 8);
  });
});

describe("mini-batches", () => {
  const design = makeDesign(0.9);
  const start: Beta = [-1.5, 2];

  test("one batch of everything is plain gradient descent", () => {
    const all = stochastic(design, start, { batch: 400, eta: 0.1, epochs: 4 });
    all.path.forEach((p, k) => expect(distance(p, descend(design, start, 0.1, 4)[k])).toBeLessThan(1e-9));
  });

  test("an epoch is n / b steps", () => {
    expect(stochastic(design, start, { batch: 32, eta: 0.1, epochs: 2 }).path).toHaveLength(1 + 2 * 13);
  });

  test("sorted observations break the random-draw assumption", () => {
    const shuffled = stochastic(design, start, { batch: 32, eta: 0.1, epochs: 10 });
    const sorted = stochastic(design, start, { batch: 32, eta: 0.1, epochs: 10, sorted: true });
    expect(sorted.gaps[10]).toBeGreaterThan(5 * shuffled.gaps[10]);
  });
});

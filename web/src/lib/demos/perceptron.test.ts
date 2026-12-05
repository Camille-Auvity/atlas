import { describe, expect, test } from "vitest";
import { corridor, exclusive, margin, mingled, mistakes, perceptron, reach, score, type Labelled } from "./perceptron";

const pair: Labelled = { points: [[1, 1], [-1, -0.5]], labels: [1, -1] };

describe("a line and its mistakes", () => {
  test("a point is on the side the sign of its score says, and on the line it counts as a mistake", () => {
    expect(score({ w: [2, -1], b: 0.5 }, [1, 1])).toBe(1.5);
    expect(mistakes({ w: [1, 0], b: 0 }, pair)).toEqual([]);
    expect(mistakes({ w: [-1, 0], b: 0 }, pair)).toEqual([0, 1]);
    expect(mistakes({ w: [0, 0], b: 0 }, pair)).toEqual([0, 1]);
  });
});

describe("the rule of the perceptron", () => {
  test("from nothing, the first observation is a mistake and is added to the weights", () => {
    const { visits, line, corrections, converged } = perceptron(pair, { passes: 10 });
    expect(visits[0]).toMatchObject({ index: 0, pass: 1, corrected: true, line: { w: [1, 1], b: 1 } });
    expect(visits[1]).toMatchObject({ index: 1, corrected: false });
    expect(line).toEqual({ w: [1, 1], b: 1 });
    expect(corrections).toBe(1);
    expect(converged).toBe(true);
  });

  test("it stops after a whole pass without a mistake", () => {
    const { visits, errors } = perceptron(pair, { passes: 10 });
    expect(visits).toHaveLength(4);
    expect(errors).toEqual([0, 0]);
  });

  test("from nothing, the size of the step changes the numbers but not the line", () => {
    const data = corridor(0.2);
    const small = perceptron(data, { passes: 200, rate: 0.25 });
    const large = perceptron(data, { passes: 200, rate: 1 });
    expect(small.corrections).toBe(large.corrections);
    expect(small.line.w.map((v) => v * 4)).toEqual(large.line.w);
  });

  test("asked for room around the line, it goes on correcting points that are right but close", () => {
    const data = corridor(0.3);
    const bare = perceptron(data, { passes: 500 });
    const roomy = perceptron(data, { passes: 500, room: 3 });
    expect(roomy.corrections).toBeGreaterThan(bare.corrections);
    expect(Math.min(...data.points.map((p, i) => data.labels[i] * score(roomy.line, p)))).toBeGreaterThan(3);
  });

  test("another order of visit may end on another line", () => {
    const data = corridor(0.2);
    expect(perceptron(data, { passes: 500, order: 1 }).line).not.toEqual(perceptron(data, { passes: 500, order: 2 }).line);
    expect(perceptron(data, { passes: 500, order: 2 }).line).toEqual(perceptron(data, { passes: 500, order: 2 }).line);
  });

  test("on classes that mingle it never stops, and keeps two other lines aside", () => {
    const data = mingled();
    const run = perceptron(data, { passes: 30 });
    expect(run.converged).toBe(false);
    expect(run.errors).toHaveLength(30);
    expect(mistakes(run.pocket, data).length).toBeLessThanOrEqual(Math.min(...run.errors));
    expect(run.average.w).not.toEqual(run.line.w);
  });
});

describe("how wide the classes leave the way", () => {
  test("the widest margin of two points is half the distance between them, the constant counted as a variable", () => {
    // y (x, 1) gives (1, 1) and (1, -1): the closest point of the segment to the origin is (1, 0).
    expect(margin({ points: [[1], [-1]], labels: [1, -1] })).toBeCloseTo(1, 6);
  });

  test("is nothing when no line separates the classes", () => {
    expect(margin(exclusive())).toBe(0);
  });

  test("the corrections never pass (R / margin) squared, as Novikoff proved", () => {
    for (const gap of [0.1, 0.3, 0.6]) {
      const data = corridor(gap);
      const run = perceptron(data, { passes: 5000 });
      expect(run.converged).toBe(true);
      expect(run.corrections).toBeLessThanOrEqual((reach(data) / margin(data)) ** 2);
    }
  });
});

describe("the data of the fiche", () => {
  test("a corridor leaves no point closer to the true line than half its width", () => {
    const { points, labels } = corridor(0.4);
    points.forEach((p, i) => expect(labels[i] * (0.8 * p[1] - 0.6 * p[0] - 0.1)).toBeGreaterThanOrEqual(0.2 - 1e-9));
    expect(new Set(labels)).toEqual(new Set([1, -1]));
  });

  test("the exclusive or puts a class in two opposite corners", () => {
    const { points, labels } = exclusive();
    points.forEach((p, i) => expect(Math.sign(p[0] * p[1])).toBe(labels[i]));
  });

  test("the same seed gives the same observations, kept to three decimals", () => {
    expect(mingled(3)).toEqual(mingled(3));
    for (const v of mingled(3).points.flat()) expect(v).toBe(Math.round(v * 1000) / 1000);
  });
});

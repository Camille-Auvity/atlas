import { describe, expect, test } from "vitest";
import { apply, corners, CORNERS_NET, courseSteps, cutAt, hiddenOf, linearPieces, randomDeep, vee, VEE_NET, wrongOn } from "./forward";
import { COURSE_NET, forward, parameterCount } from "./net";

describe("the pass of the course, neuron after neuron", () => {
  test("for the observation (1, 2): one neuron off, one on, and the output 2.5", () => {
    const { hidden, output, loss } = courseSteps([1, 2]);
    expect(hidden).toEqual([{ z: -0.5, h: 0 }, { z: 1, h: 1 }]);
    expect(output).toBe(2.5);
    expect(loss).toBeCloseTo(0.125, 12);
  });

  test("is the forward pass of the network itself for any observation", () => {
    for (const x of [[0, 0], [-2, 1.5], [3, -3]]) expect(courseSteps(x).output).toBe(forward(COURSE_NET, x).output);
  });
});

describe("what a hidden layer makes", () => {
  const data = corners();

  test("four clumps in the corners, one class where the two variables share their sign", () => {
    expect(data).toHaveLength(40);
    data.forEach(({ x, y }) => {
      expect(Math.abs(Math.abs(x[0]) - 0.6)).toBeLessThanOrEqual(0.15);
      expect(Math.sign(x[0] * x[1]) > 0 ? 1 : 0).toBe(y);
    });
    expect(corners()).toEqual(data);
  });

  test("two hidden neurons turn them into two variables a single threshold parts", () => {
    expect(hiddenOf(CORNERS_NET, [0.5, 0.25])).toEqual([0.75, 0]);
    expect(hiddenOf(CORNERS_NET, [-0.5, -0.25])).toEqual([0, 0.75]);
    expect(wrongOn(cutAt(0.6), data)).toEqual([]);
    expect(wrongOn(cutAt(0.05), data).length).toBeGreaterThan(5);
    expect(wrongOn(cutAt(1.6), data).length).toBe(20);
  });

  test("without the ReLU the two neurons cancel: every observation gets the same answer", () => {
    expect(forward(CORNERS_NET, [0.7, 0.4], "none").output).toBe(forward(CORNERS_NET, [-0.2, 0.9], "none").output);
  });
});

describe("the flat pieces of a network", () => {
  test("without activation there is one, whatever the depth", () => {
    for (const layers of [1, 4]) expect(linearPieces(randomDeep(layers), "none").count).toBe(1);
  });

  test("with the ReLU each pattern of neurons on and off is a piece of its own", () => {
    const shallow = linearPieces(randomDeep(1), "relu");
    expect(shallow.count).toBeGreaterThan(3);
    expect(linearPieces(randomDeep(3), "relu").count).toBeGreaterThan(shallow.count);
    expect(new Set(shallow.piece).size).toBe(shallow.count);
  });

  test("a deeper network has more weights", () => {
    expect(parameterCount(randomDeep(1))).toBe(17);
    expect(parameterCount(randomDeep(2))).toBe(37);
  });
});

describe("the function of the output", () => {
  test("a network set by hand draws a vee that goes below zero", () => {
    const data = vee();
    data.forEach(({ x, y }) => expect(Math.abs(forward(VEE_NET, x).output - y)).toBeLessThan(0.1));
    expect(Math.min(...data.map((d) => d.y))).toBeLessThan(-0.3);
  });

  test("a ReLU there cuts what is negative, a sigmoid squeezes everything between 0 and 1", () => {
    expect(apply("relu", -0.4)).toBe(0);
    expect(apply("sigmoid", 0)).toBe(0.5);
    expect(apply("none", -0.4)).toBe(-0.4);
  });
});

import { describe, expect, test } from "vitest";
import {
  accuracy, fieldOfView, gradient, highOrLow, init, look, nearOrFar, parameterCount, place, pooled, SHAPES3, shapes, train, trainer, type Shape,
} from "./cnn";

const SMALL: Shape = { side: 10, blocks: [{ filters: 4, size: 3, pool: false }], gather: "whole", classes: 3 };
const DENSE: Shape = { side: 10, blocks: [{ filters: 16, size: 10, pool: false }], gather: "whole", classes: 3 };
const STACKED: Shape = { side: 12, blocks: [{ filters: 3, size: 3, pool: true }, { filters: 2, size: 3, pool: false }], gather: "halves", classes: 2 };
const CELLS: Shape = { side: 12, blocks: [{ filters: 3, size: 3, pool: true }, { filters: 2, size: 3, pool: false }], gather: "cells", classes: 3 };

describe("the shapes to recognise", () => {
  test("a shape of three by three is put where asked on a dark image", () => {
    const image = place(10, SHAPES3[0], 2, 4);
    expect(image[2][5]).toBe(1);
    expect(image[3][5]).toBe(1);
    expect(image.flat().reduce((a, b) => a + b, 0)).toBe(3);
  });

  test("in the question of height, every window that meets a bar fits in the image", () => {
    // A bar against an edge is seen by fewer windows, which would tell its height by the back door.
    for (const { image, label } of highOrLow(1, 100)) {
      expect(image).toHaveLength(12);
      const lit = image.map((row) => row.filter((v) => v > 0.7).length);
      const rows = lit.flatMap((n, r) => (n >= 1 ? [r] : []));
      expect(Math.min(...rows)).toBeGreaterThanOrEqual(2);
      expect(Math.max(...rows)).toBeLessThanOrEqual(9);
      const middle = rows.reduce((a, b) => a + b, 0) / rows.length;
      expect(middle < 5.5 ? 0 : 1).toBe(label);
    }
  });

  test("two bars are three cases apart or six, in an image of twelve", () => {
    for (const { image, label } of nearOrFar(1, 20)) {
      const columns = image[0].map((_, c) => image.filter((row) => row[c] > 0.5).length).flatMap((n, c) => (n >= 2 ? [c] : []));
      expect(columns[1] - columns[0]).toBe(label === 0 ? 3 : 6);
      expect(columns[0]).toBeGreaterThanOrEqual(1);
      expect(columns[1]).toBeLessThanOrEqual(10);
    }
  });

  test("the examples are reproducible, in three classes", () => {
    const data = shapes(1, 60);
    expect(data).toEqual(shapes(1, 60));
    expect(new Set(data.map((d) => d.label))).toEqual(new Set([0, 1, 2]));
  });
});

describe("the network", () => {
  test("a filter that slides has far fewer weights than a layer linked to every pixel", () => {
    expect(parameterCount(SMALL)).toBe(4 * 9 + 4 + 3 * 4 + 3);
    expect(parameterCount(DENSE)).toBe(16 * 100 + 16 + 3 * 16 + 3);
  });

  test("what comes out is a probability per class, one map per filter and one maximum per map", () => {
    const seen = look(init(SMALL, 1), place(10, SHAPES3[0], 3, 3));
    expect(seen.probabilities.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    expect(seen.maps[0]).toHaveLength(4);
    expect(seen.maps[0][0]).toHaveLength(8);
    expect(seen.features).toHaveLength(4);
    seen.features.forEach((f, i) => expect(f).toBe(Math.max(...seen.maps[0][i].flat())));
  });

  test("with one maximum per map, the answer does not change when the shape moves", () => {
    const net = init(SMALL, 2);
    const at = (r: number, c: number) => look(net, place(10, SHAPES3[2], r, c)).probabilities;
    at(5, 4).forEach((p, i) => expect(p).toBeCloseTo(at(2, 2)[i], 12));
  });

  test("backpropagation gives the slope found by moving each weight a little", () => {
    const net = init(STACKED, 3);
    const example = { image: shapes(4, 1, { side: 12 })[0].image, label: 1 };
    const { grad } = gradient(net, example);
    const h = 1e-6;
    for (let i = 0; i < net.params.length; i += 3) {
      const moved = (by: number) => {
        const params = net.params.slice();
        params[i] += by;
        return gradient({ ...net, params }, example).loss;
      };
      expect(grad[i]).toBeCloseTo((moved(h) - moved(-h)) / (2 * h), 4);
    }
  });

  test("reading every cell of the last maps keeps where things are", () => {
    // 3 filters of 3 x 3, then 2 of 3 x 3 on those 3 maps, then 2 maps of 3 x 3 cells linked to 3 classes.
    expect(parameterCount(CELLS)).toBe(3 * 9 + 3 + 2 * 3 * 9 + 2 + 3 * 18 + 3);
    const seen = look(init(CELLS, 1), shapes(4, 1, { side: 12 })[0].image);
    expect(seen.features).toHaveLength(18);
    expect(seen.features).toEqual(seen.maps[1].flatMap((map) => map.flat()));
    expect(seen.peaks[4]).toEqual([1, 1]);
  });

  test("backpropagation through every cell gives the same slopes as moving the weights", () => {
    const net = init(CELLS, 3);
    const example = { image: shapes(4, 1, { side: 12 })[0].image, label: 2 };
    const { grad } = gradient(net, example);
    const h = 1e-6;
    for (let i = 0; i < net.params.length; i += 2) {
      const moved = (by: number) => {
        const params = net.params.slice();
        params[i] += by;
        return gradient({ ...net, params }, example).loss;
      };
      expect(grad[i]).toBeCloseTo((moved(h) - moved(-h)) / (2 * h), 4);
    }
  });

  test("learning a batch at a time arrives where learning in one go does", () => {
    const data = shapes(1, 45);
    const options = { epochs: 3, seed: 5, batch: 10 };
    const slow = trainer(init(SMALL, 1), data, options);
    expect(slow.total).toBe(135);
    expect(slow.step()).toBe(true);
    expect(slow.seen).toBe(10);
    while (slow.step());
    expect(slow.seen).toBe(135);
    expect(slow.net.params).toEqual(train(init(SMALL, 1), data, options)[3].params);
  });

  test("training learns to name the three shapes wherever they are", () => {
    const steps = train(init(SMALL, 1), shapes(1, 150), { epochs: 30, seed: 1 });
    expect(steps).toHaveLength(31);
    const fresh = shapes(99, 300);
    expect(accuracy(steps[30], fresh)).toBeGreaterThan(0.9);
    expect(accuracy(steps[0], fresh)).toBeLessThan(0.6);
  });
});

describe("what a cell of the last map sees", () => {
  test("each layer of filters widens the view, a pooling widens it twice as fast afterwards", () => {
    const three = { size: 3, pool: false };
    expect(fieldOfView([three])).toBe(3);
    expect(fieldOfView([three, three])).toBe(5);
    expect(fieldOfView([{ size: 3, pool: true }, three])).toBe(8);
    expect(fieldOfView([{ size: 3, pool: true }, { size: 3, pool: true }])).toBe(10);
  });
});

describe("pooling by blocks of two", () => {
  test("keeps the largest of each block", () => {
    expect(pooled([[1, 3, 0, 2], [2, 0, 1, 1], [0, 0, 4, 0], [5, 1, 0, 2]])).toEqual([[3, 2], [5, 4]]);
  });
});

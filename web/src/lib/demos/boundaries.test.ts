import { describe, expect, test } from "vitest";
import { errorRate, sampleRows } from "./cart";
import {
  bestBeyond, bestError, bentRows, BEND_EDGE, compared, curved, fitted, LIMITS, MODELS, mapRuns, oneAnswer, stairs, testRows, trainRows, unseen, WORLD_IDS,
} from "./boundaries";

const pct = (v: number) => Math.round(v * 1000) / 10;

describe("the clients", () => {
  test("200 training clients and 2 000 test clients, the same at every visit", () => {
    for (const world of WORLD_IDS) {
      expect(trainRows(world)).toEqual(sampleRows(world, 1, 200));
      expect(testRows(world)).toHaveLength(2000);
    }
  });

  test("with a limit, the training clients all lie on the near side of it, and there are still 200", () => {
    for (const limit of LIMITS) {
      const rows = trainRows("disk", limit);
      expect(rows).toHaveLength(200);
      expect(rows.every((r) => r.x[0] <= limit)).toBe(true);
    }
  });
});

describe("six models on three worlds", () => {
  test("each is judged on the test clients, next to what the true rule itself gets wrong", () => {
    const wrong = (v: number) => Math.round(v * 2000);
    expect(WORLD_IDS.map((w) => wrong(bestError(w)))).toEqual([105, 232, 330]);
    expect(MODELS.map((m) => wrong(fitted("diagonal", m).error))).toEqual([165, 231, 278, 220, 170, 125]);
    expect(MODELS.map((m) => wrong(fitted("disk", m).error))).toEqual([702, 357, 389, 329, 329, 322]);
    expect(MODELS.map((m) => wrong(fitted("blocks", m).error))).toEqual([573, 413, 357, 379, 418, 441]);
  });

  test("no model is first in all three worlds", () => {
    const first = WORLD_IDS.map((w) => MODELS.reduce((a, b) => (fitted(w, b).error < fitted(w, a).error ? b : a)));
    expect(new Set(first).size).toBeGreaterThan(1);
  });

  test("the rule drawn is the rule that is judged", () => {
    for (const model of MODELS) {
      const run = fitted("disk", model);
      expect(errorRate(testRows("disk"), (x) => (run.field(x) > 0 ? 1 : 0))).toBeCloseTo(run.error, 10);
    }
  });

  test("a boundary that leaves the whole square to one answer is told apart", () => {
    expect(oneAnswer(fitted("disk", "line").field)).toBe("repaid");
    expect(oneAnswer(fitted("disk", "tree").field)).toBeUndefined();
    expect(oneAnswer(() => 1)).toBe("default");
  });

  test("a straight line is given by its three coefficients", () => {
    const { line } = fitted("diagonal", "line");
    expect(line).toBeDefined();
    const [b0, b1, b2] = line!;
    expect(b1).toBeLessThan(0);
    expect(b2).toBeGreaterThan(0);
    // On the line itself, the model hesitates.
    expect(fitted("diagonal", "line").field([0.5, -(b0 + b1 * 0.5) / b2])).toBeCloseTo(0, 8);
    expect(fitted("diagonal", "knn").line).toBeUndefined();
  });
});

describe("two models side by side", () => {
  test("close errors do not mean the same decisions", () => {
    const pair = compared("disk", "forest", "kernel");
    expect(Math.abs(pair.errors[0] - pair.errors[1])).toBeLessThan(0.005);
    expect(pair.apart).toBeGreaterThan(0.04);
    expect(pair.clients).toBe(Math.round(pair.apart * 2000));
    // Where they differ, one is right and the other wrong: the two shares make the whole.
    expect(pair.firstRight).toBeGreaterThan(0);
    expect(pair.firstRight).toBeLessThan(1);
    expect(pair.errors[0] - pair.errors[1]).toBeCloseTo(pair.apart * (1 - 2 * pair.firstRight), 10);
  });

  test("a model agrees with itself", () => {
    const same = compared("blocks", "tree", "tree");
    expect(same.apart).toBe(0);
    expect(same.clients).toBe(0);
  });
});

describe("far from the data", () => {
  test("the error is counted apart on each side of the limit", () => {
    const run = fitted("disk", "knn", 0.6);
    expect(run.near).toBeLessThan(0.2);
    expect(run.far!).toBeGreaterThan(0.3);
    expect(fitted("disk", "knn").far).toBeUndefined();
    // What the true rule itself gets wrong in the zone without clients.
    expect(bestBeyond("disk", 0.6)!).toBeLessThan(0.15);
    expect(bestBeyond("disk", 1)).toBeUndefined();
  });
});

describe("the map", () => {
  test("neighbouring cells of one class are drawn as one run, and the runs cover every line", () => {
    const side = 12;
    const runs = mapRuns((x) => (x[0] > 0.5 ? 1 : -1), side);
    expect(runs).toHaveLength(2 * side);
    expect(runs.reduce((t, r) => t + r.length, 0)).toBe(side * side);
    expect(runs[0]).toEqual({ column: 0, row: 0, length: 6, kind: 0 });
    expect(runs[1]).toEqual({ column: 6, row: 0, length: 6, kind: 1 });
  });
});

describe("the three challenges", () => {
  test("a logistic regression curves only once it is given the squares", () => {
    expect(pct(curved("plain").error)).toBeGreaterThan(33);
    expect(curved("product").error).toBeGreaterThan(0.3);
    expect(oneAnswer(curved("product").field)).toBe("repaid");
    expect(curved("squares").error).toBeLessThan(0.17);
  });

  test("turned columns give a tree in one question what many cannot draw", () => {
    expect(pct(stairs("turned", 1).error)).toBe(5.3);
    expect(Math.abs(stairs("turned", 1).error - bestError("diagonal"))).toBeLessThan(0.003);
    for (let depth = 1; depth <= 8; depth++) {
      expect(stairs("plain", depth).error).toBeGreaterThan(0.09);
      expect(stairs("turned", depth).error).toBeLessThan(0.07);
    }
  });

  test("beyond the last client, the risk falls, and no model can know it", () => {
    expect(bentRows(1, 200, 0, BEND_EDGE).every((r) => r.x[0] <= BEND_EDGE)).toBe(true);
    for (const model of MODELS) expect(unseen(model, 0).far).toBeGreaterThan(0.7);
    const line = unseen("line", 0);
    expect(line.said!).toBeGreaterThan(0.99);
    expect(line.truth).toBeCloseTo(0.06, 10);
  });

  test("with clients from there, a model that can bend learns it; a straight line that learns the new zone gives up the old one", () => {
    const tree = unseen("tree", 30);
    expect(tree.far).toBeLessThan(0.15);
    expect(tree.near).toBeLessThan(0.25);
    expect(unseen("line", 30).far).toBeGreaterThan(0.7);
    const flipped = unseen("line", 100);
    expect(flipped.far).toBeLessThan(0.15);
    expect(flipped.near).toBeGreaterThan(0.4);
    expect(oneAnswer(flipped.field)).toBe("repaid");
    expect(tree.rows).toHaveLength(230);
  });
});

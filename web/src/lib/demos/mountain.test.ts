import { describe, expect, test } from "vitest";
import {
  added, altitude, curvature, descend, gradient, heading, lowest, MAX_BUMPS, moved, PRESETS, removed, reshaped, run, spotAt, steepness,
  type Relief,
} from "./mountain";

const hill: Relief = [{ x: 0.5, y: 0.5, height: 1, width: 0.2 }];
const pit: Relief = [{ x: 0.3, y: 0.6, height: -0.8, width: 0.15 }];
const rough: Relief = [
  { x: 0.3, y: 0.65, height: 1, width: 0.16 },
  { x: 0.72, y: 0.35, height: 0.8, width: 0.14 },
  { x: 0.65, y: 0.75, height: -0.7, width: 0.13 },
  { x: 0.25, y: 0.25, height: -0.5, width: 0.12 },
];
const near = (a: number, b: number, digits = 6) => expect(a).toBeCloseTo(b, digits);

describe("the relief", () => {
  test("a summit is as high as its height at its centre, and falls away on every side", () => {
    near(altitude(hill, 0.5, 0.5), 1);
    expect(altitude(hill, 0.7, 0.5)).toBeLessThan(altitude(hill, 0.6, 0.5));
    near(altitude(hill, 0.5, 0.7), altitude(hill, 0.7, 0.5));
    // At one width from the centre, the bell has fallen to exp(-1/2).
    near(altitude(hill, 0.7, 0.5), Math.exp(-0.5));
  });

  test("a basin is a summit of negative height", () => {
    near(altitude(pit, 0.3, 0.6), -0.8);
    expect(altitude(pit, 0.5, 0.6)).toBeGreaterThan(-0.8);
  });

  test("bumps add up", () => {
    const [a, b] = [rough[0], rough[2]];
    near(altitude(rough, 0.4, 0.7), altitude([a], 0.4, 0.7) + altitude([rough[1]], 0.4, 0.7) + altitude([b], 0.4, 0.7) + altitude([rough[3]], 0.4, 0.7));
  });
});

describe("the gradient", () => {
  test.each([[0.4, 0.6], [0.2, 0.2], [0.75, 0.3], [0.9, 0.9], [0.5, 0.5]])("matches the slope measured by a small step at (%f, %f)", (x, y) => {
    const e = 1e-6;
    const [gx, gy] = gradient(rough, x, y);
    near(gx, (altitude(rough, x + e, y) - altitude(rough, x - e, y)) / (2 * e), 5);
    near(gy, (altitude(rough, x, y + e) - altitude(rough, x, y - e)) / (2 * e), 5);
  });

  test("points up the slope: toward the summit on a hillside, away from the basin on its wall", () => {
    const [gx, gy] = gradient(hill, 0.3, 0.5);
    expect(gx).toBeGreaterThan(0);
    near(gy, 0);
    expect(gradient(pit, 0.45, 0.6)[0]).toBeGreaterThan(0); // east of a basin, the ground rises to the east
    expect(gradient(pit, 0.15, 0.6)[0]).toBeLessThan(0);
  });

  test("is nothing on a summit, and steepest about one width away", () => {
    near(steepness(gradient(hill, 0.5, 0.5)), 0);
    const steeps = [0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8].map((x) => steepness(gradient(hill, x, 0.5)));
    expect(steeps.indexOf(Math.max(...steeps))).toBe(4); // x = 0.7, one width from the centre
  });
});

describe("what the ground is like where it is flat", () => {
  test("a summit, a basin, a saddle between two summits and two basins, a plain", () => {
    expect(spotAt(hill, 0.5, 0.5)).toBe("sommet");
    expect(spotAt(pit, 0.3, 0.6)).toBe("creux");
    const saddle: Relief = [
      { x: 0.3, y: 0.3, height: 1, width: 0.15 }, { x: 0.7, y: 0.7, height: 1, width: 0.15 },
      { x: 0.7, y: 0.3, height: -1, width: 0.15 }, { x: 0.3, y: 0.7, height: -1, width: 0.15 },
    ];
    expect(spotAt(saddle, 0.5, 0.5)).toBe("col");
    expect(spotAt([], 0.5, 0.5)).toBe("plat");
  });

  test("a slope is none of them", () => {
    expect(spotAt(hill, 0.7, 0.5)).toBeNull();
  });

  test("the curvature of a summit is negative on both axes, that of a basin positive", () => {
    const top = curvature(hill, 0.5, 0.5);
    expect(top.xx).toBeLessThan(0);
    expect(top.yy).toBeLessThan(0);
    expect(curvature(pit, 0.3, 0.6).xx).toBeGreaterThan(0);
  });
});

describe("the direction of the slope", () => {
  test.each([
    [[1, 0], "l’est"], [[1, 1], "le nord-est"], [[0, 1], "le nord"], [[-1, 1], "le nord-ouest"],
    [[-1, 0], "l’ouest"], [[-1, -1], "le sud-ouest"], [[0, -1], "le sud"], [[1, -1], "le sud-est"],
  ])("%j is %s", (g, word) => {
    expect(heading(g as [number, number]).word).toBe(word);
  });

  test("says the angle too, from the east, anticlockwise", () => {
    near(heading([0, 2]).degrees, 90);
    near(heading([-1, 0]).degrees, 180);
    near(heading([1, -1]).degrees, 315);
  });
});

describe("the descent", () => {
  test("starts where it is put, and every step takes the opposite of the slope", () => {
    const path = descend(rough, [0.4, 0.6], 0.01, 5);
    expect(path).toHaveLength(6);
    expect(path[0]).toEqual([0.4, 0.6]);
    const [gx, gy] = gradient(rough, 0.4, 0.6);
    near(path[1][0], 0.4 - 0.01 * gx);
    near(path[1][1], 0.6 - 0.01 * gy);
  });

  test("a small step always goes down, and a hill is left behind for the basin below it", () => {
    const path = descend(rough, [0.45, 0.55], 0.005, 300);
    for (let i = 1; i < path.length; i++) expect(altitude(rough, ...path[i])).toBeLessThanOrEqual(altitude(rough, ...path[i - 1]) + 1e-12);
    expect(altitude(rough, ...path[300])).toBeLessThan(altitude(rough, ...path[0]));
  });

  test("it stays on the map, whatever the step", () => {
    for (const [x, y] of descend(rough, [0.5, 0.5], 5, 50)) {
      expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(1);
      expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(1);
    }
  });

  test("a summed-up run says where it ends, how high, how steep, and whether it touched the edge", () => {
    const calm = run(pit, [0.4, 0.5], 0.05, 400);
    expect(calm.end[0]).toBeCloseTo(0.3, 2);
    expect(calm.end[1]).toBeCloseTo(0.6, 2);
    expect(calm.altitude).toBeCloseTo(-0.8, 2);
    expect(calm.slope).toBeLessThan(1e-3);
    expect(calm.edge).toBe(false);
    expect(run(pit, [0.4, 0.5], 50, 30).edge).toBe(true);
  });

  test("a bottomless-looking plain does not move", () => {
    expect(run([], [0.4, 0.5], 0.1, 50).end).toEqual([0.4, 0.5]);
  });
});

describe("the lowest point", () => {
  test("is the deepest basin, wherever the ball may have stopped", () => {
    const low = lowest(rough);
    expect(low.at[0]).toBeCloseTo(0.65, 1);
    expect(low.at[1]).toBeCloseTo(0.75, 1);
    expect(low.altitude).toBeLessThan(-0.6);
    expect(low.altitude).toBeLessThanOrEqual(altitude(rough, 0.25, 0.25));
  });

  test("of a relief with no basin, is on its edge", () => {
    const low = lowest(hill);
    expect(low.altitude).toBeLessThan(0.1);
    expect([low.at[0], low.at[1]].some((v) => v === 0 || v === 1)).toBe(true);
  });
});

describe("sculpting", () => {
  test("a bump moves, and the map keeps it inside", () => {
    expect(moved(rough, 1, 0.5, 0.4)[1]).toMatchObject({ x: 0.5, y: 0.4, height: 0.8 });
    expect(moved(rough, 1, 1.4, -0.2)[1]).toMatchObject({ x: 1, y: 0 });
    expect(rough[1].x).toBe(0.72); // the relief it came from is untouched
  });

  test("its height and width change inside what the map can draw", () => {
    expect(reshaped(rough, 0, { height: -0.4 })[0].height).toBe(-0.4);
    expect(reshaped(rough, 0, { height: 5 })[0].height).toBe(1.2);
    expect(reshaped(rough, 0, { height: -5 })[0].height).toBe(-1.2);
    expect(reshaped(rough, 0, { width: 0.001 })[0].width).toBe(0.05);
    expect(reshaped(rough, 0, { width: 2 })[0].width).toBe(0.3);
  });

  test("a summit or a basin is added where asked, up to a limit", () => {
    const more = added(rough, "creux", 0.5, 0.5);
    expect(more).toHaveLength(rough.length + 1);
    expect(more[more.length - 1].height).toBeLessThan(0);
    expect(added(rough, "sommet", 0.5, 0.5).at(-1)!.height).toBeGreaterThan(0);
    let full = rough;
    for (let i = 0; i < 20; i++) full = added(full, "sommet", 0.1 * (i % 9), 0.5);
    expect(full).toHaveLength(MAX_BUMPS);
  });

  test("a bump is removed, but the last one stays", () => {
    expect(removed(rough, 1)).toHaveLength(rough.length - 1);
    expect(removed([hill[0]], 0)).toHaveLength(1);
  });
});

describe("the ready-made reliefs", () => {
  test("have names, distinct ids and bumps within the limits", () => {
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length);
    for (const { relief, name } of PRESETS) {
      expect(name).not.toBe("");
      expect(relief.length).toBeGreaterThan(0);
      expect(relief.length).toBeLessThanOrEqual(MAX_BUMPS);
      for (const b of relief) {
        expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x).toBeLessThanOrEqual(1);
        expect(Math.abs(b.height)).toBeLessThanOrEqual(1.2);
        expect(b.width).toBeGreaterThanOrEqual(0.05); expect(b.width).toBeLessThanOrEqual(0.3);
      }
    }
  });
});

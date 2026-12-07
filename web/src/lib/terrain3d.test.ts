import { describe, expect, test } from "vitest";
import { altitude, PRESETS, type Relief } from "./demos/mountain";
import { camera, facets, FIT_ALTITUDE, heights, TURN, TILT, Z_SCALE } from "./terrain3d";

const hill: Relief = [{ x: 0.5, y: 0.5, height: 1, width: 0.15 }];
const flat: Relief = [{ x: 0.5, y: 0.5, height: 0, width: 0.15 }];
const W = 760;
const H = 380;

describe("the camera", () => {
  test("seen straight from above, the ground is the map: east to the right, north up, and the height does not move a point", () => {
    const c = camera({ turn: 0, tilt: 90 }, W, H);
    const [x0, y0] = c(0.2, 0.3, 0);
    const [x1, y1] = c(0.8, 0.3, 0);
    const [x2, y2] = c(0.2, 0.9, 0);
    expect(x1).toBeGreaterThan(x0);
    expect(y1).toBeCloseTo(y0, 6);
    expect(y2).toBeLessThan(y0); // north is up on the screen, and the screen's y grows downward
    expect(x2).toBeCloseTo(x0, 6);
    const [xh, yh] = c(0.2, 0.3, 1);
    expect(xh).toBeCloseTo(x0, 6);
    expect(yh).toBeCloseTo(y0, 6);
  });

  test("seen from the side, the height lifts a point and the nearer ground is nearer", () => {
    const c = camera({ turn: 0, tilt: 0 }, W, H);
    expect(c(0.5, 0.5, 1)[1]).toBeLessThan(c(0.5, 0.5, 0)[1]);
    // from the south, the south edge is the near one
    expect(c(0.5, 0.1, 0)[2]).toBeGreaterThan(c(0.5, 0.9, 0)[2]);
  });

  test("turning the view by half a turn swaps the near and the far", () => {
    const front = camera({ turn: 0, tilt: 45 }, W, H);
    const back = camera({ turn: 180, tilt: 45 }, W, H);
    expect(front(0.5, 0.1, 0)[2]).toBeGreaterThan(front(0.5, 0.9, 0)[2]);
    expect(back(0.5, 0.1, 0)[2]).toBeLessThan(back(0.5, 0.9, 0)[2]);
  });

  test("whatever the view, the whole box the picture is fitted to stays inside the frame", () => {
    for (const turn of [TURN.min, -90, -45, 0, 30, 90, 135, TURN.max]) {
      for (const tilt of [TILT.min, 35, 55, TILT.max]) {
        const c = camera({ turn, tilt }, W, H);
        for (const x of [0, 1]) for (const y of [0, 1]) for (const z of [-FIT_ALTITUDE, FIT_ALTITUDE]) {
          const [px, py] = c(x, y, z);
          expect(px).toBeGreaterThanOrEqual(0);
          expect(px).toBeLessThanOrEqual(W);
          expect(py).toBeGreaterThanOrEqual(0);
          expect(py).toBeLessThanOrEqual(H);
        }
      }
    }
  });

  test("a peak sculpted to its highest, 1,2, rises into the margin instead of leaving the frame", () => {
    for (const tilt of [TILT.min, 50, TILT.max]) {
      const c = camera({ turn: 30, tilt }, W, H);
      const [, top] = c(0.5, 0.5, 1.2);
      expect(top).toBeGreaterThan(0);
      expect(c(0.5, 0.5, -1.2)[1]).toBeLessThan(H);
    }
  });

  test("the frame does not depend on the relief: sculpting never makes the view jump", () => {
    const c = camera({ turn: 30, tilt: 50 }, W, H);
    expect(c(0.5, 0.5, 0)).toEqual(camera({ turn: 30, tilt: 50 }, W, H)(0.5, 0.5, 0));
  });
});

describe("the ground read on a grid", () => {
  test("holds the altitude of the relief at every corner of the grid", () => {
    const side = 10;
    const grid = heights(hill, side);
    expect(grid).toHaveLength(side + 1);
    expect(grid[0]).toHaveLength(side + 1);
    expect(grid[5][5]).toBeCloseTo(altitude(hill, 0.5, 0.5), 9);
    expect(grid[2][7]).toBeCloseTo(altitude(hill, 0.7, 0.2), 9); // row = north-south, column = east-west
  });
});

describe("the facets", () => {
  const side = 12;
  const view = { turn: 20, tilt: 50 };
  const shape = (relief: Relief) => facets(heights(relief, side), side, camera(view, W, H));

  test("there is one per cell, each a four-cornered patch", () => {
    const all = shape(hill);
    expect(all).toHaveLength(side * side);
    expect(all.every((f) => f.corners.length === 4)).toBe(true);
  });

  test("they come far to near, so that the nearer ground is drawn over the farther", () => {
    for (const relief of [hill, ...PRESETS.map((p) => p.relief)]) {
      const depths = shape(relief).map((f) => f.depth);
      for (let i = 1; i < depths.length; i++) expect(depths[i]).toBeGreaterThanOrEqual(depths[i - 1]);
    }
  });

  test("each patch knows the altitude of its ground, for its tint", () => {
    const all = shape(hill);
    const top = all.reduce((a, f) => (f.z > a.z ? f : a));
    expect(top.z).toBeGreaterThan(0.8);
    expect(Math.min(...all.map((f) => f.z))).toBeGreaterThanOrEqual(0);
  });

  test("flat ground is evenly lit", () => {
    const shadows = shape(flat).map((f) => f.shadow);
    expect(Math.max(...shadows) - Math.min(...shadows)).toBeCloseTo(0, 9);
  });

  test("the flank turned away from the light is darker than the one turned toward it", () => {
    // The light comes from the north-west: the west flank of a hill faces it, the east flank does not.
    const all = facets(heights(hill, 24), 24, camera(view, W, H));
    const onFlank = (column: number) => all.find((f) => f.column === column && f.row === 12)!;
    const west = onFlank(8);
    const east = onFlank(15);
    expect(east.shadow).toBeGreaterThan(west.shadow);
  });

  test("a shadow is a share between nothing and the most the page darkens", () => {
    for (const f of shape(PRESETS[2].relief)) {
      expect(f.shadow).toBeGreaterThanOrEqual(0);
      expect(f.shadow).toBeLessThanOrEqual(1);
    }
  });
});

describe("the height scale", () => {
  test("is a fraction of the width of the map, so that the peaks stand without towering", () => {
    expect(Z_SCALE).toBeGreaterThan(0.2);
    expect(Z_SCALE).toBeLessThan(0.8);
  });
});

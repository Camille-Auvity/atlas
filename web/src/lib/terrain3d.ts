import { altitude, type Relief } from "./demos/mountain";
import { dmath } from "./dmath";

// The relief seen in three dimensions, with no 3D library: each point of the ground (x, y, altitude) is
// carried to the screen by a turn about the vertical and a tilt, and the ground is cut into small
// patches drawn from the farthest to the nearest (the painter's way), so that a hill hides what is behind it.
// The altitude is the one the map uses (`altitude` of the demo): nothing here is drawn from anything else.

export type Angle = { turn: number; tilt: number };
/** The turn of the view about the vertical, and its tilt: 90° is straight above (the map), 0° is level with the ground. */
export const TURN = { min: -180, max: 180, step: 5 };
export const TILT = { min: 20, max: 90, step: 5 };
export const OPENING_ANGLE: Angle = { turn: 25, tilt: 50 };

/** How tall an altitude of 1 stands, against the width of the map. */
export const Z_SCALE = 0.42;

const rad = (degrees: number): number => (degrees * Math.PI) / 180;

/**
 * The altitude the picture is fitted to: the highest peak and the deepest hollow of the ready-made reliefs. A taller
 * bump (up to 1,2 once sculpted) rises a little into the margin rather than shrinking the whole picture.
 */
export const FIT_ALTITUDE = 1;

/** The corners of the box the picture is fitted to: the map, from the deepest hollow to the highest peak. */
const BOX = [0, 1].flatMap((x) => [0, 1].flatMap((y) => [-FIT_ALTITUDE, FIT_ALTITUDE].map((z): [number, number, number] => [x, y, z])));

/** A point of the ground carried to the screen: its place, and how near the viewer it is (larger is nearer). */
export type Camera = (x: number, y: number, altitude: number) => [px: number, py: number, depth: number];

/**
 * The camera for a view, fitted to a frame of `width` × `height` units. The fit is made on a fixed box,
 * not on the terrain itself, so that sculpting a bump never makes the picture jump or rescale.
 */
export function camera(view: Angle, width: number, height: number, margin = 14): Camera {
  const a = rad(view.turn);
  const t = rad(view.tilt);
  const [sa, ca, st, ct] = [dmath.sin(a), dmath.cos(a), dmath.sin(t), dmath.cos(t)];
  const place = (x: number, y: number, z: number): [number, number, number] => {
    const [u, v] = [x - 0.5, y - 0.5];
    const across = u * ca - v * sa;
    const away = u * sa + v * ca;
    return [across, away * st + z * Z_SCALE * ct, z * Z_SCALE * st - away * ct];
  };
  const seen = BOX.map(([x, y, z]) => place(x, y, z));
  const [left, right] = [Math.min(...seen.map((p) => p[0])), Math.max(...seen.map((p) => p[0]))];
  const [low, high] = [Math.min(...seen.map((p) => p[1])), Math.max(...seen.map((p) => p[1]))];
  const scale = Math.min((width - 2 * margin) / (right - left), (height - 2 * margin) / (high - low));
  const [midX, midY] = [(left + right) / 2, (low + high) / 2];
  return (x, y, z) => {
    const [across, up, depth] = place(x, y, z);
    return [width / 2 + (across - midX) * scale, height / 2 - (up - midY) * scale, depth];
  };
}

/** The altitude read on a grid of `side` cells a side: `grid[row][column]`, rows running south to north. */
export function heights(relief: Relief, side: number): number[][] {
  return Array.from({ length: side + 1 }, (_, row) => Array.from({ length: side + 1 }, (_, column) => altitude(relief, column / side, row / side)));
}

export type Facet = {
  column: number; row: number;
  /** The four corners on the screen. */
  corners: [number, number][];
  depth: number;
  /** The altitude of the ground there. */
  z: number;
  /** From 0 (lit) to 1 (turned fully away from the light): how much the patch is darkened. */
  shadow: number;
};

/** Where the sun is, in the frame of the map: from the north-west and fairly high. It does not move with the view. */
const SUN = (() => {
  const [x, y, z] = [-0.5, 0.5, 0.75];
  const length = dmath.hypot(x, y, z);
  return [x / length, y / length, z / length] as const;
})();
const LEVEL_LIGHT = SUN[2];

/** The ground cut into patches, from the farthest to the nearest. */
export function facets(grid: number[][], side: number, cam: Camera): Facet[] {
  const all: Facet[] = [];
  for (let row = 0; row < side; row++) {
    for (let column = 0; column < side; column++) {
      const [z00, z10, z11, z01] = [grid[row][column], grid[row][column + 1], grid[row + 1][column + 1], grid[row + 1][column]];
      const corners = [cam(column / side, row / side, z00), cam((column + 1) / side, row / side, z10), cam((column + 1) / side, (row + 1) / side, z11), cam(column / side, (row + 1) / side, z01)];
      // The slope of the patch, in the same units as the width of the map, gives its normal and so its light.
      const east = (((z10 - z00) + (z11 - z01)) / 2) * side * Z_SCALE;
      const north = (((z01 - z00) + (z11 - z10)) / 2) * side * Z_SCALE;
      const norm = dmath.hypot(east, north, 1);
      const lit = (-east * SUN[0] - north * SUN[1] + SUN[2]) / norm;
      all.push({
        column, row,
        corners: corners.map(([px, py]): [number, number] => [px, py]),
        depth: corners.reduce((sum, c) => sum + c[2], 0) / 4,
        z: (z00 + z10 + z11 + z01) / 4,
        shadow: Math.min(1, Math.max(0, (LEVEL_LIGHT - lit) / LEVEL_LIGHT)),
      });
    }
  }
  return all.sort((a, b) => a.depth - b.depth);
}

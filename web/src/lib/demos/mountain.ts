import { exp } from "./activations";
import { tr } from "../i18n";
import { dmath } from "../dmath";

// A landscape to walk down: the loss of a model with two parameters, drawn as a map.
// The ground is a sum of bells (Gaussian bumps), so its altitude, its slope and its
// curvature all have a closed form, with no finite difference to blur the arrow. A
// bump of positive height is a summit, of negative height a basin. Session 5 gives the
// descent θ ← θ − η∇L and the warning that a non-convex loss has several valleys; the
// map, the compass words and the sculpting go beyond the slides.
//
// The exponential comes from activations.ts, built from + − × ÷ alone, so a path is
// the same bit for bit in every browser.

export type Bump = { x: number; y: number; height: number; width: number };
export type Relief = Bump[];
export type Point = [number, number];
export type Vec = [number, number];

/** The most bumps a relief can hold, and the extremes a bump can take. */
export const MAX_BUMPS = 8;
export const HEIGHT_MAX = 1.2;
export const WIDTH_MIN = 0.05;
export const WIDTH_MAX = 0.3;

/** Below this steepness the ground counts as flat under the feet. */
export const FLAT = 0.05;
/** How close to the lowest altitude of the map a walk must end to count as having arrived. */
export const NEAR = 0.03;
/** Below this curvature, in every direction, the ground is a plain. */
const PLAIN = 0.5;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const unit = (v: number): number => clamp(v, 0, 1);

/** The height of the ground at (x, y). */
export function altitude(relief: Relief, x: number, y: number): number {
  let z = 0;
  for (const b of relief) {
    const dx = x - b.x;
    const dy = y - b.y;
    z += b.height * exp(-(dx * dx + dy * dy) / (2 * b.width * b.width));
  }
  return z;
}

/** The direction of steepest climb: ∇z = (∂z/∂x, ∂z/∂y). */
export function gradient(relief: Relief, x: number, y: number): Vec {
  let gx = 0;
  let gy = 0;
  for (const b of relief) {
    const dx = x - b.x;
    const dy = y - b.y;
    const w2 = b.width * b.width;
    const k = (-b.height / w2) * exp(-(dx * dx + dy * dy) / (2 * w2));
    gx += k * dx;
    gy += k * dy;
  }
  return [gx, gy];
}

/** How steep the ground is: the length of the gradient. */
export const steepness = (g: Vec): number => Math.sqrt(g[0] * g[0] + g[1] * g[1]);

/** The second derivatives: how fast the slope itself changes. */
export function curvature(relief: Relief, x: number, y: number): { xx: number; xy: number; yy: number } {
  let xx = 0;
  let xy = 0;
  let yy = 0;
  for (const b of relief) {
    const dx = x - b.x;
    const dy = y - b.y;
    const w2 = b.width * b.width;
    const e = (b.height / (w2 * w2)) * exp(-(dx * dx + dy * dy) / (2 * w2));
    xx += e * (dx * dx - w2);
    yy += e * (dy * dy - w2);
    xy += e * dx * dy;
  }
  return { xx, xy, yy };
}

export type Spot = "sommet" | "creux" | "col" | "plat";

/**
 * What the ground is like where the slope vanishes, read from the curvature: a summit
 * bends down every way, a basin up every way, a saddle up one way and down the other.
 * Null where the ground still slopes, or where the curvature cannot tell.
 */
export function spotAt(relief: Relief, x: number, y: number): Spot | null {
  if (steepness(gradient(relief, x, y)) > FLAT) return null;
  const { xx, xy, yy } = curvature(relief, x, y);
  if (Math.max(Math.abs(xx), Math.abs(xy), Math.abs(yy)) < PLAIN) return "plat";
  const det = xx * yy - xy * xy;
  if (det < 0) return "col";
  if (det === 0) return null;
  return xx < 0 ? "sommet" : "creux";
}

const WORDS = tr(
  ["l’est", "le nord-est", "le nord", "le nord-ouest", "l’ouest", "le sud-ouest", "le sud", "le sud-est"],
  ["the east", "the northeast", "the north", "the northwest", "the west", "the southwest", "the south", "the southeast"],
);

/** A direction in words and in degrees, from the east, anticlockwise (the north is up on the map). */
export function heading(g: Vec): { word: string; degrees: number } {
  if (g[0] === 0 && g[1] === 0) return { word: tr("aucune", "none"), degrees: 0 };
  const degrees = ((dmath.atan2(g[1], g[0]) * 180) / Math.PI + 360) % 360;
  return { word: WORDS[Math.round(degrees / 45) % 8], degrees };
}

/** A walk of `steps` steps down the slope, each taking θ − η∇z and stopped by the edge of the map. */
export function descend(relief: Relief, start: Point, eta: number, steps: number): Point[] {
  const path: Point[] = [[start[0], start[1]]];
  for (let k = 0; k < steps; k++) {
    const [x, y] = path[k];
    const [gx, gy] = gradient(relief, x, y);
    path.push([unit(x - eta * gx), unit(y - eta * gy)]);
  }
  return path;
}

export type Run = { path: Point[]; end: Point; altitude: number; slope: number; edge: boolean };

/** A walk, summed up: where it ends, how high, how steep, and whether it touched the edge on the way. */
export function run(relief: Relief, start: Point, eta: number, steps: number): Run {
  const path = descend(relief, start, eta, steps);
  const end = path[path.length - 1];
  return {
    path,
    end,
    altitude: altitude(relief, end[0], end[1]),
    slope: steepness(gradient(relief, end[0], end[1])),
    edge: path.some(([x, y]) => x === 0 || x === 1 || y === 0 || y === 1),
  };
}

/** The lowest ground of the map: a coarse sweep, then a short careful walk from the best cell. */
export function lowest(relief: Relief): { at: Point; altitude: number } {
  const N = 100;
  let best: Point = [0, 0];
  let low = Infinity;
  for (let i = 0; i <= N; i++) {
    for (let j = 0; j <= N; j++) {
      const z = altitude(relief, i / N, j / N);
      if (z < low) { low = z; best = [i / N, j / N]; }
    }
  }
  const [x, y] = descend(relief, best, 0.002, 300).at(-1)!;
  const z = altitude(relief, x, y);
  return z < low ? { at: [x, y], altitude: z } : { at: best, altitude: low };
}

// ---- Sculpting: each helper returns a new relief and leaves the old one alone ----

const replaceAt = (relief: Relief, i: number, bump: Bump): Relief => relief.map((b, k) => (k === i ? bump : b));

/** A bump carried elsewhere, kept inside the map. */
export const moved = (relief: Relief, i: number, x: number, y: number): Relief =>
  replaceAt(relief, i, { ...relief[i], x: unit(x), y: unit(y) });

/** A bump made higher, deeper, wider or narrower, inside what the map can draw. */
export const reshaped = (relief: Relief, i: number, change: { height?: number; width?: number }): Relief =>
  replaceAt(relief, i, {
    ...relief[i],
    height: clamp(change.height ?? relief[i].height, -HEIGHT_MAX, HEIGHT_MAX),
    width: clamp(change.width ?? relief[i].width, WIDTH_MIN, WIDTH_MAX),
  });

/** A summit or a basin put where asked; nothing happens once the map is full. */
export function added(relief: Relief, kind: "sommet" | "creux", x: number, y: number): Relief {
  if (relief.length >= MAX_BUMPS) return relief;
  return [...relief, { x: unit(x), y: unit(y), height: kind === "sommet" ? 0.8 : -0.8, width: 0.13 }];
}

/** A bump taken away; the last one stays, since a map with nothing on it has nothing to show. */
export const removed = (relief: Relief, i: number): Relief => (relief.length <= 1 ? relief : relief.filter((_, k) => k !== i));

// ---- Ready-made reliefs ----

export type Preset = { id: string; name: string; note: string; relief: Relief };

export const PRESETS: Preset[] = [
  {
    id: "deux-vallees",
    name: tr("Deux vallées", "Two valleys"),
    note: tr("Deux creux de profondeurs différentes, séparés par une crête : le point de départ décide où l’on arrive.", "Two basins of different depths, separated by a ridge: the starting point decides where you end up."),
    relief: [
      { x: 0.27, y: 0.68, height: -0.7, width: 0.14 },
      { x: 0.74, y: 0.3, height: -1, width: 0.14 },
      { x: 0.5, y: 0.5, height: 0.6, width: 0.16 },
    ],
  },
  {
    id: "une-cuvette",
    name: tr("Une cuvette", "A basin"),
    note: tr("Un seul creux, large : de partout, la descente arrive au même endroit.", "A single wide basin: from anywhere, the descent ends up in the same place."),
    relief: [{ x: 0.55, y: 0.45, height: -1, width: 0.24 }],
  },
  {
    id: "massif",
    name: tr("Massif", "Massif"),
    note: tr("Plusieurs sommets, deux creux et un col entre eux : un relief rugueux, comme celui d’un vrai réseau.", "Several summits, two basins and a pass between them: rugged terrain, like that of a real network."),
    relief: [
      { x: 0.3, y: 0.65, height: 1, width: 0.16 },
      { x: 0.72, y: 0.35, height: 0.8, width: 0.14 },
      { x: 0.65, y: 0.75, height: -0.7, width: 0.13 },
      { x: 0.25, y: 0.25, height: -0.5, width: 0.12 },
    ],
  },
];

import { FICHES, THEMES, type Fiche, type Theme } from "./catalog";
import { createRng } from "./rng";
import { dmath } from "./dmath";

// The gallery is drawn as a map: each theme is a territory with contour lines,
// each fiche a point in its territory, and a dashed route links the fiches in
// the order the dictionary suggests. All of it is geometry computed here.

export type Pt = [number, number];
export const MAP = { width: 1000, height: 560 };

/** A coast: an ellipse made irregular, the same every time for a given seed. */
export type Shape = { centre: Pt; rx: number; ry: number; seed: number; wobble?: [low: number, span: number] };

const shape = (cx: number, cy: number, rx: number, ry: number, seed: number): Shape => ({ centre: [cx, cy], rx, ry, seed });

/**
 * Seen from afar: where each territory stands, chosen by hand because these places are the
 * landmarks, and the size it reaches when it is full. No two of them touch, even then. In the
 * order of the themes they wind down the map in three rows (right, then left, then right),
 * so that the route from one to the next never passes over a third.
 */
export const WORLD: Record<Theme, Shape> = {
  "Fondations": shape(165, 135, 135, 90, 11),
  "Régression": shape(490, 115, 125, 80, 23),
  "Pénalisation": shape(815, 135, 135, 90, 37),
  "Arbres": shape(670, 310, 100, 72, 41),
  "Classification": shape(335, 305, 125, 70, 71),
  "Réseaux": shape(165, 468, 140, 80, 53),
  "Non supervisé": shape(500, 470, 160, 82, 67),
  "Texte": shape(835, 468, 135, 80, 83),
};

/** The most fiches one territory can show up close; past it, the theme has to be split. */
export const CAPACITY = 24;

/** A territory seen from afar: the more fiches it holds, the larger, up to its own maximum. */
export function sized(theme: Theme, count: number): Shape {
  const full = WORLD[theme];
  const share = Math.min(1, 0.55 + 0.45 * Math.sqrt(count / CAPACITY));
  return { ...full, rx: full.rx * share, ry: full.ry * share };
}

/** A territory seen up close: it fills the frame, with a calmer coast so that every name stays inside. */
export const field = (theme: Theme): Shape => ({ ...shape(500, 285, 495, 272, WORLD[theme].seed), wobble: [0.95, 0.05] });

/** What a point takes up close: the width of its name, its rings above, three lines of name below. */
const CELL = { width: 138, up: 21, down: 66, pitch: 94 };
/** The ellipse the points are kept in, inside the coast. */
const INNER = { x: 500, y: 285, rx: 470, ry: 255 };

type Row = { y: number; half: number; room: number };

function rowsOf(count: number): { rows: Row[]; pitch: number } {
  const pitch = Math.min(160, Math.max(CELL.pitch, 420 / count));
  const first = INNER.y - ((count - 1) * pitch + CELL.up + CELL.down) / 2 + CELL.up;
  const rows = Array.from({ length: count }, (_, i) => {
    const y = first + i * pitch;
    // The row is as wide as the ellipse where the cell reaches furthest from the middle.
    const far = Math.max(Math.abs(y - INNER.y), Math.abs(y + 45 - INNER.y));
    const half = INNER.rx * Math.sqrt(Math.max(0, 1 - dmath.pow(far / INNER.ry / 1.12, 2)));
    return { y, half, room: Math.floor((2 * half) / CELL.width) };
  });
  return { rows, pitch };
}

/** How many points go on each row: in proportion to its room, the largest remainders served first. */
function shares(count: number, rows: Row[]): number[] {
  const room = rows.reduce((total, r) => total + r.room, 0);
  const exact = rows.map((r) => (count * r.room) / room);
  const taken = exact.map(Math.floor);
  let left = count - taken.reduce((a, b) => a + b, 0);
  const order = rows.map((_, i) => i).sort((a, b) => (exact[b] % 1) - (exact[a] % 1));
  for (const i of order) {
    if (left === 0) break;
    if (taken[i] < rows[i].room) {
      taken[i]++;
      left--;
    }
  }
  return taken;
}

/** The points of a territory seen up close, in the order of the route: row by row, there and back. */
export function place(count: number): Pt[] {
  if (count === 0) return [];
  if (count > CAPACITY) throw new Error(`Plus de ${CAPACITY} fiches : divisez le thème.`);
  for (let k = Math.min(5, Math.max(1, Math.round(Math.sqrt(count / 2)))); k <= 5; k++) {
    const { rows, pitch } = rowsOf(k);
    if (rows.reduce((total, r) => total + r.room, 0) < count) continue;
    const taken = shares(count, rows);
    return rows.flatMap((row, i) => {
      const m = taken[i];
      const step = Math.min(230, (2 * row.half) / m);
      const xs = Array.from({ length: m }, (_, j) => INNER.x + (j - (m - 1) / 2) * step);
      if (i % 2) xs.reverse();
      const stagger = m > 1 ? Math.min(24, (pitch - CELL.pitch) / 2) : 0;
      return xs.map((x, j): Pt => [x, row.y + (j % 2 ? stagger : -stagger)]);
    });
  }
  throw new Error(`Impossible de placer ${count} fiches : divisez le thème.`);
}

/** The marks of a point seen from afar: its dot, then the first and the second ring of its level. */
export const MARK = { point: 4, inner: 7, ring: 10 };

/** Where the number of fiches is written, near the bottom of a territory seen from afar. */
export const countAt = ({ centre: [x, y], ry }: Shape): Pt => [x, y + ry * 0.7];

/** How much the marks must shrink so that the closest two of these points keep their rings apart. */
export function markScale(points: Pt[]): number {
  let closest = Infinity;
  points.forEach(([x, y], i) => points.slice(i + 1).forEach(([u, v]) => (closest = Math.min(closest, dmath.hypot(x - u, y - v)))));
  return Math.min(1, closest / (2 * MARK.ring));
}

/** The same arrangement, seen from afar: brought inside the territory at its present size, above its count. */
export function miniature(theme: Theme, count: number): Pt[] {
  const close = field(theme);
  const afar = sized(theme, count);
  return place(count).map(([x, y]): Pt => [
    afar.centre[0] + ((x - close.centre[0]) / close.rx) * afar.rx * 0.8,
    afar.centre[1] + (((y - close.centre[1]) / close.ry) * 0.75 - 0.15) * afar.ry, // flattened and raised, clear of the count
  ]);
}

/** A name cut at its spaces into lines short enough to sit under a point. */
export function wrapName(name: string): string[] {
  const lines: string[] = [];
  for (const word of name.split(" ")) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + 1 + word.length <= 16) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/** The themes just before and just after one on the suggested route. */
export function neighbourThemes(theme: Theme): { before: Theme | null; after: Theme | null } {
  const i = THEMES.indexOf(theme);
  return { before: THEMES[i - 1] ?? null, after: THEMES[i + 1] ?? null };
}

/** The elevation of a contour ring, as the share of the territory's outline. */
export const RING_SCALES = [1, 0.74, 0.5, 0.27];

const fixed = (v: number) => v.toFixed(1);

/** A smooth curve through the points (Catmull-Rom turned into cubic Béziers), closed or open. */
export function smooth(points: Pt[], closed: boolean): string {
  const n = points.length;
  const at = (i: number): Pt => (closed ? points[(i + n) % n] : points[Math.min(n - 1, Math.max(0, i))]);
  let d = `M${fixed(points[0][0])} ${fixed(points[0][1])}`;
  const segments = closed ? n : n - 1;
  for (let i = 0; i < segments; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${fixed(c1[0])} ${fixed(c1[1])} ${fixed(c2[0])} ${fixed(c2[1])} ${fixed(p2[0])} ${fixed(p2[1])}`;
  }
  return closed ? `${d}Z` : d;
}

/** The outline of a shape, slightly irregular, the same every time. */
export function outlineOf({ centre, rx, ry, seed, wobble: [low, span] = [0.86, 0.16] }: Shape): Pt[] {
  const rng = createRng(seed);
  const count = 10;
  return Array.from({ length: count }, (_, k) => {
    const angle = (2 * Math.PI * k) / count;
    const wobble = low + span * rng();
    return [centre[0] + dmath.cos(angle) * rx * wobble, centre[1] + dmath.sin(angle) * ry * wobble] as Pt;
  });
}

/** The contour lines of a shape, from the outer one to the summit. */
export function contours(of: Shape): string[] {
  const { centre } = of;
  const base = outlineOf(of);
  return RING_SCALES.map((scale) =>
    smooth(base.map(([x, y]) => [centre[0] + (x - centre[0]) * scale, centre[1] + (y - centre[1]) * scale] as Pt), true),
  );
}

/** The window that frames one shape. */
export function viewBoxOf({ centre, rx, ry }: Shape): string {
  const pad = 12;
  return `${centre[0] - rx - pad} ${centre[1] - ry - pad} ${2 * (rx + pad)} ${2 * (ry + pad)}`;
}

/** How many rings stand around a point: none for a beginner fiche, two for an advanced one. */
export const altitude = (level: "Débutant" | "Intermédiaire" | "Avancé"): number =>
  level === "Débutant" ? 0 : level === "Intermédiaire" ? 1 : 2;

/** The fiches just before and just after one on the suggested route. */
export function neighbours(name: string): { before: Fiche | null; after: Fiche | null } {
  const i = FICHES.findIndex((f) => f.name === name);
  return { before: FICHES[i - 1] ?? null, after: FICHES[i + 1] ?? null };
}

/** A name to be written from `x`, `width` long, on the line `y`. */
export type Name = { x: number; y: number; width: number };

/** Moved under a name, a name can be found a hair less than a line away: that much is not covering it. */
const ROUNDING = 1e-6;

/** The lines the names are written on, each moved down just enough not to cover a name above it. */
export function spread(names: Name[], height: number): number[] {
  const lines = names.map((n) => n.y);
  const done: number[] = [];
  const order = names.map((_, i) => i).sort((a, b) => names[a].y - names[b].y);
  for (const i of order) {
    const { x, width } = names[i];
    let covered;
    while ((covered = done.find((j) => x < names[j].x + names[j].width && names[j].x < x + width && Math.abs(lines[i] - lines[j]) < height - ROUNDING)) !== undefined) {
      lines[i] = lines[covered] + height;
    }
    done.push(i);
  }
  return lines;
}

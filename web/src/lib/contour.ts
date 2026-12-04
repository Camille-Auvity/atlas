// Level lines on the unit square, by marching squares: the field is read at the
// corners of a grid, and each cell the level crosses gets a straight piece.

export type Segment = [from: number[], to: number[]];

export function contour(field: (point: number[]) => number, side: number, level: number): Segment[] {
  const values = Array.from({ length: side + 1 }, (_, row) =>
    Array.from({ length: side + 1 }, (_, column) => field([column / side, row / side]) - level));
  const segments: Segment[] = [];
  for (let row = 0; row < side; row++) {
    for (let column = 0; column < side; column++) {
      // The four corners of the cell, in turn.
      const corners = [[column, row], [column + 1, row], [column + 1, row + 1], [column, row + 1]];
      const crossings: number[][] = [];
      corners.forEach(([c, r], i) => {
        const [d, s] = corners[(i + 1) % 4];
        const a = values[r][c];
        const b = values[s][d];
        if (a > 0 !== b > 0) {
          const t = a / (a - b);
          crossings.push([(c + t * (d - c)) / side, (r + t * (s - r)) / side]);
        }
      });
      for (let i = 1; i < crossings.length; i += 2) segments.push([crossings[i - 1], crossings[i]]);
    }
  }
  return segments;
}

/** The pieces chained where they share an end, each chain being one unbroken line. */
export function joined(segments: Segment[]): number[][][] {
  const key = (p: number[]) => `${p[0].toFixed(9)} ${p[1].toFixed(9)}`;
  const meeting = new Map<string, number[]>();
  segments.forEach((segment, i) => segment.forEach((p) => meeting.set(key(p), [...(meeting.get(key(p)) ?? []), i])));
  const used = segments.map(() => false);
  const walk = (from: number[]) => {
    const run: number[][] = [];
    let end = from;
    for (;;) {
      const next = meeting.get(key(end))!.find((i) => !used[i]);
      if (next === undefined) return run;
      used[next] = true;
      const [a, b] = segments[next];
      end = key(a) === key(end) ? b : a;
      run.push(end);
    }
  };
  const lines: number[][][] = [];
  segments.forEach(([a, b], i) => {
    if (used[i]) return;
    used[i] = true;
    const ahead = walk(b);
    const behind = walk(a);
    lines.push([...behind.reverse(), a, b, ...ahead]);
  });
  return lines;
}

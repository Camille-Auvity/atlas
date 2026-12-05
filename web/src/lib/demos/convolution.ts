// A small filter slid over an image. As in neural networks, the filter is laid as it is, not flipped.

export type Grid = number[][];

const grid = (rows: number, columns: number, value: (r: number, c: number) => number): Grid =>
  Array.from({ length: rows }, (_, r) => Array.from({ length: columns }, (_, c) => value(r, c)));

export const sumOf = (g: Grid): number => g.reduce((t, row) => t + row.reduce((a, b) => a + b, 0), 0);

/** The same weights with their mean taken away: they sum to nothing. */
export function centred(filter: Grid): Grid {
  const mean = sumOf(filter) / (filter.length * filter[0].length);
  return filter.map((row) => row.map((w) => w - mean));
}

export const windowAt = (image: Grid, row: number, column: number, size: number): Grid =>
  grid(size, size, (r, c) => image[row + r][column + c]);

/** Side of the map made from an image of side `n` by a filter of side `k`. */
export const outputSide = (n: number, k: number, stride: number, pad: number): number => Math.floor((n + 2 * pad - k) / stride) + 1;

/** Columns of the padded image that no window ever reaches. */
export const unread = (n: number, k: number, stride: number, pad: number): number => (n + 2 * pad - k) % stride;

/** The weights and biases of a layer that links every input to every output. */
export const denseWeights = (inputs: number, outputs: number): number => inputs * outputs + outputs;

export function convolve(image: Grid, filter: Grid, { stride = 1, pad = 0 }: { stride?: number; pad?: number } = {}): Grid {
  const [height, width, k] = [image.length, image[0].length, filter.length];
  const read = (r: number, c: number) => image[r - pad]?.[c - pad] ?? 0;
  return grid(outputSide(height, k, stride, pad), outputSide(width, k, stride, pad), (i, j) => {
    let total = 0;
    for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) total += filter[a][b] * read(i * stride + a, j * stride + b);
    return total;
  });
}

export type FilterId = "vertical" | "horizontal" | "blur" | "sharpen";

export const FILTERS: Record<FilterId, Grid> = {
  vertical: [[-1, 0, 1], [-1, 0, 1], [-1, 0, 1]],
  horizontal: [[-1, -1, -1], [0, 0, 0], [1, 1, 1]],
  blur: grid(3, 3, () => 1 / 9),
  sharpen: [[0, -1, 0], [-1, 5, -1], [0, -1, 0]],
};

/** A bright square of four by four in a dark image of eight by eight. */
export const SQUARE: Grid = grid(8, 8, (r, c) => (r >= 2 && r <= 5 && c >= 2 && c <= 5 ? 1 : 0));

/** A square, an upright bar, a flat bar and a slanted line. */
export const SHAPES: Grid = grid(16, 16, (r, c) =>
  (r >= 2 && r <= 6 && c >= 2 && c <= 6)
  || (c === 12 && r >= 2 && r <= 9)
  || (r === 12 && c >= 2 && c <= 8)
  || (r - c === 1 && c >= 9 && c <= 13)
    ? 1 : 0);

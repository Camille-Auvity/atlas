/** What is answered at the centre of each cell of the unit square cut in side × side, row by row from the bottom. */
export const cellMap = (side: number, says: (point: number[]) => boolean): boolean[] =>
  Array.from({ length: side * side }, (_, c) => says([((c % side) + 0.5) / side, (Math.floor(c / side) + 0.5) / side]));

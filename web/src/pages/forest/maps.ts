import { useMemo } from "react";
import { CELLS } from "../../components/lab/featureView";
import { probabilityOf, type Forest } from "../../lib/demos/cart";

/** The average of the first `size` maps, cell by cell. */
export const averageOf = (maps: number[][], size: number): number[] => CELLS.map((_, c) => maps.slice(0, size).reduce((s, m) => s + m[c], 0) / size);

/** The map of every tree of a forest, and the average of the first `size`. */
export function useMaps(forest: Forest, size: number): { maps: number[][]; average: number[] } {
  const maps = useMemo(() => forest.trees.map((tree) => CELLS.map((c) => probabilityOf(tree, c))), [forest]);
  const average = useMemo(() => averageOf(maps, size), [maps, size]);
  return { maps, average };
}

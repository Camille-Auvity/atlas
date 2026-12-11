import { useMemo } from "react";
import { CELLS } from "../../components/lab/featureView";
import type { IsoRun } from "../../lib/challenges/isolation";
import { pathLength, scoreOfPath } from "../../lib/demos/isolation";

const clamp = (v: number) => Math.max(0, Math.min(1, v));
/** How anomalous a score looks, from 0 (0.4 and below: a point in the thick of the cloud) to 1 (0.85 and above). */
export const shade = (score: number) => clamp((score - 0.4) / 0.45);

/** The path length of every cell of the plane, tree by tree. */
export function usePathMaps(run: IsoRun): number[][] {
  return useMemo(() => run.forest.trees.map((tree) => CELLS.map((c) => pathLength(tree, c))), [run]);
}

/** The shade of every cell for the average of the first `size` trees. */
export const scoreMap = (maps: number[][], size: number, subsample: number): number[] =>
  CELLS.map((_, c) => shade(scoreOfPath(maps.slice(0, size).reduce((s, m) => s + m[c], 0) / size, subsample)));

/** The as many highest scores as there are planted anomalies. */
export const topFlags = (run: IsoRun): boolean[] => {
  const order = run.scores.map((_, i) => i).sort((a, b) => run.scores[b] - run.scores[a] || a - b);
  const flags = run.scores.map(() => false);
  for (const i of order.slice(0, run.planted)) flags[i] = true;
  return flags;
};

import { lofRun } from "../../lib/challenges/lof";
import type { Method, World } from "../../lib/demos/lof";

/** The as many highest scores as there are planted anomalies. */
export function topFlags(world: World, k: number, method: Method): boolean[] {
  const run = lofRun({ world, k, method });
  const order = run.scores.map((_, i) => i).sort((a, b) => run.scores[b] - run.scores[a] || a - b);
  const flags = run.scores.map(() => false);
  for (const i of order.slice(0, run.planted)) flags[i] = true;
  return flags;
}

import { FIRST } from "../../lib/challenges/gaussian";
import { fitGp, GRID, sampleCurves, turns } from "../../lib/demos/gaussian";

const kept = new Map<number, number>();
/** How many times a curve drawn from the prior turns round, on average, over the range of the chart. */
export function meanTurns(length: number): number {
  let found = kept.get(length);
  if (found === undefined) {
    const prior = fitGp([], [], { ...FIRST, length });
    const curves = sampleCurves(prior, GRID, 24, 7);
    found = curves.reduce((t, c) => t + turns(c), 0) / curves.length;
    kept.set(length, found);
  }
  return found;
}

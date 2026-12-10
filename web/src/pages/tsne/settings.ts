import { GROUP_COLORS } from "../../components/lab/view";
import { PLANE } from "../../lib/challenges/tsne";
import { affinities, squaredDistances } from "../../lib/demos/tsne";
import { percentOf } from "../../lib/format";
import { dmath } from "../../lib/dmath";

export const percent = (v: number) => percentOf(v);
export const tenth = (v: number) => percentOf(v, 1);
export const groupColour = (truth: number[]) => (i: number) => GROUP_COLORS[truth[i] % GROUP_COLORS.length];

export const PLANE_D2 = squaredDistances(PLANE.points);

/** The width of each point's bell at a perplexity, for the typical one to be told. */
export function typicalWidth(perplexity: number): number {
  const widths = PLANE.points.map((_, i) => affinities(PLANE_D2, i, perplexity).sigma).sort((a, b) => a - b);
  return widths[Math.floor(widths.length / 2)];
}

/** How many neighbours, the heaviest first, make up nine tenths of the weights. */
export function heard(weights: number[]): number {
  let sum = 0;
  return [...weights].sort((a, b) => b - a).findIndex((w) => (sum += w) >= 0.9) + 1;
}

/** Three neighbours on a line, weighed by hand with a bell of width 1. */
export const HAND = [1, 2, 3];
const normed = (v: number[]) => v.map((x) => x / v.reduce((a, b) => a + b, 0));
export const HAND_BELL = normed(HAND.map((d) => dmath.exp(-(d * d) / 2)));
export const HAND_MAP = normed(HAND.map((d) => 1 / (1 + d * d)));
export const HAND_PERPLEXITY = dmath.pow(2, -HAND_BELL.reduce((t, p) => t + p * dmath.log2(p), 0));

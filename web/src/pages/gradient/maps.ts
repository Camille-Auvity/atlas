import { lossRun } from "../../lib/challenges/gradient";
import { predictAt } from "../../lib/demos/boosting";
import { gradientOf, type Loss } from "../../lib/demos/gradient";

/** What is left of every point after `added` trees, and what the next tree is asked to learn about it. */
export function leftAfter(loss: Loss, wild: boolean, added: number): { x: number; r: number; g: number; wild: boolean }[] {
  const run = lossRun(loss, wild);
  const clean = lossRun(loss, false).train;
  return run.train.map((p, i) => {
    const r = p.y - predictAt(run.model, p.x, added);
    return { x: p.x, r, g: gradientOf(loss, r), wild: Math.abs(p.y - clean[i].y) > 1 };
  });
}

/** The pull of the most wild point against that of a typical one, after `added` trees: the absolute gradients, the largest against the median of the others. */
export function pullRatio(loss: Loss, added: number): { wild: number; typical: number; ratio: number } {
  const left = leftAfter(loss, true, added);
  const wild = Math.max(...left.filter((p) => p.wild).map((p) => Math.abs(p.g)));
  const others = left.filter((p) => !p.wild).map((p) => Math.abs(p.g)).sort((a, b) => a - b);
  const typical = others[others.length >> 1];
  return { wild, typical, ratio: wild / typical };
}

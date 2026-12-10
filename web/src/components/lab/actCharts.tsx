import type { JSX } from "react";
import { EPOCHS, slope, SMOOTH, smoothed, value, type Fn } from "../../lib/demos/activations";
import { tr } from "../../lib/i18n";
import { Frame } from "./neuronCharts";
import { AMBER, LINE, MINT, MUTED, TEXT } from "./view";
import { strokePatterns } from "./patterns";

const STEPS = 240;
const SUMS: [number, number] = [-6, 6];
// The corner of the ReLU must fall on a sampled point.
const along = Array.from({ length: STEPS + 1 }, (_, i) => SUMS[0] + (i * (SUMS[1] - SUMS[0])) / STEPS);

/** A function in mint and its slope in amber, with the sum the neuron has reached. */
export function ShapePlot({ fn, z, onPick, label }: { fn: Fn; z: number; onPick: (v: number) => void; label: string }): JSX.Element {
  const bounded = fn === "sigmoid" || fn === "tanh";
  const ys: [number, number] = bounded ? [-1.2, 1.2] : [-1, 6];
  const yTicks = bounded ? [-1, -0.5, 0, 0.5, 1] : [0, 1, 2, 3, 4, 5, 6];
  return (
    <Frame xs={SUMS} ys={ys} xTicks={[-6, -4, -2, 0, 2, 4, 6]} yTicks={yTicks} across={tr("somme z", "sum z")} label={label} onPick={onPick}>
      {(x, y) => {
        const line = (f: (v: number) => number) => along.map((v) => `${x(v)},${y(f(v))}`).join(" ");
        return (
          <>
            <line x1={x(SUMS[0])} x2={x(SUMS[1])} y1={y(0)} y2={y(0)} stroke={MUTED} strokeWidth={1} />
            <line x1={x(z)} x2={x(z)} y1={y(ys[0])} y2={y(ys[1])} stroke={LINE} strokeWidth={1.4} />
            <polyline points={line((v) => value(fn, v))} fill="none" stroke={MINT} strokeWidth={2.8} />
            <polyline points={line((v) => slope(fn, v))} fill="none" stroke={AMBER} strokeWidth={2.4} strokeDasharray="7 4" />
            <circle cx={x(z)} cy={y(value(fn, z))} r={6} fill={TEXT} />
            <circle cx={x(z)} cy={y(slope(fn, z))} r={5} fill={AMBER} />
          </>
        );
      }}
    </Frame>
  );
}

/**
 * The loss along the epochs, one line per run, against that of a network answering always the same.
 * With mini-batches one epoch jumps far from the next: each point is a mean of the last SMOOTH.
 */
export function LossRuns({ runs, constant, label }: {
  runs: { name: string; color: string; losses: number[]; dashed?: boolean }[]; constant: number; label: string;
}): JSX.Element {
  const top = 0.8;
  const patterns = strokePatterns(runs);
  return (
    <Frame xs={[0, EPOCHS]} ys={[0, top]} xTicks={[0, 25, 50, 75, 100]} yTicks={[0, 0.2, 0.4, 0.6, 0.8]} across={tr("époques", "epochs")} label={label}>
      {(x, y) => (
        <>
          <line x1={x(0)} x2={x(EPOCHS)} y1={y(constant)} y2={y(constant)} stroke={TEXT} strokeWidth={1.4} strokeDasharray="3 4" />
          <text x={x(EPOCHS)} y={y(constant) - 8} fill={MUTED} fontSize={12} textAnchor="end">{tr("répondre toujours pareil", "always answering the same")}</text>
          {runs.map((r, k) => (
            <polyline key={r.name} fill="none" stroke={r.color} strokeWidth={2.5} strokeDasharray={patterns[k]}
              // A run that has blown up stops where its loss stops being a number.
              points={smoothed(r.losses, SMOOTH).map((v, i) => (Number.isFinite(v) ? `${x(i)},${y(Math.min(v, top * 1.2))}` : "")).join(" ")} />
          ))}
        </>
      )}
    </Frame>
  );
}

import type { JSX } from "react";
import type { BoundaryRun } from "../../lib/challenges/losses";
import { lineAt, type Line } from "../../lib/demos/linear";
import { marginLoss, probabilityLoss, probabilitySlope, residualLoss, type MarginLoss, type ProbabilityLoss, type RegressionLoss } from "../../lib/demos/losses";
import type { Point } from "../../lib/demos/penalized";
import { LINE_COLORS, LINE_PATTERNS, MARGIN_COLORS, MARGIN_PATTERNS, PROBABILITY_COLORS, PROBABILITY_PATTERNS } from "./lossColors";
import { isNarrow } from "./frame";
import { Frame } from "./neuronCharts";
import { Plot, type SvgHandlers } from "./Plot";
import { AMBER, BG, CORAL, curve, cx, cy, LINE, MINT, MUTED, SKY, TEXT } from "./view";
import { tr } from "../../lib/i18n";
import { dashOf, type PatternName } from "./patterns";

/** The key of a chart: a swatch and a name for each line, the swatch drawn with the line's pattern when it is not solid. */
export function Legend({ entries }: { entries: [colour: string, name: string, pattern?: PatternName][] }): JSX.Element {
  return <div className="legend">{entries.map(([colour, name, pattern]) => <span key={name}><i className={pattern} style={{ background: colour }} /><b>{name}</b></span>)}</div>;
}

export type DrawnLine = { line: Line; colour: string; dashed?: boolean; thin?: boolean; pattern?: PatternName };

/** The observations, the one set apart ringed, and the lines chosen on them. */
export function LinesPlot({ points, lines, label, handlers }: { points: Point[]; lines: DrawnLine[]; label: string; handlers?: SvgHandlers }): JSX.Element {
  const lone = points[points.length - 1];
  return (
    <Plot label={label} handlers={handlers}>
      {lines.map(({ line, colour, dashed, thin, pattern }, i) => (
        <polyline key={i} points={curve((x) => lineAt(line, x))} fill="none" stroke={colour} strokeWidth={thin ? 1.8 : 3} strokeDasharray={pattern ? dashOf(pattern) : dashed ? "8 6" : undefined} />
      ))}
      {points.slice(0, -1).map((p, i) => <circle key={i} cx={cx(p.x)} cy={cy(p.y)} r={6} fill={SKY} stroke={BG} strokeWidth={2} />)}
      <circle data-lone cx={cx(lone.x)} cy={cy(lone.y)} r={9} fill={SKY} stroke={TEXT} strokeWidth={3} cursor={handlers ? "grab" : undefined} />
    </Plot>
  );
}

const along = (from: number, to: number, n = 240) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
const path = (inputs: number[], f: (v: number) => number, x: (v: number) => number, y: (v: number) => number) =>
  inputs.map((v) => `${x(v)},${y(f(v))}`).join(" ");

const REGRESSION: RegressionLoss[] = ["squared", "absolute", "huber"];
const TALLEST = 9;

/** What each loss charges for a miss; the upright marks the miss of the point set apart from the line of the others. */
export function ResidualCurves({ miss, delta, label }: { miss: number; delta: number; label: string }): JSX.Element {
  return (
    <Frame xs={[-3, 3]} ys={[0, TALLEST]} xTicks={[-3, -2, -1, 0, 1, 2, 3]} yTicks={[0, 3, 6, 9]} across={tr("écart r = y − ŷ", "gap r = y − ŷ")} label={label}>
      {(x, y) => (
        <>
          <line x1={x(miss)} x2={x(miss)} y1={y(0)} y2={y(TALLEST)} stroke={MUTED} strokeDasharray="5 5" />
          {REGRESSION.map((loss) => <polyline key={loss} points={path(along(-3, 3), (r) => residualLoss(loss, r, delta), x, y)} fill="none" stroke={LINE_COLORS[loss]} strokeWidth={2.6} strokeDasharray={dashOf(LINE_PATTERNS[loss])} />)}
          {REGRESSION.map((loss) => <circle key={loss} cx={x(miss)} cy={y(Math.min(TALLEST, residualLoss(loss, miss, delta)))} r={5.5} fill={LINE_COLORS[loss]} stroke={BG} strokeWidth={1.5} />)}
        </>
      )}
    </Frame>
  );
}

const MARGINS: MarginLoss[] = ["squared", "logistic", "hinge", "zeroOne"];

/** The four losses along the margin, and what each charges where the point stands. */
export function MarginCurves({ m, onPick, label }: { m: number; onPick: (v: number) => void; label: string }): JSX.Element {
  return (
    <Frame xs={[-2, 3]} ys={[0, 4.4]} xTicks={[-2, -1, 0, 1, 2, 3]} yTicks={[0, 1, 2, 3, 4]} across={tr("marge du point", "margin of the point")} label={label} onPick={onPick}>
      {(x, y) => (
        <>
          <line x1={x(0)} x2={x(0)} y1={y(0)} y2={y(4.4)} stroke={MUTED} strokeDasharray="5 5" />
          <text x={x(0) - 10} y={y(4.15)} fill={MUTED} fontSize={12} textAnchor="end">{tr("mal classé", "misclassified")}</text>
          <text x={x(0) + 10} y={y(4.15)} fill={MUTED} fontSize={12}>{tr("bien classé", "correctly classified")}</text>
          {MARGINS.map((loss) => (
            <polyline key={loss} fill="none" stroke={MARGIN_COLORS[loss]} strokeWidth={2.6} strokeDasharray={dashOf(MARGIN_PATTERNS[loss])}
              points={loss === "zeroOne" ? [[-2, 1], [0, 1], [0, 0], [3, 0]].map(([u, v]) => `${x(u)},${y(v)}`).join(" ") : path(along(-2, 3), (v) => marginLoss(loss, v), x, y)} />
          ))}
          <line x1={x(m)} x2={x(m)} y1={y(0)} y2={y(4.4)} stroke={AMBER} strokeWidth={1.6} />
          {MARGINS.map((loss) => <circle key={loss} cx={x(m)} cy={y(Math.min(4.4, marginLoss(loss, m)))} r={5.5} fill={MARGIN_COLORS[loss]} stroke={BG} strokeWidth={1.5} />)}
        </>
      )}
    </Frame>
  );
}

/**
 * Two classes on one variable, each point at the height of its answer, +1 or −1,
 * and the score a + b·x fitted on them. The class said changes where the score is nothing.
 */
export function BoundaryPlot({ run, before, label }: { run: BoundaryRun; before: number; label: string }): JSX.Element {
  const wrong = new Set(run.wrong);
  // Smaller on a phone, where the points near the frontier would otherwise run into one another.
  const r = isNarrow() ? 3.2 : 5;
  return (
    <Frame xs={[-1.6, 5.4]} ys={[-1.8, 1.8]} xTicks={[-1, 0, 1, 2, 3, 4, 5]} yTicks={[-1, 0, 1]} across={tr("variable x", "feature x")} label={label}>
      {(x, y) => (
        <>
          <line x1={x(-1.6)} x2={x(5.4)} y1={y(0)} y2={y(0)} stroke={LINE} strokeWidth={2} />
          <line x1={x(before)} x2={x(before)} y1={y(-1.8)} y2={y(1.8)} stroke={MUTED} strokeWidth={1.6} strokeDasharray="5 5" />
          <line data-threshold x1={x(run.threshold)} x2={x(run.threshold)} y1={y(-1.8)} y2={y(1.8)} stroke={AMBER} strokeWidth={2.4} />
          <line x1={x(-1.6)} y1={y(lineAt(run.line, -1.6))} x2={x(5.4)} y2={y(lineAt(run.line, 5.4))} stroke={TEXT} strokeWidth={2} />
          {run.data.map((p, i) => {
            // Outlined rather than ringed: the points near the frontier stand close together.
            const marked = wrong.has(i) ? { stroke: TEXT, strokeWidth: r * 0.48, "data-wrong": true } : {};
            return p.y > 0
              ? <circle key={i} cx={x(p.x)} cy={y(p.y)} r={r} fill={SKY} {...marked} />
              : <rect key={i} x={x(p.x) - 0.9 * r} y={y(p.y) - 0.9 * r} width={1.8 * r} height={1.8 * r} fill={CORAL} {...marked} />;
          })}
        </>
      )}
    </Frame>
  );
}

const SCORES = along(-8, 8);
const CEILING = 8.5;
const LOSSES: ProbabilityLoss[] = ["cross", "squared"];

/** The two losses along the score, for an answer that is yes, each with its tangent where the model stands. */
export function ProbabilityCurves({ z, label }: { z: number; label: string }): JSX.Element {
  return (
    <Frame xs={[-8, 8]} ys={[-0.25, CEILING]} xTicks={[-8, -4, 0, 4, 8]} yTicks={[0, 2, 4, 6, 8]} across={tr("score z du modèle", "model score z")} label={label}>
      {(x, y) => (
        <>
          {LOSSES.map((loss) => <polyline key={loss} points={path(SCORES, (v) => probabilityLoss(loss, v), x, y)} fill="none" stroke={PROBABILITY_COLORS[loss]} strokeWidth={2.4} strokeDasharray={dashOf(PROBABILITY_PATTERNS[loss])} />)}
          {LOSSES.map((loss) => {
            const here = probabilityLoss(loss, z);
            const slope = probabilitySlope(loss, z);
            return (
              <g key={loss}>
                <line data-tangent x1={x(z - 1.8)} y1={y(here - 1.8 * slope)} x2={x(z + 1.8)} y2={y(here + 1.8 * slope)} stroke={AMBER} strokeWidth={3} />
                <circle cx={x(z)} cy={y(here)} r={6} fill={PROBABILITY_COLORS[loss]} stroke={TEXT} strokeWidth={2} />
              </g>
            );
          })}
        </>
      )}
    </Frame>
  );
}

/** The probability given to the right answer, step after step down the slope. */
export function StepsTrace({ probabilities, colour, label }: { probabilities: number[]; colour: string; label: string }): JSX.Element {
  const last = probabilities.length - 1;
  return (
    <Frame xs={[0, last]} ys={[-0.04, 1.04]} xTicks={[0, last / 4, last / 2, (3 * last) / 4, last]} yTicks={[0, 0.5, 1]} across={tr("pas de descente", "descent step")} label={label}>
      {(x, y) => (
        <>
          <line x1={x(0)} x2={x(last)} y1={y(0.5)} y2={y(0.5)} stroke={MINT} strokeWidth={1.8} strokeDasharray="6 4" />
          <text x={x(last)} y={y(0.5) - 7} fill={MINT} fontSize={12} textAnchor="end">{tr("à atteindre : 50 %", "to reach: 50%")}</text>
          <polyline points={probabilities.map((p, i) => `${x(i)},${y(p)}`).join(" ")} fill="none" stroke={colour} strokeWidth={2.4} />
          {probabilities.map((p, i) => <circle key={i} cx={x(i)} cy={y(p)} r={4} fill={colour} />)}
        </>
      )}
    </Frame>
  );
}

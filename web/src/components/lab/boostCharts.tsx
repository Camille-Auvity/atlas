import { useId, type JSX } from "react";
import type { Pair, Stump } from "../../lib/demos/boosting";
import { DISK, truth } from "../../lib/demos/boosting";
import type { Row } from "../../lib/demos/cart";
import { num, powers } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { chartWidth as W, isNarrow } from "./frame";
import { PLANE_H, TICKS, unitPlane } from "./unitPlane";
import { AMBER, BG, CORAL, join, LINE, MINT, MUTED, SKY } from "./view";

const L = 44;
const R = 16;
const T = 14;
const B = 30;

const XS = Array.from({ length: 401 }, (_, i) => i / 400);

/** A chart over x in [0, 1] and y between two bounds, with its frame. */
function Frame({ height, low, high, step, label, children }: {
  height: number; low: number; high: number; step: number; label: string;
  children: (x: (v: number) => number, y: (v: number) => number) => JSX.Element;
}): JSX.Element {
  const clip = useId();
  const x = (v: number) => L + v * (W - L - R);
  const y = (v: number) => T + ((high - v) / (high - low)) * (height - T - B);
  const ticks = Array.from({ length: Math.floor(high / step) - Math.ceil(low / step) + 1 }, (_, i) => (Math.ceil(low / step) + i) * step);
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label}>
      <defs><clipPath id={clip}><rect x={L} y={T} width={W - L - R} height={height - T - B} /></clipPath></defs>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={L} y1={y(v)} x2={W - R} y2={y(v)} stroke={v === 0 ? MUTED : LINE} />
          <text x={L - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{num(v, 0)}</text>
        </g>
      ))}
      {[0, 0.25, 0.5, 0.75, 1].map((v) => <text key={v} x={x(v)} y={height - 10} fill={MUTED} fontSize={12} textAnchor="middle">{powers(v)}</text>)}
      <g clipPath={`url(#${clip})`}>{children(x, y)}</g>
    </svg>
  );
}

/** The points, the relation they come from, and what the trees added so far predict. */
export function FitChart({ points, predict, low = -2, high = 2.5, wild = [] }: {
  points: Pair[]; predict: (x: number) => number;
  /** The vertical bounds of the chart. */
  low?: number; high?: number;
  /** The points pushed away on purpose, drawn in another colour. */
  wild?: Pair[];
}): JSX.Element {
  return (
    <Frame height={isNarrow() ? 280 : 340} low={low} high={high} step={1} label={tr("Les points et la prédiction des arbres additionnés", "The points and the prediction of the added trees")}>
      {(x, y) => (
        <>
          <polyline points={join(XS.map((v) => [x(v), y(truth(v))]))} fill="none" stroke={MINT} strokeWidth={2} strokeDasharray="7 6" />
          {points.map((p, i) => <circle key={i} cx={x(p.x)} cy={y(p.y)} r={3.8} fill={SKY} stroke={BG} strokeWidth={1.2} />)}
          {wild.map((p, i) => <circle key={`wild${i}`} cx={x(p.x)} cy={y(p.y)} r={4.6} fill={AMBER} stroke={BG} strokeWidth={1.2} />)}
          <polyline points={join(XS.map((v) => [x(v), y(predict(v))]))} fill="none" stroke={CORAL} strokeWidth={3} strokeLinejoin="round" />
        </>
      )}
    </Frame>
  );
}

/** What the model still misses at each point, and the tree that is about to be added to it. */
export function ResidualChart({ points, next, low = -2, high = 2 }: { points: { x: number; r: number }[]; next: (x: number) => number; low?: number; high?: number }): JSX.Element {
  return (
    <Frame height={isNarrow() ? 200 : 220} low={low} high={high} step={1} label={tr("Ce qui reste à expliquer, et le prochain arbre", "What is left to explain, and the next tree")}>
      {(x, y) => (
        <>
          {points.map((p, i) => <line key={i} x1={x(p.x)} x2={x(p.x)} y1={y(0)} y2={y(p.r)} stroke={MUTED} opacity={0.35} />)}
          {points.map((p, i) => <circle key={i} cx={x(p.x)} cy={y(p.r)} r={3.2} fill={SKY} stroke={BG} strokeWidth={1} />)}
          <polyline points={join(XS.map((v) => [x(v), y(next(v))]))} fill="none" stroke={AMBER} strokeWidth={3} />
        </>
      )}
    </Frame>
  );
}

const CELLS = 40;

/** The unit square: what the vote answers everywhere, and each point drawn as large as its weight. */
export function VoteChart({ rows, weights, says, stump }: {
  rows: Row[]; weights: number[];
  /** The weighted vote at a point; zero while no stump has voted. */
  says: (x: number[]) => number;
  /** The last stump added. */
  stump: Stump | null;
}): JSX.Element {
  const { side, x, y } = unitPlane();
  const cell = side / CELLS;
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${PLANE_H}`} role="img" aria-label={tr("Le vote des souches et le poids de chaque point", "The vote of the stumps and the weight of each point")}>
      {Array.from({ length: CELLS * CELLS }, (_, k) => {
        const a = ((k % CELLS) + 0.5) / CELLS;
        const b = (Math.floor(k / CELLS) + 0.5) / CELLS;
        const total = says([a, b]);
        // Edge to edge and without smoothing: overlapping translucent cells would draw a grid.
        return total === 0 ? null : <rect key={k} x={x(a) - cell / 2} y={y(b) - cell / 2} width={cell} height={cell} fill={total > 0 ? CORAL : SKY} opacity={0.2} shapeRendering="crispEdges" />;
      })}
      {TICKS.map((v) => (
        <g key={v}>
          <text x={x(0) - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{powers(v)}</text>
          <text x={x(v)} y={y(0) + 18} fill={MUTED} fontSize={12} textAnchor="middle">{powers(v)}</text>
        </g>
      ))}
      <circle cx={x(DISK.x)} cy={y(DISK.y)} r={DISK.radius * side} fill="none" stroke={MINT} strokeWidth={2} strokeDasharray="7 6" />
      {stump && (stump.feature === 0
        ? <line x1={x(stump.threshold)} x2={x(stump.threshold)} y1={y(0)} y2={y(1)} stroke={AMBER} strokeWidth={3} />
        : <line x1={x(0)} x2={x(1)} y1={y(stump.threshold)} y2={y(stump.threshold)} stroke={AMBER} strokeWidth={3} />)}
      {rows.map((r, i) => (
        // The area follows the weight, within bounds that keep every point visible and none overwhelming.
        <circle key={i} cx={x(r.x[0])} cy={y(r.x[1])} r={Math.max(2.2, Math.min(15, 4 * Math.sqrt(weights[i] * rows.length)))}
          fill={r.y === 1 ? CORAL : SKY} stroke={BG} strokeWidth={1.2} />
      ))}
      <rect x={x(0)} y={y(1)} width={side} height={side} fill="none" stroke={LINE} />
      <text x={x(1)} y={y(0) + 36} fill={MUTED} fontSize={12} textAnchor="end">x₁</text>
      <text x={x(0) - 8} y={y(0.625) + 4} fill={MUTED} fontSize={12} textAnchor="end">x₂</text>
    </svg>
  );
}

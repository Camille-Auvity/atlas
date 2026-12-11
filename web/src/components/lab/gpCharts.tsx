import { useId, type JSX } from "react";
import type { Point } from "../../lib/challenges/gaussian";
import { truth } from "../../lib/challenges/gaussian";
import { GRID, X_MAX, X_MIN } from "../../lib/demos/gaussian";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { chartWidth as W, isNarrow } from "./frame";
import { AMBER, BG, CORAL, join, LINE, MINT, MUTED, SKY, TEXT } from "./view";

const L = 44;
const R = 16;
const T = 14;
const B = 30;
const LOW = -2.5;
const HIGH = 2.5;
const BAND = 1.96;

/**
 * The observed points, the mean curve of the process and the band that holds a new output 95 times in 100, with,
 * on request, curves drawn from the process and a marked input.
 */
export function GpChart({ points, mean, spread, curves = [], marker = null, truthShown = true, label }: {
  points: Point[]; mean: number[]; spread: number[];
  /** Curves drawn from the process, on the same inputs as the mean. */
  curves?: number[][];
  /** An input to mark, with the mean and the band there. */
  marker?: number | null;
  truthShown?: boolean;
  label: string;
}): JSX.Element {
  const clip = useId();
  const height = isNarrow() ? 280 : 340;
  const x = (v: number) => L + ((v - X_MIN) / (X_MAX - X_MIN)) * (W - L - R);
  const y = (v: number) => T + ((HIGH - v) / (HIGH - LOW)) * (height - T - B);
  const upper = GRID.map((g, i): [number, number] => [x(g), y(mean[i] + BAND * spread[i])]);
  const lower = GRID.map((g, i): [number, number] => [x(g), y(mean[i] - BAND * spread[i])]).reverse();
  const at = marker === null ? -1 : GRID.reduce((best, g, i) => (Math.abs(g - marker) < Math.abs(GRID[best] - marker) ? i : best), 0);
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label}>
      <defs><clipPath id={clip}><rect x={L} y={T} width={W - L - R} height={height - T - B} /></clipPath></defs>
      {[-2, -1, 0, 1, 2].map((v) => (
        <g key={v}>
          <line x1={L} y1={y(v)} x2={W - R} y2={y(v)} stroke={v === 0 ? MUTED : LINE} />
          <text x={L - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{num(v, 0)}</text>
        </g>
      ))}
      {[0, 1, 2, 3, 4, 5, 6].map((v) => <text key={v} x={x(v)} y={height - 10} fill={MUTED} fontSize={12} textAnchor="middle">{v}</text>)}
      <g clipPath={`url(#${clip})`}>
        <polygon className="band" points={join([...upper, ...lower])} fill={SKY} opacity={0.22} />
        {truthShown && <polyline className="truth" points={join(GRID.map((g): [number, number] => [x(g), y(truth(g))]))} fill="none" stroke={MINT} strokeWidth={2} strokeDasharray="7 6" />}
        {curves.map((c, k) => <polyline key={k} className="draw" points={join(GRID.map((g, i): [number, number] => [x(g), y(c[i])]))} fill="none" stroke={AMBER} strokeWidth={1.4} strokeDasharray="2 4" opacity={0.9} />)}
        <polyline className="mean" points={join(GRID.map((g, i): [number, number] => [x(g), y(mean[i])]))} fill="none" stroke={CORAL} strokeWidth={3} strokeLinejoin="round" />
        {points.map((p, i) => <circle key={i} cx={x(p.x)} cy={y(p.y)} r={3.8} fill={SKY} stroke={BG} strokeWidth={1.2} />)}
        {at >= 0 && (
          <g className="marker">
            <line x1={x(GRID[at])} x2={x(GRID[at])} y1={y(mean[at] - BAND * spread[at])} y2={y(mean[at] + BAND * spread[at])} stroke={TEXT} strokeWidth={2.2} />
            <circle cx={x(GRID[at])} cy={y(mean[at])} r={5} fill={TEXT} stroke={BG} strokeWidth={1.5} />
          </g>
        )}
      </g>
    </svg>
  );
}

/** What the lines and shapes of the chart are. */
export function GpKey({ curves = false }: { curves?: boolean }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: CORAL }} /><b>{tr("courbe moyenne", "mean curve")}</b></span>
      <span><i style={{ background: SKY, opacity: 0.45 }} /><b>{tr("bande de 95 % : où tombe un nouveau point", "95% band: where a new point falls")}</b></span>
      <span><i style={{ background: SKY }} /><b>{tr("points observés", "observed points")}</b></span>
      <span><i style={{ background: MINT }} /><b>{tr("tirets longs : la vraie courbe", "long dashes: the true curve")}</b></span>
      {curves && <span><i style={{ background: AMBER }} /><b>{tr("pointillés : des courbes que le modèle juge possibles", "dots: curves the model finds possible")}</b></span>}
    </div>
  );
}

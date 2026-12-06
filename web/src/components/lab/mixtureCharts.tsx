import type { JSX } from "react";
import { axes, type Component, type Pt } from "../../lib/demos/mixture";
import { chartWidth as W, isNarrow } from "./frame";
import { BG, GROUP_COLORS, join, MUTED, TEXT } from "./view";

// The points, framed to fill the chart, each coloured by the component that owns most of it and
// faded by how unsure it is, and the ellipses of the components: one and two standard
// deviations, drawn at the tilt and length the covariance gives.

const P = 14;
const tall = () => (isNarrow() ? W : 500);
const side = () => tall() - 2 * P;

/** Below this share of the best component, a point is drawn ringed: no component owns it. */
const SURE = 0.9;

export function MixturePlot({ points, comps, resp, trails = [], label }: {
  points: Pt[]; comps: Component[]; resp: number[][] | null; trails?: Pt[][]; label: string;
}): JSX.Element {
  const H = tall();
  // The window follows the points, in the same scale on both axes, so that a round component looks round.
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const span = Math.max(0.35, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 1.12;
  const mid = [(Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2];
  const UNIT = side() / span;
  const gx = (v: number) => W / 2 + (v - mid[0]) * UNIT;
  const gy = (v: number) => H / 2 - (v - mid[1]) * UNIT;
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {comps.map((c, k) => {
        const a = axes(c);
        const degrees = -(a.angle * 180) / Math.PI;
        return (
          <g key={k} transform={`translate(${gx(c.mean[0])} ${gy(c.mean[1])}) rotate(${degrees})`}>
            {[1, 2].map((s) => (
              <ellipse key={s} rx={Math.max(1.5, a.long * s * UNIT)} ry={Math.max(1.5, a.short * s * UNIT)}
                fill={s === 1 ? GROUP_COLORS[k] : "none"} fillOpacity={0.16} stroke={GROUP_COLORS[k]} strokeWidth={s === 1 ? 2 : 1.2} strokeOpacity={s === 1 ? 0.95 : 0.55} />
            ))}
          </g>
        );
      })}
      {points.map((p, i) => {
        const r = resp?.[i];
        const top = r ? Math.max(...r) : 0;
        const k = r ? r.indexOf(top) : -1;
        return (
          <circle key={i} cx={gx(p[0])} cy={gy(p[1])} r={4.2} fill={k < 0 ? MUTED : GROUP_COLORS[k]} fillOpacity={k < 0 ? 0.9 : 0.35 + 0.65 * top}
            stroke={top > 0 && top < SURE ? TEXT : BG} strokeWidth={top > 0 && top < SURE ? 1.6 : 1} />
        );
      })}
      {trails.map((t, k) => <polyline key={k} points={join(t.map((c) => [gx(c[0]), gy(c[1])]))} fill="none" stroke={TEXT} strokeWidth={1.5} strokeDasharray="3 4" />)}
      {comps.map((c, k) => (
        <g key={k} transform={`translate(${gx(c.mean[0])} ${gy(c.mean[1])})`}>
          <rect x={-10} y={-10} width={20} height={20} rx={4} fill={GROUP_COLORS[k]} stroke={TEXT} strokeWidth={2.5} />
          <text y={4} fill={BG} fontSize={12} fontWeight={700} textAnchor="middle">{k + 1}</text>
        </g>
      ))}
    </svg>
  );
}

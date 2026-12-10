import { useId, type JSX, type PointerEvent } from "react";
import { fitted } from "../../lib/challenges/tsne";
import { svgPoint } from "../../lib/svg";
import { chartWidth as W, isNarrow } from "./frame";
import { PLANE_B, PLANE_T, TICKS, unitPlane } from "./unitPlane";
import { BG, CORAL, LINE, MUTED, TEXT } from "./view";
import { dmath } from "../../lib/dmath";

const decimal = (v: number) => String(v).replace(".", ",");

/** Observations on the unit square, each as large as the weight one of them gives it, and a circle two widths of that one's bell around it. */
export function AffinityPlane({ points, weights, at, sigma, onSelect, label }: {
  points: number[][]; weights: number[]; at: number; sigma: number; onSelect: (i: number) => void; label: string;
}): JSX.Element {
  const clip = useId();
  const { side, x, y } = unitPlane();
  const heaviest = Math.max(...weights);
  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(event.currentTarget, event);
    const away = points.map((p) => dmath.hypot(x(p[0]) - px, y(p[1]) - py));
    const nearest = away.indexOf(Math.min(...away));
    if (away[nearest] < 24) onSelect(nearest);
  };
  return (
    <svg className="viz clickable" viewBox={`0 0 ${W} ${PLANE_T + side + PLANE_B}`} role="img" aria-label={label} onPointerDown={pick}>
      {TICKS.map((v) => (
        <g key={v}>
          <text x={x(0) - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{decimal(v)}</text>
          <text x={x(v)} y={y(0) + 18} fill={MUTED} fontSize={12} textAnchor="middle">{decimal(v)}</text>
        </g>
      ))}
      <clipPath id={clip}><rect x={x(0)} y={y(1)} width={side} height={side} /></clipPath>
      <rect x={x(0)} y={y(1)} width={side} height={side} fill="none" stroke={LINE} />
      <circle clipPath={`url(#${clip})`} cx={x(points[at][0])} cy={y(points[at][1])} r={2 * sigma * side} fill={TEXT} fillOpacity={0.07} stroke={TEXT} strokeWidth={1.2} strokeDasharray="4 3" />
      {points.map((p, i) => {
        if (i === at) return null;
        const share = Math.sqrt(weights[i] / heaviest);
        const heard = share > 0.08;
        return <circle key={i} cx={x(p[0])} cy={y(p[1])} r={3 + 6 * share} fill={heard ? CORAL : MUTED} opacity={heard ? 0.4 + 0.6 * share : 0.7} stroke={BG} strokeWidth={1} />;
      })}
      <circle cx={x(points[at][0])} cy={y(points[at][1])} r={6} fill={TEXT} stroke={BG} strokeWidth={2} />
      <text x={x(1)} y={y(0) + 36} fill={MUTED} fontSize={12} textAnchor="end">x₁</text>
      <text x={x(0) - 8} y={y(0.625) + 4} fill={MUTED} fontSize={12} textAnchor="end">x₂</text>
    </svg>
  );
}

type Drawing = { map: number[][]; colour: (i: number) => string; groups?: number[] };

const BADGE = 10;
const BESIDE = 15;
/** A group reaching less than this far from its centre is smaller than its number. */
const SMALL = 20;

/** A map has neither axes nor units: it is fitted into its frame. With `groups`, each group is numbered at its centre. */
function Points({ map, colour, groups, left, top, side }: Drawing & { left: number; top: number; side: number }): JSX.Element {
  const placed = fitted(map).map(([a, b]) => [left + (0.05 + 0.9 * a) * side, top + (0.95 - 0.9 * b) * side]);
  const names = groups ? Array.from({ length: Math.max(...groups) + 1 }, (_, g) => {
    const own = placed.filter((_, i) => groups[i] === g);
    const [a, b] = [0, 1].map((k) => own.reduce((t, p) => t + p[k], 0) / own.length);
    if (Math.max(...own.map((p) => dmath.hypot(p[0] - a, p[1] - b))) >= SMALL) return [a, b];
    // A number would hide a group this small: it goes just above, or below at the top of the frame.
    const above = Math.min(...own.map((p) => p[1])) - BESIDE;
    return [a, above >= top + BADGE ? above : Math.max(...own.map((p) => p[1])) + BESIDE];
  }) : [];
  return (
    <g>
      <rect x={left} y={top} width={side} height={side} rx={10} fill="none" stroke={LINE} />
      {placed.map(([a, b], i) => <circle key={i} cx={a} cy={b} r={3.6} fill={colour(i)} stroke={BG} strokeWidth={0.8} />)}
      {names.map(([a, b], g) => (
        <g key={g}>
          <circle cx={a} cy={b} r={BADGE} fill={BG} stroke={TEXT} strokeWidth={1.2} />
          <text x={a} y={b + 4} fill={TEXT} fontSize={12} textAnchor="middle">{g + 1}</text>
        </g>
      ))}
    </g>
  );
}

export function MapPlot({ label, ...drawing }: Drawing & { label: string }): JSX.Element {
  const { side } = unitPlane();
  const wide = side + 30;
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${wide + 16}`} role="img" aria-label={label}>
      <Points {...drawing} left={(W - wide) / 2} top={8} side={wide} />
    </svg>
  );
}

const GAP = 10;
const TITLE = 26;

/** Two maps of the same observations: two charts, set side by side, or one above the other on a phone. */
export function TwinMaps({ maps, colour, groups, label }: {
  maps: { title: string; map: number[][] }[]; colour: (i: number) => string; groups?: number[]; label: string;
}): JSX.Element {
  // Each chart has half of a wide frame, and the whole of a narrow one.
  const width = isNarrow() ? W : W / 2;
  const side = width - 2 * GAP;
  return (
    <div className="twins">
      {maps.map(({ title, map }) => (
        <svg key={title} className="viz" viewBox={`0 0 ${width} ${TITLE + side + GAP}`} role="img" aria-label={`${label} : ${title}`}>
          <text x={width / 2} y={18} fill={TEXT} fontSize={13} textAnchor="middle">{title}</text>
          <Points map={map} colour={colour} groups={groups} left={GAP} top={TITLE} side={side} />
        </svg>
      ))}
    </div>
  );
}

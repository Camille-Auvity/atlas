import type { JSX, PointerEvent } from "react";
import { LANG, tr } from "../../lib/i18n";
import { svgPoint } from "../../lib/svg";
import { chartWidth as W } from "./frame";
import { PLANE_B, PLANE_T, TICKS, unitPlane } from "./unitPlane";
import { BG, LINE, MUTED, TEXT } from "./view";
import { dmath } from "../../lib/dmath";

const decimal = (v: number) => (LANG === "en" ? String(v) : String(v).replace(".", ","));

/** A point at the core is full, one on the border is hollow, noise is a cross; a waiting one is not told yet. */
export type Mark = "core" | "border" | "noise" | "waiting";

function Dot({ x, y, mark, colour }: { x: number; y: number; mark: Mark; colour: string }): JSX.Element {
  if (mark === "noise") return <path d={`M${x - 3.5} ${y - 3.5}l7 7M${x + 3.5} ${y - 3.5}l-7 7`} stroke={colour} strokeWidth={1.8} />;
  if (mark === "border") return <circle cx={x} cy={y} r={3.8} fill={BG} stroke={colour} strokeWidth={2} />;
  return <circle cx={x} cy={y} r={mark === "core" ? 4.4 : 3} fill={colour} stroke={BG} strokeWidth={1} opacity={mark === "waiting" ? 0.6 : 1} />;
}

/** Observations on the unit square, each drawn according to its kind, and the circle of one of them. */
export function DensityPlane({ points, mark, colour, circle, ringed = [], onSelect, label }: {
  points: number[][];
  mark: (i: number) => Mark;
  colour: (i: number) => string;
  circle?: { at: number; eps: number };
  /** Observations to single out. */
  ringed?: number[];
  onSelect?: (i: number) => void;
  label: string;
}): JSX.Element {
  const { side, x, y } = unitPlane();
  const pick = onSelect && ((event: PointerEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(event.currentTarget, event);
    const away = points.map((p) => dmath.hypot(x(p[0]) - px, y(p[1]) - py));
    const nearest = away.indexOf(Math.min(...away));
    if (away[nearest] < 24) onSelect(nearest);
  });
  return (
    <svg className={onSelect ? "viz clickable" : "viz"} viewBox={`0 0 ${W} ${PLANE_T + side + PLANE_B}`} role="img" aria-label={label} onPointerDown={pick}>
      {TICKS.map((v) => (
        <g key={v}>
          <text x={x(0) - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{decimal(v)}</text>
          <text x={x(v)} y={y(0) + 18} fill={MUTED} fontSize={12} textAnchor="middle">{decimal(v)}</text>
        </g>
      ))}
      <rect x={x(0)} y={y(1)} width={side} height={side} fill="none" stroke={LINE} />
      {circle && <circle cx={x(points[circle.at][0])} cy={y(points[circle.at][1])} r={circle.eps * side} fill={TEXT} fillOpacity={0.07} stroke={TEXT} strokeWidth={1.2} strokeDasharray="4 3" />}
      {points.map((p, i) => <Dot key={i} x={x(p[0])} y={y(p[1])} mark={mark(i)} colour={colour(i)} />)}
      {ringed.map((i) => <circle key={i} cx={x(points[i][0])} cy={y(points[i][1])} r={9} fill="none" stroke={TEXT} strokeWidth={1.4} />)}
      {circle && <circle cx={x(points[circle.at][0])} cy={y(points[circle.at][1])} r={8} fill="none" stroke={TEXT} strokeWidth={2} />}
      <text x={x(1)} y={y(0) + 36} fill={MUTED} fontSize={12} textAnchor="end">x₁</text>
      <text x={x(0) - 8} y={y(0.625) + 4} fill={MUTED} fontSize={12} textAnchor="end">x₂</text>
    </svg>
  );
}

const REACH_H = 190;
const STEP = 0.05;
const WIDEST = 0.2;

/** For every point, from the best surrounded to the most isolated, the radius it needs to be at the core. */
export function ReachChart({ values, eps, label }: { values: number[]; eps: number; label: string }): JSX.Element {
  const left = 42;
  const base = REACH_H - 30;
  // As tall as the values need, so that the elbow of the curve can be seen.
  const steps = Math.ceil(Math.min(WIDEST, Math.max(...values, eps)) / STEP - 1e-9);
  const top = steps * STEP;
  const x = (i: number) => left + (i / (values.length - 1)) * (W - left - 10);
  const y = (v: number) => base - (Math.min(v, top) / top) * (base - 12);
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${REACH_H}`} role="img" aria-label={label}>
      {Array.from({ length: steps + 1 }, (_, i) => Number((i * STEP).toFixed(2))).map((v) => (
        <g key={v}>
          <line x1={left} y1={y(v)} x2={W - 10} y2={y(v)} stroke={LINE} opacity={0.5} />
          <text x={left - 6} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{decimal(v)}</text>
        </g>
      ))}
      <polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke="var(--sky)" strokeWidth={2.5} />
      <line x1={left} y1={y(eps)} x2={W - 10} y2={y(eps)} stroke={TEXT} strokeWidth={1.5} strokeDasharray="5 4" />
      <text x={W - 10} y={REACH_H - 8} fill={MUTED} fontSize={12} textAnchor="end">{tr("les points, du mieux entouré au plus isolé", "the points, from the best surrounded to the most isolated")}</text>
    </svg>
  );
}

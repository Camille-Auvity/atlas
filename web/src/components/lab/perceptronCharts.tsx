import { useId, type JSX } from "react";
import type { Labelled, Line } from "../../lib/demos/perceptron";
import { chartWidth as W } from "./frame";
import { niceCeiling, PLANE_B, PLANE_T, unitPlane } from "./unitPlane";
import { AMBER, BG, CORAL, LINE, MINT, MUTED, SKY, TEXT } from "./view";
import { tr } from "../../lib/i18n";
import { dmath } from "../../lib/dmath";

const TICKS = [-1, -0.5, 0, 0.5, 1];
const CELLS = 48;
const decimal = (v: number) => tr(String(v).replace(".", ","), String(v)).replace("-", "−");

export type Drawn = { line: Line; colour: string; dashed?: boolean; faint?: boolean };

/** The two ends of a line inside the square from −1 to 1, or nothing when it does not cross it. */
function ends({ w: [a, b], b: c }: Line): [number, number][] {
  const found: [number, number][] = [];
  const keep = (x: number, y: number) => {
    if (Math.abs(x) <= 1 + 1e-9 && Math.abs(y) <= 1 + 1e-9 && !found.some(([u, v]) => dmath.hypot(u - x, v - y) < 1e-6)) found.push([x, y]);
  };
  for (const side of [-1, 1]) {
    if (b !== 0) keep(side, -(c + a * side) / b);
    if (a !== 0) keep(-(c + b * side) / a, side);
  }
  return found.length >= 2 ? found.slice(0, 2) : [];
}

/**
 * Observations of two classes on the square from −1 to 1: circles for the class +1, squares for −1.
 * `sides` shades the plane by the sign of a score, whatever the shape of its frontier.
 */
export function ClassPlane({ data, lines = [], sides, ringed = [], looked, width = W, label }: {
  data: Labelled; lines?: Drawn[]; sides?: (x: number[]) => number; ringed?: number[]; looked?: number; label: string;
  /** The width of the viewBox, narrower than the page's when two planes stand side by side. */
  width?: number;
}): JSX.Element {
  const clip = useId();
  const { side, x, y } = unitPlane(width);
  const px = (v: number) => x((v + 1) / 2);
  const py = (v: number) => y((v + 1) / 2);
  const cell = side / CELLS;
  return (
    <svg className="viz" viewBox={`0 0 ${width} ${PLANE_T + side + PLANE_B}`} role="img" aria-label={label}>
      <clipPath id={clip}><rect x={px(-1)} y={py(1)} width={side} height={side} /></clipPath>
      {sides && (
        // One layer made see-through as a whole: cells made see-through one by one would show where they overlap.
        <g opacity={0.13} clipPath={`url(#${clip})`}>
          {Array.from({ length: CELLS * CELLS }, (_, i) => {
            const [column, row] = [i % CELLS, Math.floor(i / CELLS)];
            const value = sides([-1 + (2 * column + 1) / CELLS, 1 - (2 * row + 1) / CELLS]);
            return value === 0 ? null : <rect key={i} data-side={value > 0 ? 1 : -1} x={px(-1) + column * cell} y={py(1) + row * cell} width={cell + 0.5} height={cell + 0.5} fill={value > 0 ? SKY : CORAL} />;
          })}
        </g>
      )}
      {TICKS.map((v) => (
        <g key={v}>
          <text x={px(-1) - 8} y={py(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{decimal(v)}</text>
          <text x={px(v)} y={py(-1) + 18} fill={MUTED} fontSize={12} textAnchor="middle">{decimal(v)}</text>
        </g>
      ))}
      <rect x={px(-1)} y={py(1)} width={side} height={side} fill="none" stroke={LINE} />
      <g clipPath={`url(#${clip})`}>
        {lines.map(({ line, colour, dashed, faint }, i) => {
          const [from, to] = ends(line);
          return from ? <line key={i} data-line x1={px(from[0])} y1={py(from[1])} x2={px(to[0])} y2={py(to[1])} stroke={colour} strokeWidth={faint ? 1.4 : 2.6} strokeDasharray={dashed ? "6 5" : undefined} /> : null;
        })}
      </g>
      {data.points.map((p, i) => (data.labels[i] > 0
        ? <circle key={i} cx={px(p[0])} cy={py(p[1])} r={4.6} fill={SKY} stroke={BG} strokeWidth={1} />
        : <rect key={i} x={px(p[0]) - 4.2} y={py(p[1]) - 4.2} width={8.4} height={8.4} rx={1} fill={CORAL} stroke={BG} strokeWidth={1} />))}
      {ringed.map((i) => <circle key={i} data-wrong cx={px(data.points[i][0])} cy={py(data.points[i][1])} r={8} fill="none" stroke={AMBER} strokeWidth={1.4} />)}
      {looked !== undefined && <circle data-looked cx={px(data.points[looked][0])} cy={py(data.points[looked][1])} r={11} fill="none" stroke={TEXT} strokeWidth={2.2} />}
      <text x={px(1)} y={py(-1) + 36} fill={MUTED} fontSize={12} textAnchor="end">x₁</text>
      <text x={px(-1) - 8} y={py(0.25) + 4} fill={MUTED} fontSize={12} textAnchor="end">x₂</text>
    </svg>
  );
}

const H = 210;
const L = 44;
const R = 16;
const T = 26;
const B = 40;

/** The mistakes left after each pass, those of the line of the moment and those of the best met so far. */
export function PassTrace({ errors, best, at, label }: { errors: number[]; best: number[]; at: number; label: string }): JSX.Element {
  const top = niceCeiling(Math.max(...errors));
  const x = (i: number) => L + (i / (errors.length - 1)) * (W - L - R);
  const y = (v: number) => H - B - (v / top) * (H - B - T);
  const path = (values: number[]) => values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {[0, top / 2, top].map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={LINE} />
          <text x={L - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{decimal(v)}</text>
        </g>
      ))}
      <text x={L} y={14} fill={TEXT} fontSize={12}>{tr("droite du moment", "current line")}</text>
      <text x={W - R} y={14} fill={MINT} fontSize={12} textAnchor="end">{tr("en poche", "in the pocket")}</text>
      <polyline points={path(errors)} fill="none" stroke={TEXT} strokeWidth={1.8} />
      <polyline points={path(best)} fill="none" stroke={MINT} strokeWidth={2.2} strokeDasharray="6 4" />
      <line x1={x(at - 1)} x2={x(at - 1)} y1={T} y2={H - B} stroke={AMBER} strokeWidth={1.4} />
      <circle cx={x(at - 1)} cy={y(errors[at - 1])} r={4.5} fill={TEXT} />
      <text x={x(0)} y={H - B + 18} fill={MUTED} fontSize={12} textAnchor="middle">1</text>
      <text x={x(errors.length - 1)} y={H - B + 18} fill={MUTED} fontSize={12} textAnchor="end">{errors.length}</text>
      <text x={(L + W - R) / 2} y={H - 6} fill={MUTED} fontSize={12} textAnchor="middle">{tr("passages sur les observations", "passes over the observations")}</text>
    </svg>
  );
}

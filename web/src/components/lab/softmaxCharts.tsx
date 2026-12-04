import type { JSX, PointerEvent } from "react";
import { cellMap } from "../../lib/cells";
import type { Labelled } from "../../lib/demos/softmax";
import { svgPoint } from "../../lib/svg";
import { chartWidth as W, isNarrow } from "./frame";
import { PLANE_B, PLANE_T, TICKS, unitPlane } from "./unitPlane";
import { BG, CLASS_COLORS, LINE, MUTED, TEXT } from "./view";

const CELLS = 40;

const decimal = (v: number) => String(v).replace(".", ",");
const within = (v: number) => Math.max(0, Math.min(1, v));

export type Paint = { color: string; opacity: number } | null;

/** The clients of three classes on their two characteristics, the plane painted with what the model says of each place. */
export function ClassPlane({ rows, paint, client = null, onSelect, label }: {
  rows: Labelled[];
  /** The colour of a place, or nothing where the model says nothing. */
  paint: (point: number[]) => Paint;
  client?: number[] | null;
  onSelect?: (client: [number, number]) => void;
  label: string;
}): JSX.Element {
  const { side, x, y } = unitPlane();
  const cell = side / CELLS;
  const pick = onSelect && ((event: PointerEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(event.currentTarget, event);
    const round = (v: number) => Math.round(within(v) * 100) / 100;
    onSelect([round((px - x(0)) / side), round((y(0) - py) / side)]);
  });

  return (
    <svg className={onSelect ? "viz clickable" : "viz"} viewBox={`0 0 ${W} ${PLANE_T + side + PLANE_B}`} role="img"
      aria-label={label} onPointerDown={pick}>
      {/* Edge to edge and without smoothing: overlapping translucent cells would draw a grid. */}
      {cellMap(CELLS, paint).map((says, c) => says && (
        <rect key={c} x={x(((c % CELLS) + 0.5) / CELLS) - cell / 2} y={y((Math.floor(c / CELLS) + 0.5) / CELLS) - cell / 2}
          width={cell} height={cell} fill={says.color} opacity={says.opacity} shapeRendering="crispEdges" />
      ))}
      {TICKS.map((v) => (
        <g key={v}>
          <text x={x(0) - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{decimal(v)}</text>
          <text x={x(v)} y={y(0) + 18} fill={MUTED} fontSize={12} textAnchor="middle">{decimal(v)}</text>
        </g>
      ))}
      {rows.map((r, i) => <circle key={i} cx={x(r.x[0])} cy={y(r.x[1])} r={3.8} fill={CLASS_COLORS[r.y]} stroke={BG} strokeWidth={1.2} />)}
      {client && <path d={`M${x(client[0])} ${y(client[1]) - 10}l10 10l-10 10l-10 -10z`} fill={TEXT} stroke={BG} strokeWidth={2} />}
      <rect x={x(0)} y={y(1)} width={side} height={side} fill="none" stroke={LINE} />
      <text x={x(1)} y={y(0) + 36} fill={MUTED} fontSize={12} textAnchor="end">x₁</text>
      <text x={x(0) - 8} y={y(0.625) + 4} fill={MUTED} fontSize={12} textAnchor="end">x₂</text>
    </svg>
  );
}

const ROW = 38;

/** One horizontal bar per class, from zero, on a scale that does not move with the values. */
export function ClassBars({ names, values, texts, min = 0, max, label }: {
  names: string[]; values: number[]; texts: string[]; min?: number; max: number; label: string;
}): JSX.Element {
  const left = isNarrow() ? 92 : 120;
  const right = isNarrow() ? 56 : 70;
  const x = (v: number) => left + ((v - min) / (max - min)) * (W - left - right);
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${names.length * ROW + 8}`} role="img" aria-label={label}>
      {names.map((name, k) => (
        <g key={name}>
          <text x={left - 10} y={k * ROW + 25} fill={TEXT} fontSize={12} textAnchor="end">{name}</text>
          <rect x={left} y={k * ROW + 10} width={W - left - right} height={22} rx={6} fill={LINE} opacity={0.35} />
          <rect className="bar" x={Math.min(x(0), x(values[k]))} y={k * ROW + 10} width={Math.abs(x(values[k]) - x(0))} height={22} rx={6} fill={CLASS_COLORS[k]} />
          <text x={W - 4} y={k * ROW + 25} fill={TEXT} fontSize={12} textAnchor="end">{texts[k]}</text>
        </g>
      ))}
      {min < 0 && <line x1={x(0)} y1={6} x2={x(0)} y2={names.length * ROW + 4} stroke={MUTED} />}
    </svg>
  );
}

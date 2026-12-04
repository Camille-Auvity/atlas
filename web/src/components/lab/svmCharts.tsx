import type { JSX, PointerEvent } from "react";
import { cellMap } from "../../lib/cells";
import { contour, joined } from "../../lib/contour";
import type { Row } from "../../lib/demos/cart";
import { svgPoint } from "../../lib/svg";
import { chartWidth as W } from "./frame";
import { PLANE_B, PLANE_T, TICKS, unitPlane } from "./unitPlane";
import { AMBER, BG, CORAL, LINE, MUTED, SKY, TEXT } from "./view";

const CELLS = 40;
const GRID = 60;
const CROWD = 30;

const decimal = (v: number) => String(v).replace(".", ",");
const within = (v: number) => Math.max(0, Math.min(1, v));

/**
 * The clients on their two characteristics, the side of the boundary everywhere, the boundary itself and,
 * on request, the two edges of the strip around it. The rows the machine leans on are circled.
 */
export function SvmChart({ rows, field, support, margins, ghost, client = null, onSelect, label }: {
  rows: Row[];
  /** The score of a point: positive on the side of the defaults, ±1 on the edges of the strip. */
  field: (point: number[]) => number;
  support: number[]; margins: boolean;
  /** An earlier boundary, to compare with. */
  ghost?: (point: number[]) => number;
  /** The index of the row drawn as a diamond. */
  client?: number | null;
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
  const line = (of: (point: number[]) => number, level: number) =>
    joined(contour(of, GRID, level)).map((run) => `M${run.map(([a, b]) => `${x(a).toFixed(1)} ${y(b).toFixed(1)}`).join("L")}`).join("");
  const held = new Set(support);
  const colour = (r: Row) => (r.y === 1 ? CORAL : SKY);

  return (
    <svg className={onSelect ? "viz clickable" : "viz"} viewBox={`0 0 ${W} ${PLANE_T + side + PLANE_B}`} role="img"
      aria-label={label} onPointerDown={pick}>
      {/* Edge to edge and without smoothing: overlapping translucent cells would draw a grid. */}
      {cellMap(CELLS, (point) => field(point) > 0).map((defaults, c) => (
        <rect key={c} x={x(((c % CELLS) + 0.5) / CELLS) - cell / 2} y={y((Math.floor(c / CELLS) + 0.5) / CELLS) - cell / 2}
          width={cell} height={cell} fill={defaults ? CORAL : SKY} opacity={0.17} shapeRendering="crispEdges" />
      ))}
      {TICKS.map((v) => (
        <g key={v}>
          <text x={x(0) - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{decimal(v)}</text>
          <text x={x(v)} y={y(0) + 18} fill={MUTED} fontSize={12} textAnchor="middle">{decimal(v)}</text>
        </g>
      ))}
      {ghost && <path className="ghost" d={line(ghost, 0)} fill="none" stroke={AMBER} strokeWidth={2} strokeDasharray="3 5" />}
      {margins && <path className="edges" d={line(field, -1) + line(field, 1)} fill="none" stroke={TEXT} strokeWidth={1.3} strokeDasharray="7 5" opacity={0.7} />}
      <path className="boundary" d={line(field, 0)} fill="none" stroke={TEXT} strokeWidth={2.4} strokeLinecap="round" />
      {rows.map((r, i) => (
        <g key={i}>
          {/* Dozens of rings would bury the points they circle: they are drawn faintly then. */}
          {held.has(i) && <circle className="held" cx={x(r.x[0])} cy={y(r.x[1])} r={i === client ? 14 : 7.2} fill="none" stroke={TEXT} strokeWidth={1.2} opacity={held.size > CROWD && i !== client ? 0.35 : 1} />}
          {i === client
            ? <path d={`M${x(r.x[0])} ${y(r.x[1]) - 10}l10 10l-10 10l-10 -10z`} fill={colour(r)} stroke={TEXT} strokeWidth={2} />
            : <circle cx={x(r.x[0])} cy={y(r.x[1])} r={3.8} fill={colour(r)} stroke={BG} strokeWidth={1.2} />}
        </g>
      ))}
      <rect x={x(0)} y={y(1)} width={side} height={side} fill="none" stroke={LINE} />
      <text x={x(1)} y={y(0) + 36} fill={MUTED} fontSize={12} textAnchor="end">x₁</text>
      <text x={x(0) - 8} y={y(0.625) + 4} fill={MUTED} fontSize={12} textAnchor="end">x₂</text>
    </svg>
  );
}

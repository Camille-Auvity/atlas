import { useRef, type JSX, type MouseEvent, type PointerEvent } from "react";
import type { Pt } from "../../lib/demos/kmeans";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { svgPoint } from "../../lib/svg";
import { chartWidth as W, isNarrow } from "./frame";
import { BG, GROUP_COLORS, join, LINE, MUTED, TEXT } from "./view";
import { dmath } from "../../lib/dmath";

const P = 14;
const tall = () => (isNarrow() ? W : 500);
/** Same scale on both axes, so that borders halfway between centres look it. */
const side = () => tall() - 2 * P;
const gx = (v: number) => W / 2 + (v - 0.5) * side();
const gy = (v: number) => tall() - P - v * side();
const COLS = 62;
const ROWS = 40;

/** Points of the unit square, their groups, the centres and the regions each centre claims. */
export function GroupPlot({ points, labels, centres, trails, claim, onCentre, onToggle }: {
  points: Pt[]; labels: number[] | null; centres: Pt[]; trails: Pt[][];
  /** Group claiming a place of the square. */
  claim: (x: number, y: number) => number;
  /** Without them, the groups are only looked at. */
  onCentre?: (index: number, x: number, y: number) => void; onToggle?: (index: number, x: number, y: number) => void;
}): JSX.Element {
  const drag = useRef<number | null>(null);
  const H = tall();
  const UNIT = side();
  const CELL_W = (W - 2 * P) / COLS;
  const CELL_H = (H - 2 * P) / ROWS;
  const read = (event: PointerEvent<SVGSVGElement> | MouseEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(event.currentTarget, event);
    const clamp = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000;
    return { px, py, x: clamp((px - W / 2) / UNIT + 0.5), y: clamp((H - P - py) / UNIT) };
  };
  return (
    <svg className={onCentre ? "viz draggable" : "viz"} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("Les observations, les centres et leurs régions", "The observations, the centers and their regions")}
      {...(onCentre && onToggle ? {
        onPointerDown: (e: PointerEvent<SVGSVGElement>) => {
          const at = read(e);
          const hit = centres.findIndex((c) => dmath.hypot(gx(c[0]) - at.px, gy(c[1]) - at.py) < 18);
          if (hit < 0) return;
          drag.current = hit;
          e.currentTarget.setPointerCapture(e.pointerId);
        },
        onPointerMove: (e: PointerEvent<SVGSVGElement>) => { if (drag.current !== null) { const at = read(e); onCentre(drag.current, at.x, at.y); } },
        onPointerUp: () => { drag.current = null; }, onPointerCancel: () => { drag.current = null; },
        onDoubleClick: (e: MouseEvent<SVGSVGElement>) => {
          const at = read(e);
          onToggle(points.findIndex((p) => dmath.hypot(gx(p[0]) - at.px, gy(p[1]) - at.py) < 9), at.x, at.y);
        },
      } : {})}>
      {labels && Array.from({ length: COLS * ROWS }, (_, i) => {
        const col = i % COLS;
        const row = Math.floor(i / COLS);
        const k = claim((P + (col + 0.5) * CELL_W - W / 2) / UNIT + 0.5, (H - P - (P + (row + 0.5) * CELL_H)) / UNIT);
        return <rect key={i} x={P + col * CELL_W} y={P + row * CELL_H} width={CELL_W} height={CELL_H} fill={GROUP_COLORS[k]} opacity={0.13} shapeRendering="crispEdges" />;
      })}
      <rect x={gx(0)} y={gy(1)} width={UNIT} height={UNIT} fill="none" stroke={LINE} strokeDasharray="3 6" />
      {points.map((p, i) => <circle key={i} cx={gx(p[0])} cy={gy(p[1])} r={4.5} fill={labels ? GROUP_COLORS[labels[i]] : MUTED} stroke={BG} strokeWidth={1.2} />)}
      {trails.map((t, k) => <polyline key={k} points={join(t.map((c) => [gx(c[0]), gy(c[1])]))} fill="none" stroke={TEXT} strokeWidth={1.5} strokeDasharray="3 4" />)}
      {centres.map((c, k) => (
        <g key={k} transform={`translate(${gx(c[0])} ${gy(c[1])})`} cursor={onCentre ? "grab" : undefined}>
          <rect x={-10} y={-10} width={20} height={20} rx={4} fill={GROUP_COLORS[k]} stroke={TEXT} strokeWidth={2.5} />
          <text y={4} fill={BG} fontSize={12} fontWeight={700} textAnchor="middle">{k + 1}</text>
        </g>
      ))}
    </svg>
  );
}

/** The industries on the first two components of their return series. */
export function IndustryMap({ coords, labels, names, quiet = [], picked = [], onPick }: {
  coords: Pt[]; labels: number[]; names: string[];
  /** Industries of the catch-all family: left unnamed on the map unless they are compared. */
  quiet?: boolean[];
  picked?: number[]; onPick?: (industry: number) => void;
}): JSX.Element {
  const height = 480;
  const xs = coords.map((c) => c[0]);
  const ys = coords.map((c) => c[1]);
  const span = (v: number[]) => [Math.min(...v), Math.max(...v)];
  const [x0, x1] = span(xs);
  const [y0, y1] = span(ys);
  const x = (v: number) => 40 + ((v - x0) / (x1 - x0 || 1)) * (W - (isNarrow() ? 70 : 150));
  const y = (v: number) => 24 + ((y1 - v) / (y1 - y0 || 1)) * (height - 74);
  const at = coords.map((c) => [x(c[0]), y(c[1])]);
  // A name goes right of its dot, or left of it, where it covers neither another dot nor a name; the compared pair is always named.
  const boxes: [number, number, number][] = [];
  const written = new Map<number, { x: number; end: boolean }>();
  const order = [...new Set([...picked, ...coords.map((_, i) => i)])];
  for (const i of order) {
    const compared = picked.includes(i);
    if (!compared && quiet[i]) continue;
    const [px, py] = at[i];
    const width = names[i].length * 7.3;
    const sides = [false, true].map((end) => {
      const left = end ? px - 12 - width : px + 12;
      const clear = left >= 2 && left + width <= W - 2
        && !at.some(([qx, qy], j) => j !== i && qx > left - 6 && qx < left + width + 6 && Math.abs(qy - py) < 11)
        && !boxes.some(([l, w, v]) => left < l + w && l < left + width && Math.abs(v - py) < 14);
      return { end, left, clear };
    });
    const side = sides.find((o) => o.clear) ?? (compared ? sides.find((o) => o.left >= 2 && o.left + width <= W - 2) : undefined);
    if (!side) continue;
    boxes.push([side.left, width, py]);
    written.set(i, { x: side.end ? px - 12 : px + 12, end: side.end });
  }
  return (
    <svg className={onPick ? "viz clickable" : "viz"} viewBox={`0 0 ${W} ${height}`} role="img" aria-label={tr("Les 49 industries sur les deux premières composantes", "The 49 industries on the first two components")}>
      <line x1={x(x0)} x2={x(x1)} y1={height - 36} y2={height - 36} stroke={LINE} />
      <text x={W - 16} y={height - 12} fill={MUTED} fontSize={12} textAnchor="end">{tr("première composante", "first component")}</text>
      <text x={12} y={16} fill={MUTED} fontSize={12}>{tr("deuxième composante", "second component")}</text>
      {picked[0] !== picked[1] && <line x1={x(coords[picked[0]][0])} y1={y(coords[picked[0]][1])} x2={x(coords[picked[1]][0])} y2={y(coords[picked[1]][1])} stroke={TEXT} strokeDasharray="4 5" />}
      {coords.map((c, i) => (
        <g key={i} onClick={onPick && (() => onPick(i))}>
          <title>{names[i]}</title>
          <circle cx={x(c[0])} cy={y(c[1])} r={13} fill="transparent" />
          <circle cx={x(c[0])} cy={y(c[1])} r={picked.includes(i) ? 9 : 6} fill={GROUP_COLORS[labels[i]]} stroke={picked.includes(i) ? TEXT : BG} strokeWidth={picked.includes(i) ? 2.5 : 1.5} />
        </g>
      ))}
      {[...written].map(([i, l]) => <text key={i} x={l.x} y={at[i][1] + 4} fill={TEXT} fontSize={12} stroke={BG} strokeWidth={3} paintOrder="stroke" textAnchor={l.end ? "end" : "start"} pointerEvents="none">{names[i]}</text>)}
    </svg>
  );
}

/** The points of the hand calculation on their line, with the two centres. */
export function NumberLine({ values, labels, centres }: { values: number[]; labels: number[]; centres: number[] }): JSX.Element {
  const x = (v: number) => 30 + (v / 12) * (W - 60);
  // When the two centres are too close for their names to sit side by side, the second goes under the line.
  const crowded = Math.abs(x(centres[0]) - x(centres[1])) < 70;
  return (
    <svg className="viz" viewBox={`0 0 ${W} 96`} role="img" aria-label={tr("Les cinq nombres et les deux centres", "The five numbers and the two centers")}>
      <line x1={x(0)} x2={x(12)} y1={52} y2={52} stroke={LINE} strokeWidth={2} />
      {Array.from({ length: 13 }, (_, v) => <text key={v} x={x(v)} y={84} fill={MUTED} fontSize={12} textAnchor="middle">{v}</text>)}
      {values.map((v, i) => <circle key={v} cx={x(v)} cy={52} r={8} fill={GROUP_COLORS[labels[i]]} stroke={BG} strokeWidth={2} />)}
      {centres.map((c, k) => (
        <g key={k}>
          <path d={`M${x(c)} 42l-8 -14h16z`} fill={GROUP_COLORS[k]} stroke={TEXT} strokeWidth={1.5} />
          <text x={x(c)} y={crowded && k === 1 ? 70 : 18} fill={TEXT} fontSize={12} textAnchor="middle">µ{k + 1} = {num(c, 2)}</text>
        </g>
      ))}
    </svg>
  );
}

import type { JSX } from "react";
import { leafOrder, type Merge } from "../../lib/demos/hierarchy";
import { chartWidth as W, isNarrow } from "./frame";
import { PLANE_B, PLANE_T, TICKS, unitPlane } from "./unitPlane";
import { BG, LINE, MUTED, TEXT } from "./view";
import { dmath } from "../../lib/dmath";

const decimal = (v: number) => String(v).replace(".", ",");

/** The direction leading away from the neighbours of a point, where its name crosses fewer links. */
function outward(points: number[][], i: number): [number, number] {
  const near = points.filter((p) => dmath.hypot(p[0] - points[i][0], p[1] - points[i][1]) < 0.2);
  const dx = points[i][0] - near.reduce((t, p) => t + p[0], 0) / near.length;
  const dy = points[i][1] - near.reduce((t, p) => t + p[1], 0) / near.length;
  const length = dmath.hypot(dx, dy);
  return length < 1e-9 ? [0, 1] : [dx / length, dy / length];
}

/** Observations on the unit square, in the colours of their groups, with the links that have been made between them. */
export function GroupPlane({ points, colours, links = [], names, label }: {
  points: number[][]; colours: string[]; links?: [number, number][]; names?: string[]; label: string;
}): JSX.Element {
  const { side, x, y } = unitPlane();
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${PLANE_T + side + PLANE_B}`} role="img" aria-label={label}>
      {TICKS.map((v) => (
        <g key={v}>
          <text x={x(0) - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{decimal(v)}</text>
          <text x={x(v)} y={y(0) + 18} fill={MUTED} fontSize={12} textAnchor="middle">{decimal(v)}</text>
        </g>
      ))}
      <rect x={x(0)} y={y(1)} width={side} height={side} fill="none" stroke={LINE} />
      {links.map(([i, j]) => <line key={`${i} ${j}`} x1={x(points[i][0])} y1={y(points[i][1])} x2={x(points[j][0])} y2={y(points[j][1])} stroke={colours[i]} strokeWidth={2.5} />)}
      {points.map((p, i) => <circle key={i} cx={x(p[0])} cy={y(p[1])} r={names ? 6 : 4.2} fill={colours[i]} stroke={BG} strokeWidth={1.4} />)}
      {names?.map((name, i) => {
        const [dx, dy] = outward(points, i);
        return <text key={name} x={x(points[i][0]) + 15 * dx} y={y(points[i][1]) - 15 * dy + 4} fill={TEXT} fontSize={12} textAnchor="middle">{name}</text>;
      })}
      <text x={x(1)} y={y(0) + 36} fill={MUTED} fontSize={12} textAnchor="end">x₁</text>
      <text x={x(0) - 8} y={y(0.625) + 4} fill={MUTED} fontSize={12} textAnchor="end">x₂</text>
    </svg>
  );
}

/** For every node of a tree, where it stands across the leaves (in leaves) and how high. */
function layout(merges: Merge[], floor: number): { at: number[]; height: number[] } {
  const n = merges.length + 1;
  const at: number[] = Array(2 * n - 1).fill(0);
  const height: number[] = Array(2 * n - 1).fill(floor);
  leafOrder(merges).forEach((leaf, slot) => { at[leaf] = slot; });
  merges.forEach((m, i) => {
    at[n + i] = (at[m.a] + at[m.b]) / 2;
    height[n + i] = m.height;
  });
  return { at, height };
}

const TREE_H = 210;

/** The tree of the merges, leaves along the bottom; only the first `done` merges are drawn. */
export function Tree({ merges, names, done, colour, label }: {
  merges: Merge[]; names: string[]; done: number; colour: (leaf: number) => string; label: string;
}): JSX.Element {
  const n = merges.length + 1;
  const left = 38;
  const base = TREE_H - 28;
  const top = merges[merges.length - 1].height * 1.08;
  const { at, height } = layout(merges, 0);
  const x = (slot: number) => left + ((slot + 0.5) / n) * (W - left - 8);
  const y = (h: number) => base - (h / top) * (base - 12);
  const first = (node: number): number => (node < n ? node : first(merges[node - n].a));
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${TREE_H}`} role="img" aria-label={label}>
      {[0, 0.2, 0.4, 0.6].filter((v) => v < top).map((v) => (
        <g key={v}>
          <line x1={left} y1={y(v)} x2={W - 8} y2={y(v)} stroke={LINE} opacity={0.5} />
          <text x={left - 6} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{decimal(v)}</text>
        </g>
      ))}
      {merges.slice(0, done).map((m, i) => (
        <path key={i} fill="none" stroke={colour(first(n + i))} strokeWidth={2}
          d={`M${x(at[m.a])} ${y(height[m.a])}V${y(m.height)}H${x(at[m.b])}V${y(height[m.b])}`} />
      ))}
      {names.map((name, leaf) => <text key={name} x={x(at[leaf])} y={TREE_H - 10} fill={TEXT} fontSize={12} textAnchor="middle">{name}</text>)}
    </svg>
  );
}

const ROW = 22;

/**
 * The same tree lying down, one named leaf a line. The axis starts at `from`:
 * these are positions on a scale, not lengths from zero.
 */
export function SideTree({ merges, names, from, to, branch, dots, cut, label }: {
  merges: Merge[]; names: string[]; from: number; to: number;
  /** The colour of the i-th merge. */
  branch: (merge: number) => string;
  /** A colour beside each name. */
  dots?: string[];
  cut?: number;
  label: string;
}): JSX.Element {
  const n = merges.length + 1;
  const left = isNarrow() ? 92 : 112;
  const bottom = n * ROW + 8;
  const { at, height } = layout(merges, from);
  const x = (h: number) => left + ((Math.max(from, Math.min(to, h)) - from) / (to - from)) * (W - left - 14);
  const y = (slot: number) => 8 + (slot + 0.5) * ROW;
  const gap = to - from > 0.6 ? 0.2 : 0.1;
  const ticks = Array.from({ length: Math.floor((to - from) / gap + 1e-9) + 1 }, (_, i) => from + i * gap);
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${bottom + 40}`} role="img" aria-label={label}>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={x(v)} y1={8} x2={x(v)} y2={bottom} stroke={LINE} opacity={0.4} />
          <text x={x(v)} y={bottom + 16} fill={MUTED} fontSize={12} textAnchor="middle">{v.toFixed(1).replace(".", ",")}</text>
        </g>
      ))}
      {merges.map((m, i) => (
        <path key={i} fill="none" stroke={branch(i)} strokeWidth={2}
          d={`M${x(height[m.a])} ${y(at[m.a])}H${x(m.height)}V${y(at[m.b])}H${x(height[m.b])}`} />
      ))}
      {names.map((name, leaf) => (
        <g key={name}>
          {dots && <circle cx={left - 8} cy={y(at[leaf])} r={4} fill={dots[leaf]} />}
          <text x={left - (dots ? 18 : 8)} y={y(at[leaf]) + 4} fill={TEXT} fontSize={12} textAnchor="end">{name}</text>
        </g>
      ))}
      {cut !== undefined && <line x1={x(cut)} y1={2} x2={x(cut)} y2={bottom} stroke={TEXT} strokeWidth={1.5} strokeDasharray="5 4" />}
      <text x={W - 14} y={bottom + 34} fill={MUTED} fontSize={12} textAnchor="end">distance</text>
    </svg>
  );
}

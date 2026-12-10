import type { JSX, PointerEvent } from "react";
import { svgPoint } from "../../lib/svg";
import { chartWidth as W, isNarrow } from "./frame";
import { AMBER, join, LINE, MUTED, noteStart, TEXT } from "./view";
import { strokePatterns } from "./patterns";
import { tr } from "../../lib/i18n";
import { dmath } from "../../lib/dmath";

const H = 320;
const L = 62;
const R = 18;
const T = 18;
const B = 40;

export type Line = { name: string; color: string; values: number[]; dashed?: boolean; whiskers?: number[]; dots?: boolean };

/** Curves against one setting on a linear scale; a click picks the setting. */
export function Curves({ xs, lines, selected, xName, label, format, zero = true, marks = [], onSelect }: {
  xs: number[]; lines: Line[]; selected?: number; xName: string; label: string; format: (v: number) => string;
  zero?: boolean; marks?: { x: number; text: string }[]; onSelect?: (x: number) => void;
}): JSX.Element {
  const all = lines.flatMap((l) => l.values.flatMap((v, i) => [v + (l.whiskers?.[i] ?? 0), v - (l.whiskers?.[i] ?? 0)])).filter(Number.isFinite);
  const bottom = zero ? 0 : Math.max(0, Math.min(...all) - 0.01);
  const top = Math.max(bottom + 0.05, ...all);
  // Gridlines fall on round values: steps of 1, 2 or 5 times a power of ten.
  const unit = dmath.pow(10, Math.floor(dmath.log10((top - bottom) / 4)));
  const step = unit * [1, 2, 5, 10].find((m) => m * unit >= (top - bottom) / 4)!;
  const low = Math.floor(bottom / step) * step;
  const high = Math.ceil(top / step) * step;
  const first = xs[0];
  const last = xs[xs.length - 1];
  const x = (v: number) => L + 8 + ((v - first) / (last - first || 1)) * (W - L - R - 16);
  const y = (v: number) => T + ((high - v) / (high - low)) * (H - T - B);
  const ticks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => Number((low + i * step).toFixed(6)));
  // Long integer ranges are labelled in round numbers; short ones skip labels that would touch.
  const every = Math.ceil((22 * (xs.length - 1)) / (W - L - R - 16)) || 1;
  const labelled = xs.length <= 20 ? xs.filter((_, i) => i % every === 0) : xs.filter((v) => v === first || v % (Math.ceil(last / 100) * (isNarrow() ? 20 : 10)) === 0);

  const patterns = strokePatterns(lines);
  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const [px] = svgPoint(event.currentTarget, event);
    onSelect?.(xs.reduce((a, b) => (Math.abs(x(b) - px) < Math.abs(x(a) - px) ? b : a)));
  };

  return (
    <svg className={onSelect ? "viz clickable" : "viz"} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} onPointerDown={onSelect ? pick : undefined}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} y1={y(t)} x2={W - R} y2={y(t)} stroke={LINE} />
          <text x={L - 8} y={y(t) + 4} fill={MUTED} fontSize={12} textAnchor="end">{format(t)}</text>
        </g>
      ))}
      {Number.isInteger(first) && labelled.map((v) => <text key={v} x={x(v)} y={H - 20} fill={MUTED} fontSize={12} textAnchor="middle">{v}</text>)}
      {!Number.isInteger(first) && [0, 0.25, 0.5, 0.75, 1].map((v) => <text key={v} x={x(v)} y={H - 20} fill={MUTED} fontSize={12} textAnchor="middle">{tr(String(v).replace(".", ","), String(v))}</text>)}
      <text x={W - R} y={H - 4} fill={MUTED} fontSize={12} textAnchor="end">{xName}</text>
      {selected !== undefined && <line x1={x(selected)} x2={x(selected)} y1={T} y2={H - B} stroke={TEXT} strokeWidth={2} strokeDasharray="4 5" />}
      {marks.map((m, i) => (
        <g key={m.text}>
          <line x1={x(m.x)} x2={x(m.x)} y1={T + 6 + i * 16} y2={H - B} stroke={AMBER} strokeDasharray="2 4" />
          <text x={noteStart(m.text, x(m.x), L, W - R)} y={T + 10 + i * 16} fill={AMBER} fontSize={12}>{m.text}</text>
        </g>
      ))}
      {lines.map((l, k) => (
        <g key={l.name}>
          {l.whiskers?.map((w, i) => <line key={i} x1={x(xs[i])} x2={x(xs[i])} y1={y(l.values[i] + w)} y2={y(l.values[i] - w)} stroke={l.color} strokeWidth={2} opacity={0.6} />)}
          <polyline points={join(xs.flatMap((v, i) => (Number.isFinite(l.values[i]) ? [[x(v), y(l.values[i])] as [number, number]] : [])))}
            fill="none" stroke={l.color} strokeWidth={2.5} strokeDasharray={patterns[k]} />
          {l.dots && xs.map((v, i) => <circle key={v} cx={x(v)} cy={y(l.values[i])} r={v === selected ? 6 : 3.5} fill={l.color} />)}
        </g>
      ))}
    </svg>
  );
}

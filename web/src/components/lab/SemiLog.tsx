import type { JSX, PointerEvent } from "react";
import { svgPoint } from "../../lib/svg";
import { chartWidth as W } from "./frame";
import { AMBER, join, LINE, MUTED, noteStart, TEXT } from "./view";
import { strokePatterns } from "./patterns";
import { tr } from "../../lib/i18n";
import { dmath } from "../../lib/dmath";

const H = 430;
const L = 62;
const R = 18;
const T = 16;
const B = 40;

export type Series = { name: string; color: string; values: number[]; dashed?: boolean; whiskers?: number[] };

/** Errors against polynomial degree, on a log scale; a click picks the degree. */
export function SemiLog({ degrees, series, selected, marks = [], label, xName = tr("degré du polynôme", "polynomial degree"), onSelect }: {
  degrees: number[]; series: Series[]; selected: number; marks?: { degree: number; text: string }[]; label: string; xName?: string; onSelect?: (degree: number) => void;
}): JSX.Element {
  const all = series.flatMap((s) => s.values).filter((v) => Number.isFinite(v) && v > 0);
  const low = Math.floor(dmath.log10(Math.max(Math.min(...all), 1e-5)));
  const high = Math.max(low + 1, Math.ceil(dmath.log10(Math.max(...all))));
  const x = (d: number) => L + ((d - degrees[0] + 0.4) / (degrees.length - 0.2)) * (W - L - R);
  const y = (v: number) => {
    const e = Math.min(high, Math.max(low, dmath.log10(Math.max(v, dmath.pow(10, low)))));
    return T + ((high - e) / (high - low)) * (H - T - B);
  };
  const patterns = strokePatterns(series);
  // A long list of settings is labelled every other one, or every third, so that the labels never touch.
  const every = Math.max(1, Math.ceil((degrees.length * 22) / (W - L - R)));
  const stride = Math.ceil((high - low) / 7);
  const ticks: number[] = [];
  for (let e = low; e <= high; e += stride) ticks.push(e);

  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const [px] = svgPoint(event.currentTarget, event);
    onSelect?.(degrees.reduce((a, b) => (Math.abs(x(b) - px) < Math.abs(x(a) - px) ? b : a)));
  };

  return (
    <svg className={onSelect ? "viz clickable" : "viz"} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} onPointerDown={onSelect ? pick : undefined}>
      {ticks.map((e) => (
        <g key={e}>
          <line x1={L} y1={y(dmath.pow(10, e))} x2={W - R} y2={y(dmath.pow(10, e))} stroke={LINE} />
          <text x={L - 8} y={y(dmath.pow(10, e)) + 4} fill={MUTED} fontSize={12} textAnchor="end">10<tspan dy={-5} fontSize={9}>{e}</tspan></text>
        </g>
      ))}
      {degrees.map((d, i) => (i % every === 0 || d === selected) && <text key={d} x={x(d)} y={H - 18} fill={d === selected ? TEXT : MUTED} fontSize={12} textAnchor="middle">{d}</text>)}
      <text x={W - R} y={H - 3} fill={MUTED} fontSize={12} textAnchor="end">{xName}</text>
      <line x1={x(selected)} y1={T} x2={x(selected)} y2={H - B} stroke={TEXT} strokeWidth={2} strokeDasharray="4 5" />
      {series.map((s, k) => (
        <g key={s.name}>
          {s.whiskers?.map((w, i) =>
            Number.isFinite(w) && Number.isFinite(s.values[i]) ? (
              <line key={i} x1={x(degrees[i])} x2={x(degrees[i])} y1={y(s.values[i] + w)} y2={y(s.values[i] - w)} stroke={s.color} strokeWidth={2} opacity={0.6} />
            ) : null)}
          <polyline points={join(degrees.flatMap((d, i) => (Number.isFinite(s.values[i]) ? [[x(d), y(s.values[i])] as [number, number]] : [])))}
            fill="none" stroke={s.color} strokeWidth={2.5} strokeDasharray={patterns[k]} />
          {patterns[k] === undefined && degrees.map((d, i) => Number.isFinite(s.values[i]) && <circle key={d} cx={x(d)} cy={y(s.values[i])} r={d === selected ? 6 : 3.5} fill={s.color} />)}
        </g>
      ))}
      {marks.map((m, i) => (
        <g key={m.text}>
          <line x1={x(m.degree)} y1={T + 8 + i * 16} x2={x(m.degree)} y2={H - B} stroke={AMBER} strokeDasharray="2 4" />
          <text x={noteStart(m.text, x(m.degree), L, W - R)} y={T + 12 + i * 16} fill={AMBER} fontSize={12}>{m.text}</text>
        </g>
      ))}
    </svg>
  );
}

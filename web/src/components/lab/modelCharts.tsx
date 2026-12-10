import { useMemo, type JSX } from "react";
import { tr } from "../../lib/i18n";
import { errorMap, SLOPE_RANGE, START_RANGE, type Line, type Model } from "../../lib/demos/model";
import { chartWidth as W, isNarrow } from "./frame";
import { AMBER, CORAL, LINE, MINT, MUTED, SKY, TEXT, join } from "./view";
import { dmath } from "../../lib/dmath";

// The rents of flats against their surface, with the rules drawn over them, and the map of the
// errors of every setting of a line's two knobs.

const L = 50;
const R = 14;
const T = 26;
const B = 34;

export type Rule = { f: Model; color: string; dashed?: boolean; width?: number };
export type Mark = { x: number; y: number; color: string };

/**
 * The flats as points, new flats faint behind them, and any number of rules drawn across. A rule
 * that runs off the chart is held at its edge, and a point off it is pinned there and said so.
 */
export function RentPlot({ homes, fresh = [], rules, shade, at, marks = [], x = [10, 110], top = 1600, label }: {
  homes: { x: number; y: number }[]; fresh?: { x: number; y: number }[]; rules: Rule[]; shade?: [number, number];
  at?: number; marks?: Mark[]; x?: [number, number]; top?: number; label: string;
}): JSX.Element {
  const H = isNarrow() ? 270 : 340;
  const base = H - B;
  const px = (v: number) => L + ((v - x[0]) / (x[1] - x[0])) * (W - L - R);
  const py = (v: number) => base - (v / top) * (base - T);
  const pinned = (v: number) => Math.max(T - 4, Math.min(base + 4, py(v)));
  const step = top > 1800 ? 500 : 400;
  const across = x[1] - x[0] > 120 ? 50 : 20;
  const ticks = Array.from({ length: Math.floor((x[1] - x[0]) / across) + 1 }, (_, i) => Math.ceil(x[0] / across) * across + i * across).filter((v) => v <= x[1]);
  const samples = Array.from({ length: 160 }, (_, i) => x[0] + ((x[1] - x[0]) * i) / 159);
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step).map((v) => (
        <g key={v}>
          <line x1={L} y1={py(v)} x2={W - R} y2={py(v)} stroke={LINE} opacity={v === 0 ? 1 : 0.5} />
          <text x={L - 6} y={py(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{v}</text>
        </g>
      ))}
      <text x={4} y={T - 12} fill={MUTED} fontSize={12}>{tr("€ par mois", "€ per month")}</text>
      {ticks.map((v) => <text key={v} x={px(v)} y={H - 16} fill={MUTED} fontSize={12} textAnchor="middle">{v}</text>)}
      <text x={W - R} y={H - 3} fill={MUTED} fontSize={12} textAnchor="end">{tr("surface (m²)", "area (m²)")}</text>
      {shade && <rect x={px(shade[0])} y={T} width={px(shade[1]) - px(shade[0])} height={base - T} fill={MINT} opacity={0.1} />}
      {fresh.map((p, i) => <circle key={i} cx={px(p.x)} cy={py(p.y)} r={2} fill={AMBER} opacity={0.3} />)}
      {homes.map((p, i) => <circle key={i} cx={px(p.x)} cy={py(p.y)} r={4.2} fill={SKY} stroke="var(--bg)" strokeWidth={1} />)}
      {rules.map((r, i) => (
        <polyline key={i} points={join(samples.map((v) => [px(v), pinned(r.f(v))]))} fill="none" stroke={r.color}
          strokeWidth={r.width ?? 2.4} strokeDasharray={r.dashed ? "6 5" : undefined} strokeLinejoin="round" />
      ))}
      {at !== undefined && <line x1={px(at)} y1={T} x2={px(at)} y2={base} stroke={TEXT} strokeWidth={1.4} strokeDasharray="3 4" />}
      {marks.map((m, i) => {
        const off = m.y > top || m.y < 0;
        return (
          <g key={i}>
            <circle cx={px(m.x)} cy={pinned(m.y)} r={6} fill={m.color} stroke={TEXT} strokeWidth={2} />
            {off && <text x={px(m.x) + (px(m.x) > W / 2 ? -10 : 10)} y={pinned(m.y) + (m.y > top ? 14 : -8)} fill={TEXT} fontSize={12} textAnchor={px(m.x) > W / 2 ? "end" : "start"}>{tr("hors du graphique", "off the chart")}</text>}
          </g>
        );
      })}
    </svg>
  );
}

const CELLS = 40;
/** How many times the best error a cell can have before it is drawn at full colour. */
const DEEPEST = 8;

/** Every setting of the line's two knobs, coloured by its error: the valley is where the best settings lie. */
export function ErrorMap({ line, best, noise, label }: { line: Line; best?: Line; noise?: number; label: string }): JSX.Element {
  const H = isNarrow() ? 230 : 300;
  const base = H - B;
  const map = useMemo(() => errorMap(CELLS, noise), [noise]);
  const floor = Math.min(...map.flat());
  const w = (W - L - R) / CELLS;
  const h = (base - T) / CELLS;
  const px = (slope: number) => L + ((slope - SLOPE_RANGE.min) / (SLOPE_RANGE.max - SLOPE_RANGE.min)) * (W - L - R);
  const py = (start: number) => base - ((start - START_RANGE.min) / (START_RANGE.max - START_RANGE.min)) * (base - T);
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {map.map((row, r) => row.map((e, c) => {
        const t = Math.min(1, dmath.log(e / floor) / dmath.log(DEEPEST));
        return <rect key={`${r}-${c}`} x={L + c * w} y={base - (r + 1) * h} width={w + 0.5} height={h + 0.5} fill={CORAL} opacity={0.08 + 0.82 * t} />;
      }))}
      {[0, 5, 10, 15, 20].map((v) => <text key={v} x={px(v)} y={H - 16} fill={MUTED} fontSize={12} textAnchor={v === 0 ? "start" : v === 20 ? "end" : "middle"}>{v}</text>)}
      <text x={W - R} y={H - 3} fill={MUTED} fontSize={12} textAnchor="end">{tr("pente (€ par m²)", "slope (€ per m²)")}</text>
      {[0, 500, 1000].map((v) => <text key={v} x={L - 6} y={py(v) + (v === 1000 ? 10 : 0)} fill={MUTED} fontSize={12} textAnchor="end">{v}</text>)}
      <text x={4} y={T - 12} fill={MUTED} fontSize={12}>{tr("départ (€)", "intercept (€)")}</text>
      <rect x={L} y={T} width={W - L - R} height={base - T} fill="none" stroke={LINE} />
      {best && (
        <g transform={`translate(${px(best.slope)} ${py(best.start)})`}>
          <path d="M0 -9L9 0L0 9L-9 0Z" fill={MINT} stroke={TEXT} strokeWidth={2} />
        </g>
      )}
      <circle cx={px(line.slope)} cy={py(line.start)} r={6.5} fill="none" stroke={TEXT} strokeWidth={2.6} />
      <circle cx={px(line.slope)} cy={py(line.start)} r={2.2} fill={TEXT} />
    </svg>
  );
}

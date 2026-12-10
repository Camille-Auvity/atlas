import { useId, useRef, type JSX, type PointerEvent } from "react";
import { density, longRun, type Params } from "../../lib/demos/regimes";
import { num } from "../../lib/format";
import { LOCALE, tr } from "../../lib/i18n";
import { svgPoint } from "../../lib/svg";
import { chartWidth as W } from "./frame";
import { AMBER, BG, CORAL, join, LINE, MINT, MUTED, SKY, TEXT } from "./view";
import { strokePatterns } from "./patterns";
import { dmath } from "../../lib/dmath";

/** A percentage as the language writes it: a space before the sign in French, none in English. */
const pc = (v: number | string) => tr(`${v} %`, `${v}%`);

const L = 52;
const R = 16;
const T = 16;
const B = 40;

/** Histogram of the monthly returns with the two normal curves, each weighted by its long-run share. */
export function MixPlot({ returns, params, month, onMonth }: {
  returns: number[]; params: Params; month: number; onMonth?: (r: number) => void;
}): JSX.Element {
  const H = 380;
  const dragging = useRef(false);
  const LOW = -25;
  const HIGH = 20;
  const STEP = 1.5;
  const bins = Array.from({ length: (HIGH - LOW) / STEP }, (_, i) => returns.filter((r) => r >= LOW + i * STEP && r < LOW + (i + 1) * STEP).length / (returns.length * STEP));
  const shares = longRun(params);
  const part = (k: 0 | 1, r: number) => shares[k] * density(r, params.mu[k], params.sigma[k]);
  const grid = Array.from({ length: 181 }, (_, i) => LOW + (i / 180) * (HIGH - LOW));
  const top = 1.08 * Math.max(...bins, ...grid.map((r) => part(0, r) + part(1, r)));
  const x = (r: number) => L + ((r - LOW) / (HIGH - LOW)) * (W - L - R);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const curve = (f: (r: number) => number) => join(grid.map((r) => [x(r), y(f(r))]));
  const place = (event: PointerEvent<SVGSVGElement>) => {
    const [px] = svgPoint(event.currentTarget, event);
    onMonth?.(Math.round(Math.max(LOW, Math.min(HIGH, LOW + ((px - L) / (W - L - R)) * (HIGH - LOW))) * 10) / 10);
  };
  return (
    <svg className={onMonth ? "viz draggable" : "viz"} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("Répartition des rendements mensuels et les deux lois", "Distribution of the monthly returns and the two laws")}
      {...(onMonth ? {
        onPointerDown: (e: PointerEvent<SVGSVGElement>) => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); place(e); },
        onPointerMove: (e: PointerEvent<SVGSVGElement>) => { if (dragging.current) place(e); },
        onPointerUp: () => { dragging.current = false; }, onPointerCancel: () => { dragging.current = false; },
      } : {})}>
      {[-20, -10, 0, 10, 20].map((r) => (
        <g key={r}>
          <line x1={x(r)} x2={x(r)} y1={T} y2={H - B} stroke={LINE} />
          <text x={x(r)} y={H - 20} fill={MUTED} fontSize={12} textAnchor={r === HIGH ? "end" : "middle"}>{pc(r)}</text>
        </g>
      ))}
      <text x={W - R} y={H - 4} fill={MUTED} fontSize={12} textAnchor="end">{tr("rendement du mois", "monthly return")}</text>
      {bins.map((v, i) => <rect key={i} x={x(LOW + i * STEP) + 1} y={y(v)} width={x(LOW + STEP) - x(LOW) - 2} height={H - B - y(v)} fill={MUTED} opacity={0.28} />)}
      <polyline points={curve((r) => part(0, r))} fill="none" stroke={MINT} strokeWidth={2.5} />
      <polyline points={curve((r) => part(1, r))} fill="none" stroke={CORAL} strokeWidth={2.5} />
      <polyline points={curve((r) => part(0, r) + part(1, r))} fill="none" stroke={TEXT} strokeWidth={1.5} strokeDasharray="5 5" />
      <line x1={x(month)} x2={x(month)} y1={T} y2={H - B} stroke={AMBER} strokeWidth={2.5} cursor={onMonth ? "ew-resize" : undefined} />
      <circle cx={x(month)} cy={y(part(0, month))} r={5.5} fill={MINT} stroke={BG} strokeWidth={1.5} />
      <circle cx={x(month)} cy={y(part(1, month))} r={5.5} fill={CORAL} stroke={BG} strokeWidth={1.5} />
      <text x={x(month)} y={T + 12} dx={month > -2 ? -8 : 8} fill={AMBER} fontSize={13} textAnchor={month > -2 ? "end" : "start"} stroke={BG} strokeWidth={4} paintOrder="stroke">{pc(num(month, 1))}</text>
    </svg>
  );
}

/** A window of months: the returns above, the probability of turbulence below. */
export function MonthsPlot({ returns, states, filtered, smoothed, from, size, current, onPick, onDrag }: {
  returns: number[]; states: number[] | null; filtered: number[]; smoothed: number[] | null;
  from: number; size: number; current: number;
  /** Without them, the months are only looked at. */
  onPick?: (t: number) => void; onDrag?: (t: number, value: number) => void;
}): JSX.Element {
  const H = 470;
  const TOP = { y: T, h: 190 };
  const LOWER = { y: T + 222, h: H - B - T - 222 };
  const drag = useRef<number | null>(null);
  const clip = useId();
  const months = returns.slice(from, from + size);
  const reach = Math.max(15, Math.ceil(Math.max(...months.map(Math.abs)) / 5) * 5);
  const slot = (W - L - R) / months.length;
  const x = (i: number) => L + (i + 0.5) * slot;
  const yr = (r: number) => TOP.y + ((reach - r) / (2 * reach)) * TOP.h;
  const yp = (p: number) => LOWER.y + (1 - p) * LOWER.h;
  const index = (px: number) => Math.max(0, Math.min(months.length - 1, Math.floor((px - L) / slot)));
  const now = current - from;
  const upTo = (values: number[]) => join(values.slice(from, current + 1).map((p, i) => [x(i), yp(p)]));
  return (
    <svg className={onPick && onDrag ? "viz draggable" : "viz"} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("Rendements mois par mois et probabilité du régime agité", "Month-by-month returns and the probability of the turbulent regime")}
      {...(onPick && onDrag ? {
        onPointerDown: (e: PointerEvent<SVGSVGElement>) => {
          const [px, py] = svgPoint(e.currentTarget, e);
          const i = index(px);
          onPick(from + i);
          if (py < TOP.y + TOP.h + 8) { drag.current = i; e.currentTarget.setPointerCapture(e.pointerId); }
        },
        onPointerMove: (e: PointerEvent<SVGSVGElement>) => {
          if (drag.current === null) return;
          const [, py] = svgPoint(e.currentTarget, e);
          onDrag(from + drag.current, Math.round(Math.max(-reach, Math.min(reach, reach - ((py - TOP.y) / TOP.h) * 2 * reach)) * 10) / 10);
        },
        onPointerUp: () => { drag.current = null; }, onPointerCancel: () => { drag.current = null; },
      } : {})}>
      <defs><clipPath id={clip}><rect x={L} y={TOP.y} width={W - L - R} height={TOP.h} /></clipPath></defs>
      {states && months.map((_, i) => states[from + i] === 1 && <rect key={i} x={L + i * slot} y={TOP.y} width={slot + 0.5} height={LOWER.y + LOWER.h - TOP.y} fill={AMBER} opacity={0.11} />)}
      {[-reach, 0, reach].map((r) => (
        <g key={r}>
          <line x1={L} x2={W - R} y1={yr(r)} y2={yr(r)} stroke={r === 0 ? MUTED : LINE} />
          <text x={L - 8} y={yr(r) + 4} fill={MUTED} fontSize={12} textAnchor="end">{pc(r)}</text>
        </g>
      ))}
      <g clipPath={`url(#${clip})`}>
        {months.map((r, i) => <rect key={i} x={x(i) - slot * 0.34} y={Math.min(yr(r), yr(0))} width={slot * 0.68} height={Math.max(1, Math.abs(yr(r) - yr(0)))}
          fill={i === now ? TEXT : r >= 0 ? MINT : CORAL} opacity={i <= now ? 1 : 0.28} cursor={onDrag ? "ns-resize" : undefined} />)}
      </g>
      {[0, 0.5, 1].map((p) => (
        <g key={p}>
          <line x1={L} x2={W - R} y1={yp(p)} y2={yp(p)} stroke={p === 0.5 ? MUTED : LINE} strokeDasharray={p === 0.5 ? "3 5" : undefined} />
          <text x={L - 8} y={yp(p) + 4} fill={MUTED} fontSize={12} textAnchor="end">{pc(p * 100)}</text>
        </g>
      ))}
      <text x={L} y={LOWER.y - 10} fill={TEXT} fontSize={12}>{tr("probabilité du régime agité", "probability of the turbulent regime")}</text>
      {smoothed && <polyline points={join(smoothed.slice(from, from + months.length).map((p, i) => [x(i), yp(p)]))} fill="none" stroke={SKY} strokeWidth={2} strokeDasharray="6 5" />}
      <polyline points={upTo(filtered)} fill="none" stroke={CORAL} strokeWidth={3} />
      {now >= 0 && now < months.length && (
        <>
          <line x1={x(now)} x2={x(now)} y1={TOP.y} y2={LOWER.y + LOWER.h} stroke={TEXT} strokeDasharray="3 4" />
          <circle cx={x(now)} cy={yp(filtered[current])} r={6} fill={CORAL} stroke={BG} strokeWidth={2} />
        </>
      )}
      {months.map((_, i) => (from + i) % 12 === 0 && <text key={i} x={x(i)} y={H - 20} fill={MUTED} fontSize={12} textAnchor="middle">{(from + i) / 12}</text>)}
      <text x={W - R} y={H - 4} fill={MUTED} fontSize={12} textAnchor="end">{tr("année de l'échantillon", "sample year")}</text>
    </svg>
  );
}

export type Wealth = { name: string; color: string; values: number[]; dashed?: boolean };

/** Growth of one euro under each strategy, on a log scale, revealed up to month `count`. */
export function WealthPlot({ series, count, firstYear }: { series: Wealth[]; count: number; firstYear: number }): JSX.Element {
  const H = 380;
  const all = series.flatMap((s) => s.values);
  const low = Math.floor(dmath.log10(Math.min(...all)) * 2) / 2;
  const high = Math.max(low + 0.5, Math.ceil(dmath.log10(Math.max(...all)) * 2) / 2);
  const length = series[0].values.length - 1;
  const x = (i: number) => L + (i / length) * (W - L - R);
  const y = (v: number) => T + ((high - dmath.log10(v)) / (high - low)) * (H - T - B);
  const marks = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].filter((v) => dmath.log10(v) >= low && dmath.log10(v) <= high);
  const years = length / 12;
  const stride = years > 30 ? 10 : 1;
  const patterns = strokePatterns(series);
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("Valeur d'un euro investi selon la stratégie", "Value of one euro invested, by strategy")}>
      {marks.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={v === 1 ? MUTED : LINE} />
          <text x={L - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{v.toLocaleString(LOCALE, { useGrouping: false })}</text>
        </g>
      ))}
      {Array.from({ length: Math.floor(years / stride) + 1 }, (_, i) => i * stride).map((n) => <text key={n} x={x(n * 12)} y={H - 20} fill={MUTED} fontSize={12} textAnchor="middle">{firstYear + n}</text>)}
      <text x={W - R} y={H - 4} fill={MUTED} fontSize={12} textAnchor="end">{tr("année de l'échantillon", "sample year")}</text>
      {series.map((s, k) => <polyline key={s.name} points={join(s.values.slice(0, count + 1).map((v, i) => [x(i), y(v)]))} fill="none" stroke={s.color} strokeWidth={2.2} strokeDasharray={patterns[k]} />)}
    </svg>
  );
}

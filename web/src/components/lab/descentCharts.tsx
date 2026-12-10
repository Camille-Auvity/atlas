import { useId, useRef, type JSX, type PointerEvent } from "react";
import { contour, parabola, TARGET, type Beta, type Design, type Eigen } from "../../lib/demos/descent";
import { num } from "../../lib/format";
import { svgPoint } from "../../lib/svg";
import { chartWidth as W, isNarrow } from "./frame";
import { AMBER, BG, CORAL, join, LINE, MINT, MUTED, TEXT } from "./view";
import { strokePatterns } from "./patterns";
import { tr } from "../../lib/i18n";
import { dmath } from "../../lib/dmath";

const L = 46;
const R = 16;
const T = 16;
const B = 40;

/** Keeps exploding paths drawable: far off the chart, but still a number. */
const hold = (v: number) => (Number.isFinite(v) ? Math.max(-4000, Math.min(4000, v)) : -4000);

/** Press and drag anywhere on the chart. */
function useDrag(place: (px: number, py: number) => void) {
  const dragging = useRef(false);
  const at = (event: PointerEvent<SVGSVGElement>) => place(...svgPoint(event.currentTarget, event));
  return {
    onPointerDown: (e: PointerEvent<SVGSVGElement>) => {
      dragging.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      at(e);
    },
    onPointerMove: (e: PointerEvent<SVGSVGElement>) => {
      if (dragging.current) at(e);
    },
    onPointerUp: () => {
      dragging.current = false;
    },
    onPointerCancel: () => {
      dragging.current = false;
    },
  };
}

/** L(b) = (b − 3)², the steps taken on it and the slope under the current one. */
export function ParabolaPlot({ path, count, onStart }: { path: number[]; count: number; onStart?: (b: number) => void }): JSX.Element {
  const H = 430;
  const clip = useId();
  const x = (b: number) => L + ((b + 2) / 10) * (W - L - R);
  const y = (v: number) => T + ((26 - v) / 26) * (H - T - B);
  const handlers = useDrag((px) => onStart?.(Math.round(Math.max(-2, Math.min(8, ((px - L) / (W - L - R)) * 10 - 2)) * 100) / 100));
  const shown = path.slice(0, count + 1);
  const here = shown[shown.length - 1];
  const slope = 2 * (here - TARGET);
  const reach = 1.4 / dmath.hypot(1, slope / 5);
  return (
    <svg className={onStart ? "viz draggable" : "viz"} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("La perte selon b et les pas de la descente", "The loss as a function of b, and the steps of the descent")} {...(onStart ? handlers : {})}>
      <defs><clipPath id={clip}><rect x={L} y={T} width={W - L - R} height={H - T - B} /></clipPath></defs>
      {[0, 5, 10, 15, 20, 25].map((v) => (
        <g key={v}>
          <line x1={L} y1={y(v)} x2={W - R} y2={y(v)} stroke={LINE} />
          <text x={L - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{v}</text>
        </g>
      ))}
      {[-2, 0, 2, 3, 4, 6, 8].map((b) => <text key={b} x={x(b)} y={H - 20} fill={b === TARGET ? TEXT : MUTED} fontSize={12} textAnchor="middle">{b}</text>)}
      <text x={W - R} y={H - 4} fill={MUTED} fontSize={12} textAnchor="end">b</text>
      <g clipPath={`url(#${clip})`}>
        <polyline points={join(Array.from({ length: 121 }, (_, i) => { const b = -2.2 + i * 0.0867; return [x(b), y(parabola(b))] as [number, number]; }))} fill="none" stroke={MINT} strokeWidth={2.5} />
        <line x1={x(TARGET)} x2={x(TARGET)} y1={T} y2={H - B} stroke={LINE} strokeDasharray="3 5" />
        <polyline points={join(shown.map((b) => [hold(x(b)), hold(y(parabola(b)))]))} fill="none" stroke={CORAL} strokeWidth={1.5} opacity={0.75} />
        {shown.map((b, i) => <circle key={i} cx={hold(x(b))} cy={hold(y(parabola(b)))} r={i === 0 ? 7 : 4} fill={i === 0 ? "none" : CORAL} stroke={CORAL} strokeWidth={2} />)}
        {Math.abs(here - TARGET) < 6 && (
          <line x1={x(here - reach)} y1={y(parabola(here) - slope * reach)} x2={x(here + reach)} y2={y(parabola(here) + slope * reach)} stroke={AMBER} strokeWidth={3} />
        )}
        <circle cx={hold(x(here))} cy={hold(y(parabola(here)))} r={8} fill={CORAL} stroke={BG} strokeWidth={2} />
      </g>
      <text x={W - R - 6} y={T + 14} fill={AMBER} fontSize={12} textAnchor="end">{tr("pente sous le point :", "slope under the point:")} {num(slope, 2)}</text>
      {(here < -2 || here > 8) && <text x={W / 2} y={T + 40} fill={CORAL} fontSize={14} textAnchor="middle">{tr("le point est sorti du graphique :", "the point has left the chart:")} b = {num(here, 1)}</text>}
    </svg>
  );
}

const LEVELS = [0.03, 0.15, 0.4, 0.9, 1.7, 3, 4.8, 7, 10];
const B1 = { min: -3, max: 4.2 };
const B2 = { min: -1.9, max: 2.5 };

export type Trail = { name: string; points: Beta[]; color: string; width?: number; dots?: boolean; dashed?: boolean };

/** The loss over (β₁, β₂) seen from above, with the paths walked on it. */
export function BowlPlot({ design, axes, trails, onStart, top = B2.max }: {
  design: Pick<Design, "A" | "best">; axes: Eigen; trails: Trail[]; onStart?: (beta: Beta) => void;
  /** The highest β₂ shown, raised where the paths climb further. */
  top?: number;
}): JSX.Element {
  const H = 480;
  const clip = useId();
  const x = (b: number) => L + ((b - B1.min) / (B1.max - B1.min)) * (W - L - R);
  const y = (b: number) => T + ((top - b) / (top - B2.min)) * (H - T - B);
  const clamp = (v: number, range: { min: number; max: number }) => Math.round(Math.max(range.min, Math.min(range.max, v)) * 100) / 100;
  const handlers = useDrag((px, py) => onStart?.([
    clamp(B1.min + ((px - L) / (W - L - R)) * (B1.max - B1.min), B1),
    clamp(top - ((py - T) / (H - T - B)) * (top - B2.min), { min: B2.min, max: top }),
  ]));
  const [c1, c2] = design.best;
  const along = (v: Beta, t: number): [number, number] => [x(c1 + t * v[0]), y(c2 + t * v[1])];
  const axis = (v: Beta, color: string) => {
    const [x1, y1] = along(v, -6);
    const [x2, y2] = along(v, 6);
    return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={1.5} strokeDasharray="3 6" opacity={0.8} />;
  };
  return (
    <svg className={onStart ? "viz draggable" : "viz"} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("La perte selon les deux coefficients, vue de dessus", "The loss as a function of the two coefficients, seen from above")} {...(onStart ? handlers : {})}>
      <defs><clipPath id={clip}><rect x={L} y={T} width={W - L - R} height={H - T - B} /></clipPath></defs>
      {[-1, 0, 1, 2, 3].filter((b) => b <= top).map((b) => <text key={b} x={L - 8} y={y(b) + 4} fill={MUTED} fontSize={12} textAnchor="end">{b}</text>)}
      {[-3, -2, -1, 0, 1, 2, 3, 4].map((b) => <text key={b} x={x(b)} y={H - 20} fill={MUTED} fontSize={12} textAnchor="middle">{b}</text>)}
      <text x={W - R} y={H - 4} fill={MUTED} fontSize={12} textAnchor="end">β₁</text>
      <text x={8} y={T + 30} fill={MUTED} fontSize={12}>β₂</text>
      <rect x={L} y={T} width={W - L - R} height={H - T - B} fill="none" stroke={LINE} />
      <g clipPath={`url(#${clip})`}>
        {LEVELS.map((level, i) => (
          <polyline key={level} points={join(contour(design, level, 120).map(([a, b]) => [hold(x(a)), hold(y(b))]))} fill="none" stroke={MINT} strokeWidth={1.5} opacity={0.75 - i * 0.06} />
        ))}
        {axis(axes.steep, AMBER)}
        {axis(axes.flat, TEXT)}
        {trails.map((t) => (
          <g key={t.name}>
            <polyline points={join(t.points.map(([a, b]) => [hold(x(a)), hold(y(b))]))} fill="none" stroke={t.color} strokeWidth={t.width ?? 2.5} strokeLinejoin="round" strokeDasharray={t.dashed ? "6 6" : undefined} />
            {t.dots && t.points.map(([a, b], i) => <circle key={i} cx={hold(x(a))} cy={hold(y(b))} r={3} fill={t.color} />)}
            <circle cx={hold(x(t.points[t.points.length - 1][0]))} cy={hold(y(t.points[t.points.length - 1][1]))} r={7} fill={t.color} stroke={BG} strokeWidth={2} />
          </g>
        ))}
        {trails.length > 0 && <circle cx={x(trails[0].points[0][0])} cy={y(trails[0].points[0][1])} r={9} fill="none" stroke={TEXT} strokeWidth={2} />}
        <path d={`M${x(c1)} ${y(c2) - 11}l3 8h8l-6.5 5l2.5 8l-7 -5l-7 5l2.5 -8l-6.5 -5h8z`} fill={TEXT} />
      </g>
      {/* On a phone the two notes go to the empty lower corner, away from the path. */}
      <g stroke={BG} strokeWidth={5} paintOrder="stroke" fontSize={12} textAnchor={isNarrow() ? "start" : "end"}>
        <text x={isNarrow() ? L + 6 : W - R - 6} y={isNarrow() ? H - B - 24 : T + 14} fill={AMBER}>{isNarrow() ? tr("ambre :", "amber:") : tr("pointillés ambre : direction", "amber dashes: direction")} {tr("la plus raide", "steepest")}, λ = {num(axes.big, 2)}</text>
        <text x={isNarrow() ? L + 6 : W - R - 6} y={isNarrow() ? H - B - 8 : T + 30} fill={TEXT}>{isNarrow() ? tr("l’autre :", "the other:") : tr("autres pointillés : direction", "other dashes: direction")} {tr("la plus plate", "flattest")}, λ = {num(axes.small, 2)}</text>
      </g>
    </svg>
  );
}

/** Positive quantities against a step count, on a log scale. */
export function LogLines({ series, count, xName, label, span, goal, ticks: named, floor = 1e-6, ceiling = 1e4 }: {
  series: { name: string; color: string; values: number[]; dashed?: boolean }[]; xName: string; label: string;
  /** The step marked by an upright, if one is being followed. */
  count?: number;
  /** Value of the last abscissa, when the points are not one per unit. */
  span: number;
  /** A level to stay under, drawn across the chart. */
  goal?: number;
  /** Names under chosen points, in place of the four quarters of the span. */
  ticks?: [index: number, name: string][];
  /** The smallest value the scale goes down to. */
  floor?: number;
  /** The largest value the scale goes up to. */
  ceiling?: number;
}): JSX.Element {
  // Alone on the stage, the chart takes the height of the other views.
  const H = 400;
  const left = 62;
  const all = [...series.flatMap((s) => s.values), goal ?? 0].filter((v) => Number.isFinite(v) && v > 0);
  const low = Math.floor(dmath.log10(Math.max(floor, Math.min(...all, 1))));
  const high = Math.max(low + 1, Math.ceil(dmath.log10(Math.min(ceiling, Math.max(...all, 1e-5)))));
  const length = Math.max(...series.map((s) => s.values.length)) - 1;
  const x = (i: number) => left + (i / length) * (W - left - R);
  const y = (v: number) => {
    const e = v > 0 ? dmath.log10(v) : low;
    return T + ((high - Math.max(low, Math.min(high, Number.isFinite(e) ? e : high))) / (high - low)) * (H - T - B);
  };
  const patterns = strokePatterns(series);
  const stride = Math.ceil((high - low) / 5);
  const ticks = Array.from({ length: Math.floor((high - low) / stride) + 1 }, (_, i) => low + i * stride);
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {ticks.map((e) => (
        <g key={e}>
          <line x1={left} y1={y(dmath.pow(10, e))} x2={W - R} y2={y(dmath.pow(10, e))} stroke={LINE} />
          <text x={left - 8} y={y(dmath.pow(10, e)) + 4} fill={MUTED} fontSize={12} textAnchor="end">10<tspan dy={-5} fontSize={9}>{e}</tspan></text>
        </g>
      ))}
      {(named ?? [0, 0.25, 0.5, 0.75, 1].map((t): [number, string] => [t * length, num(t * span, Number.isInteger(t * span) ? 0 : 1)])).map(([i, name]) => (
        <text key={i} x={x(i)} y={H - 20} fill={MUTED} fontSize={12} textAnchor="middle">{name}</text>
      ))}
      <text x={W - R} y={H - 4} fill={MUTED} fontSize={12} textAnchor="end">{xName}</text>
      {count !== undefined && <line x1={x(count)} x2={x(count)} y1={T} y2={H - B} stroke={TEXT} strokeWidth={1.5} strokeDasharray="4 5" />}
      {series.map((s, k) => (
        <polyline key={s.name} points={join(s.values.map((v, i) => [x(i), y(v)]))} fill="none" stroke={s.color} strokeWidth={2.5} strokeDasharray={patterns[k]} />
      ))}
      {goal !== undefined && (
        <g>
          <line x1={left} x2={W - R} y1={y(goal)} y2={y(goal)} stroke={MINT} strokeWidth={2} />
          <text x={W - R - 6} y={y(goal) - 8} textAnchor="end" fill={MINT} fontSize={12} stroke={BG} strokeWidth={5} paintOrder="stroke">{tr("objectif : sous", "goal: under")} {num(goal, 2)}</text>
        </g>
      )}
    </svg>
  );
}

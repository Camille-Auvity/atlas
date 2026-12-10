import { useId, useRef, type JSX, type MouseEvent, type PointerEvent } from "react";
import type { Point2 } from "../../lib/demos/pca";
import { num, percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { svgPoint } from "../../lib/svg";
import { chartWidth as W, isNarrow } from "./frame";
import { AMBER, BG, CORAL, join, LINE, LOADING_COLORS, MINT, MUTED, SKY, TEXT } from "./view";
import { dmath } from "../../lib/dmath";

const L = 52;
const R = 16;
const T = 16;
const B = 40;

/** Round tick values covering [low, high] in about `count` steps. */
function ticks(low: number, high: number, count = 4): number[] {
  const unit = dmath.pow(10, Math.floor(dmath.log10((high - low) / count)));
  const step = unit * [1, 2, 5, 10].find((m) => m * unit >= (high - low) / count)!;
  const first = Math.ceil(low / step);
  return Array.from({ length: Math.floor(high / step) - first + 1 }, (_, i) => Number(((first + i) * step).toFixed(6)));
}

const digits = (v: number) => (Number.isInteger(v) ? 0 : 1);

/**
 * A cloud in the plane, both axes in the same unit, with a direction through
 * its centre and the projection of every point on it.
 */
export function CloudPlot({ points, mean, angle, first, reach, names, onTurn, onMove, onToggle }: {
  points: Point2[]; mean: Point2; angle: number;
  /** Angle of the first component. */
  first: number;
  /** Half-height of the chart, in data units. */
  reach: number; names: [string, string];
  /** Without them, the cloud is only looked at. */
  onTurn?: (degrees: number) => void; onMove?: (index: number, x: number, y: number) => void; onToggle?: (index: number, x: number, y: number) => void;
}): JSX.Element {
  // On a phone the height stays under the width, so that the horizontal reach is never the smaller one.
  const H = isNarrow() ? 340 : 430;
  const clip = useId();
  const drag = useRef<number | "turn" | null>(null);
  const unit = (H - T - B) / (2 * reach);
  const wide = (W - L - R) / 2 / unit;
  const x = (v: number) => L + (W - L - R) / 2 + v * unit;
  const y = (v: number) => T + (H - T - B) / 2 - v * unit;
  const round = (v: number, limit: number) => Number(Math.max(-limit, Math.min(limit, v)).toFixed(reach > 10 ? 1 : 3));
  const read = (event: PointerEvent<SVGSVGElement> | MouseEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(event.currentTarget, event);
    const vx = (px - x(0)) / unit;
    const vy = (y(0) - py) / unit;
    return {
      index: points.findIndex((p) => dmath.hypot(x(p[0]) - px, y(p[1]) - py) < 10),
      x: round(vx, wide), y: round(vy, reach),
      degrees: ((dmath.atan2(vy - mean[1], vx - mean[0]) * 180) / Math.PI + 360) % 180,
    };
  };
  const t = (angle * Math.PI) / 180;
  const u: Point2 = [dmath.cos(t), dmath.sin(t)];
  const on = (p: Point2): Point2 => {
    const along = (p[0] - mean[0]) * u[0] + (p[1] - mean[1]) * u[1];
    return [mean[0] + along * u[0], mean[1] + along * u[1]];
  };
  const line = (degrees: number, color: string, width: number, dash?: string) => {
    const a = (degrees * Math.PI) / 180;
    const far = 4 * (wide + reach);
    return <line x1={x(mean[0] - far * dmath.cos(a))} y1={y(mean[1] - far * dmath.sin(a))} x2={x(mean[0] + far * dmath.cos(a))} y2={y(mean[1] + far * dmath.sin(a))} stroke={color} strokeWidth={width} strokeDasharray={dash} />;
  };
  return (
    <svg className={onTurn ? "viz draggable" : "viz"} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("Le nuage des deux variables et la direction de projection", "The cloud of the two variables and the projection direction")}
      {...(onTurn && onMove && onToggle ? {
        onPointerDown: (e: PointerEvent<SVGSVGElement>) => {
          const at = read(e);
          drag.current = at.index >= 0 ? at.index : "turn";
          e.currentTarget.setPointerCapture(e.pointerId);
          if (at.index < 0) onTurn(at.degrees);
        },
        onPointerMove: (e: PointerEvent<SVGSVGElement>) => {
          if (drag.current === null) return;
          const at = read(e);
          if (drag.current === "turn") onTurn(at.degrees);
          else onMove(drag.current, at.x, at.y);
        },
        onPointerUp: () => { drag.current = null; }, onPointerCancel: () => { drag.current = null; },
        onDoubleClick: (e: MouseEvent<SVGSVGElement>) => { const at = read(e); onToggle(at.index, at.x, at.y); },
      } : {})}>
      <defs><clipPath id={clip}><rect x={L} y={T} width={W - L - R} height={H - T - B} /></clipPath></defs>
      {ticks(-reach, reach).map((v) => (
        <g key={v}>
          <line x1={L} y1={y(v)} x2={W - R} y2={y(v)} stroke={LINE} />
          <text x={L - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{num(v, digits(v))}</text>
        </g>
      ))}
      {ticks(-wide, wide, 7).map((v) => <text key={v} x={x(v)} y={H - 20} fill={MUTED} fontSize={12} textAnchor="middle">{num(v, digits(v))}</text>)}
      <text x={W - R} y={H - 4} fill={MUTED} fontSize={12} textAnchor="end">{names[0]}</text>
      <g clipPath={`url(#${clip})`}>
        {points.map((p, i) => { const q = on(p); return <line key={i} x1={x(p[0])} y1={y(p[1])} x2={x(q[0])} y2={y(q[1])} stroke={MUTED} opacity={0.3} />; })}
        {line(first, CORAL, 2, "7 6")}
        {line(angle, AMBER, 2.5)}
        {points.map((p, i) => <circle key={i} cx={x(p[0])} cy={y(p[1])} r={4.5} fill={SKY} stroke={BG} strokeWidth={1.5} cursor={onTurn ? "pointer" : undefined} />)}
        {points.map((p, i) => { const q = on(p); return <circle key={i} cx={x(q[0])} cy={y(q[1])} r={2.5} fill={AMBER} />; })}
      </g>
      <text x={L + 6} y={T + 14} fill={TEXT} fontSize={12} stroke={BG} strokeWidth={4} paintOrder="stroke">{names[1]}</text>
    </svg>
  );
}

const mx = (m: number) => L + ((m - 1) / 29) * (W - L - R - 8) + 4;

function MaturityAxis({ height }: { height: number }): JSX.Element {
  return (
    <>
      {[1, 5, 10, 15, 20, 25, 30].map((m) => <text key={m} x={mx(m)} y={height - 20} fill={MUTED} fontSize={12} textAnchor="middle">{m}</text>)}
      <text x={W - R} y={height - 4} fill={MUTED} fontSize={12} textAnchor="end">{tr("maturité (années)", "maturity (years)")}</text>
    </>
  );
}

/** One month of the 30 maturities and its version rebuilt from a few components. */
export function MonthPlot({ actual, rebuilt, low, high, onDrag }: {
  actual: number[]; rebuilt: number[]; low: number; high: number; onDrag?: (maturity: number, value: number) => void;
}): JSX.Element {
  const H = 360;
  const dragging = useRef(false);
  const y = (v: number) => T + ((high - v) / (high - low)) * (H - T - B);
  const place = (event: PointerEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(event.currentTarget, event);
    const j = Math.max(0, Math.min(29, Math.round(((px - L - 4) / (W - L - R - 8)) * 29)));
    onDrag?.(j, Math.round(Math.max(low, Math.min(high, high - ((py - T) / (H - T - B)) * (high - low)))));
  };
  return (
    <svg className={onDrag ? "viz draggable" : "viz"} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("Le mois affiché et sa reconstruction", "The month shown and its reconstruction")}
      onPointerDown={onDrag ? (e) => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); place(e); } : undefined}
      onPointerMove={onDrag ? (e) => { if (dragging.current) place(e); } : undefined}
      onPointerUp={() => { dragging.current = false; }} onPointerCancel={() => { dragging.current = false; }}>
      {ticks(low, high).map((v) => (
        <g key={v}>
          <line x1={L} y1={y(v)} x2={W - R} y2={y(v)} stroke={v === 0 ? MUTED : LINE} />
          <text x={L - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{num(v, 0)}</text>
        </g>
      ))}
      <MaturityAxis height={H} />
      <polyline points={join(rebuilt.map((v, j) => [mx(j + 1), y(v)]))} fill="none" stroke={CORAL} strokeWidth={3} />
      {actual.map((v, j) => <line key={j} x1={mx(j + 1)} x2={mx(j + 1)} y1={y(v)} y2={y(rebuilt[j])} stroke={MUTED} opacity={0.5} />)}
      {actual.map((v, j) => <circle key={j} cx={mx(j + 1)} cy={y(v)} r={5} fill={SKY} stroke={BG} strokeWidth={1.5} cursor={onDrag ? "ns-resize" : undefined} />)}
    </svg>
  );
}

/** Share of the total variance carried by each of the first components. */
export function ShareBars({ shares, kept, onPick }: { shares: number[]; kept: number; onPick?: (k: number) => void }): JSX.Element {
  const H = 250;
  const shown = shares.slice(0, 8);
  const y = (v: number) => T + (1 - v) * (H - T - B);
  const slot = (W - L - R) / shown.length;
  const totals = shown.map((_, i) => shown.slice(0, i + 1).reduce((a, b) => a + b, 0));
  return (
    <svg className={onPick ? "viz clickable" : "viz"} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("Part de variance des huit premières composantes", "Share of variance of the first eight components")}>
      {[0, 0.25, 0.5, 0.75, 1].map((v) => (
        <g key={v}>
          <line x1={L} y1={y(v)} x2={W - R} y2={y(v)} stroke={LINE} />
          <text x={L - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{percentOf(v)}</text>
        </g>
      ))}
      {shown.map((v, i) => (
        <g key={i} onClick={onPick && (() => onPick(i + 1))}>
          <rect x={L + i * slot} y={T} width={slot} height={H - T - B} fill="transparent" />
          <rect x={L + i * slot + slot * 0.2} y={y(v)} width={slot * 0.6} height={Math.max(1.5, H - B - y(v))} rx={3} fill={i < kept ? CORAL : MUTED} opacity={i < kept ? 1 : 0.45} />
          <text x={L + (i + 0.5) * slot} y={y(v) - 6} fill={TEXT} fontSize={12} textAnchor="middle">{v >= 0.0005 ? `${num(v * 100, 1)}${isNarrow() ? "" : tr(" %", "%")}` : ""}</text>
          <text x={L + (i + 0.5) * slot} y={H - 20} fill={MUTED} fontSize={12} textAnchor="middle">{i + 1}</text>
        </g>
      ))}
      <polyline points={join(totals.map((v, i) => [L + (i + 0.5) * slot, y(v)]))} fill="none" stroke={MINT} strokeWidth={2} strokeDasharray="5 5" />
      <text x={W - R} y={H - 4} fill={MUTED} fontSize={12} textAnchor="end">{tr("composante", "component")}</text>
    </svg>
  );
}

/** The weights of the first three components, maturity by maturity. */
export function LoadingsPlot({ vectors, kept }: { vectors: number[][]; kept: number }): JSX.Element {
  const H = 270;
  const reach = Math.max(0.3, ...vectors.slice(0, 3).flat().map(Math.abs)) * 1.05;
  const y = (v: number) => T + ((reach - v) / (2 * reach)) * (H - T - B);
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("Poids des trois premières composantes selon la maturité", "Weights of the first three components by maturity")}>
      {ticks(-reach, reach).map((v) => (
        <g key={v}>
          <line x1={L} y1={y(v)} x2={W - R} y2={y(v)} stroke={v === 0 ? MUTED : LINE} />
          <text x={L - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{num(v, 1)}</text>
        </g>
      ))}
      <MaturityAxis height={H} />
      {vectors.slice(0, 3).map((v, k) => (
        <polyline key={k} points={join(v.map((w, j) => [mx(j + 1), y(w)]))} fill="none" stroke={LOADING_COLORS[k]} strokeWidth={k < kept ? 3 : 1.5} opacity={k < kept ? 1 : 0.35} />
      ))}
    </svg>
  );
}

/** A score month after month. */
export function ScorePlot({ scores, month, onPick }: { scores: number[]; month: number; onPick?: (month: number) => void }): JSX.Element {
  const H = 220;
  const low = Math.min(...scores);
  const high = Math.max(...scores);
  const x = (i: number) => L + (i / (scores.length - 1)) * (W - L - R);
  const y = (v: number) => T + ((high - v) / (high - low || 1)) * (H - T - B);
  return (
    <svg className={onPick ? "viz clickable" : "viz"} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("Score de la première composante au fil des mois", "Score of the first component month after month")}
      onPointerDown={onPick && ((e) => { const [px] = svgPoint(e.currentTarget, e); onPick(Math.max(0, Math.min(scores.length - 1, Math.round(((px - L) / (W - L - R)) * (scores.length - 1))))); })}>
      {ticks(low, high).map((v) => (
        <g key={v}>
          <line x1={L} y1={y(v)} x2={W - R} y2={y(v)} stroke={LINE} />
          <text x={L - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{num(v, 0)}</text>
        </g>
      ))}
      {ticks(0, scores.length - 1, 6).map((v) => <text key={v} x={x(v)} y={H - 20} fill={MUTED} fontSize={12} textAnchor="middle">{v}</text>)}
      <text x={W - R} y={H - 4} fill={MUTED} fontSize={12} textAnchor="end">{tr("mois", "month")}</text>
      <polyline points={join(scores.map((v, i) => [x(i), y(v)]))} fill="none" stroke={CORAL} strokeWidth={1.5} />
      <line x1={x(month)} x2={x(month)} y1={T} y2={H - B} stroke={TEXT} strokeWidth={1.5} strokeDasharray="4 5" />
    </svg>
  );
}

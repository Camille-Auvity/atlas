import { useMemo, type JSX, type PointerEvent } from "react";
import { scoreBins, type PrPoint } from "../../lib/demos/precision";
import type { Scored } from "../../lib/demos/roc";
import { num } from "../../lib/format";
import { LOCALE, tr } from "../../lib/i18n";
import { svgPoint } from "../../lib/svg";
import { chartWidth } from "./frame";
import { niceCeiling, PLANE_B as B, PLANE_H as H, PLANE_L as L, PLANE_R as R, PLANE_T as T, TICKS, unitPlane } from "./unitPlane";
import { CORAL, join, LINE, MINT, MUTED, SKY, TEXT } from "./view";

const BINS = 40;
const comma = (v: number) => v.toLocaleString(LOCALE);

/** The clients by estimated probability, defaulters under good clients; those past the threshold are refused and drawn solid. */
export function ScoreChart({ sample, threshold, onSelect }: {
  sample: Scored[]; threshold: number; onSelect?: (threshold: number) => void;
}): JSX.Element {
  const bins = useMemo(() => scoreBins(sample, threshold, BINS), [sample, threshold]);
  const top = niceCeiling(Math.max(...bins.map((b) => b.tp + b.fn + b.fp + b.tn)));
  const W = chartWidth;
  const x = (p: number) => L + p * (W - L - R);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const [px] = svgPoint(event.currentTarget, event);
    onSelect?.(Math.round(Math.max(0.02, Math.min(0.98, (px - L) / (W - L - R))) * 100) / 100);
  };
  const wide = (W - L - R) / BINS;

  return (
    <svg className={onSelect ? "viz clickable" : "viz"} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("Clients selon leur probabilité de défaut estimée", "Clients by estimated probability of default")}
      onPointerDown={onSelect ? pick : undefined}>
      {[0, 0.5, 1].map((v) => (
        <g key={v}>
          <line x1={L} y1={y(v * top)} x2={W - R} y2={y(v * top)} stroke={LINE} />
          <text x={L - 8} y={y(v * top) + 4} fill={MUTED} fontSize={12} textAnchor="end">{num(v * top, 0)}</text>
        </g>
      ))}
      {[0, 0.2, 0.4, 0.6, 0.8, 1].map((p) => <text key={p} x={x(p)} y={H - 22} fill={MUTED} fontSize={12} textAnchor="middle">{comma(p)}</text>)}
      <text x={W - R} y={H - 5} fill={MUTED} fontSize={12} textAnchor="end">{tr("probabilité de défaut estimée", "estimated probability of default")}</text>
      <text x={L + 6} y={T + 12} fill={MUTED} fontSize={12}>{tr("clients", "clients")}</text>
      {bins.map((b, i) => {
        let floor = 0;
        const parts: [string, number, number][] = [[CORAL, b.fn, 0.35], [CORAL, b.tp, 1], [SKY, b.fp, 1], [SKY, b.tn, 0.35]];
        return parts.map(([color, count, opacity], k) => {
          if (count === 0) return null;
          floor += count;
          return <rect key={`${i}-${k}`} x={x(i / BINS) + 1} y={y(floor)} width={Math.max(1, wide - 2)} height={(count / top) * (H - T - B)} fill={color} opacity={opacity} />;
        });
      })}
      <line x1={x(threshold)} x2={x(threshold)} y1={T} y2={H - B} stroke={TEXT} strokeWidth={2} strokeDasharray="4 5" />
      <text x={x(threshold) + (threshold > 0.8 ? -8 : 8)} y={T + 34} fill={TEXT} fontSize={12} textAnchor={threshold > 0.8 ? "end" : "start"}>
        {threshold > 0.8 ? tr(`seuil ${num(threshold, 2)}`, `threshold ${num(threshold, 2)}`) : tr("refusés →", "refused →")}
      </text>
    </svg>
  );
}

/** The F1 values drawn as curves of equal F1, for reading a point at a glance. */
const LEVELS = [0.2, 0.4, 0.6, 0.8];
const isoF1 = (level: number): [number, number][] =>
  Array.from({ length: 41 }, (_, i) => {
    const recall = level / (2 - level) + ((1 - level / (2 - level)) * i) / 40;
    return [recall, (level * recall) / (2 * recall - level)];
  });

/** Precision against recall, for every threshold. */
export function PrChart({ curve, share, dot, best }: {
  curve: PrPoint[]; share: number; dot: PrPoint | { recall: number; precision: number } | null; best: { recall: number; precision: number };
}): JSX.Element {
  const { side, x, y } = unitPlane();
  const line = (points: [number, number][]) => join(points.map(([r, p]) => [x(r), y(p)]));

  return (
    <svg className="viz" viewBox={`0 0 ${chartWidth} ${H}`} role="img" aria-label={tr("Précision selon le rappel, pour tous les seuils", "Precision against recall, for every threshold")}>
      {TICKS.map((v) => (
        <g key={v}>
          <line x1={x(0)} y1={y(v)} x2={x(1)} y2={y(v)} stroke={LINE} />
          <line x1={x(v)} y1={y(0)} x2={x(v)} y2={y(1)} stroke={LINE} />
          <text x={x(0) - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{comma(v)}</text>
          <text x={x(v)} y={y(0) + 18} fill={MUTED} fontSize={12} textAnchor="middle">{comma(v)}</text>
        </g>
      ))}
      <text x={x(1)} y={y(0) + 36} fill={MUTED} fontSize={12} textAnchor="end">{tr("rappel : défauts détectés", "recall: defaults detected")}</text>
      <text x={x(0) + 8} y={T + 12} fill={MUTED} fontSize={12}>{tr("précision : refus justifiés", "precision: justified refusals")}</text>
      {LEVELS.map((level) => <polyline key={level} points={line(isoF1(level))} fill="none" stroke={MUTED} strokeWidth={1} opacity={0.35} />)}
      <line x1={x(0)} y1={y(share)} x2={x(1)} y2={y(share)} stroke={MUTED} strokeDasharray="6 6" />
      <polyline points={line(curve.map((p) => [p.recall, p.precision]))} fill="none" stroke={CORAL} strokeWidth={3} strokeLinejoin="round" />
      {LEVELS.map((level) => (
        <text key={level} x={x(1) - 4} y={y(level / (2 - level)) - 5} fill={MUTED} fontSize={11} textAnchor="end"
          stroke="var(--bg)" strokeWidth={5} paintOrder="stroke">F1 {comma(level)}</text>
      ))}
      <path d={`M${x(best.recall)} ${y(best.precision) - 9}l9 9l-9 9l-9 -9z`} fill={MINT} stroke="var(--bg)" strokeWidth={2} />
      {dot && <circle cx={x(dot.recall)} cy={y(dot.precision)} r={7} fill={TEXT} stroke="var(--bg)" strokeWidth={2} />}
      <rect x={x(0)} y={y(1)} width={side} height={side} fill="none" stroke={LINE} />
    </svg>
  );
}

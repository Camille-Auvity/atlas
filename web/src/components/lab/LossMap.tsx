import { useRef, type JSX, type PointerEvent } from "react";
import { fitLine, lineLoss, lossEllipse, type Line } from "../../lib/demos/linear";
import type { Point } from "../../lib/demos/penalized";
import { fixed } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { svgPoint } from "../../lib/svg";
import { chartWidth as W } from "./frame";
import { BG, CORAL, join, LINE, MINT, MUTED, TEXT } from "./view";

const H = 430;
const L = 46;
const R = 16;
const T = 16;
const B = 40;
const SLOPE = 3;
const INTERCEPT = 2;
const LEVELS = [0.02, 0.1, 0.3, 0.7, 1.3, 2.2, 3.5, 5.2, 7.5];

const x = (b: number) => L + ((b + SLOPE) / (2 * SLOPE)) * (W - L - R);
const y = (a: number) => T + ((INTERCEPT - a) / (2 * INTERCEPT)) * (H - T - B);
const clamp = (v: number, reach: number) => Math.max(-reach, Math.min(reach, v));

/** The loss over every line (β across, α up), with the descent from the starting line. */
export function LossMap({ points, path, step, onStart }: {
  points: Point[]; path: Line[]; step: number; onStart: (line: Line) => void;
}): JSX.Element {
  const dragging = useRef(false);
  const best = fitLine(points);
  const floor = lineLoss(points, best);
  const current = path[step - 1];
  const place = (event: PointerEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(event.currentTarget, event);
    onStart({
      a: clamp(INTERCEPT - ((py - T) / (H - T - B)) * 2 * INTERCEPT, INTERCEPT),
      b: clamp(((px - L) / (W - L - R)) * 2 * SLOPE - SLOPE, SLOPE),
    });
  };

  return (
    <svg className="viz draggable" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("Perte selon la pente et l'ordonnée à l'origine", "Loss by slope and intercept")}
      onPointerDown={(e) => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); place(e); }}
      onPointerMove={(e) => { if (dragging.current) place(e); }}
      onPointerUp={() => { dragging.current = false; }} onPointerCancel={() => { dragging.current = false; }}>
      <defs><clipPath id="loss-area"><rect x={L} y={T} width={W - L - R} height={H - T - B} /></clipPath></defs>
      {[-2, -1, 0, 1, 2].map((a) => (
        <g key={a}>
          <line x1={L} y1={y(a)} x2={W - R} y2={y(a)} stroke={LINE} />
          <text x={L - 8} y={y(a) + 4} fill={MUTED} fontSize={12} textAnchor="end">{a}</text>
        </g>
      ))}
      {[-3, -2, -1, 0, 1, 2, 3].map((b) => <text key={b} x={x(b)} y={H - 20} fill={MUTED} fontSize={12} textAnchor="middle">{b}</text>)}
      <text x={W - R} y={H - 4} fill={MUTED} fontSize={12} textAnchor="end">{tr("pente β", "slope β")}</text>
      <text x={L + 6} y={T + 12} fill={MUTED} fontSize={12}>{tr("ordonnée α", "intercept α")}</text>
      <g clipPath="url(#loss-area)">
        {LEVELS.map((level, i) => (
          <polyline key={level} points={join(lossEllipse(points, level, 96).map((l) => [x(l.b), y(l.a)]))}
            fill="none" stroke={MINT} strokeWidth={1.5} opacity={0.75 - i * 0.07} />
        ))}
        <polyline points={join(path.slice(0, step).map((l) => [x(l.b), y(l.a)]))} fill="none" stroke={CORAL} strokeWidth={2.5} />
        {path.slice(0, step).map((l, i) => <circle key={i} cx={x(l.b)} cy={y(l.a)} r={3} fill={CORAL} />)}
        <path d={`M${x(best.b) - 7} ${y(best.a) - 7}l14 14m0 -14l-14 14`} stroke={TEXT} strokeWidth={3} />
        <circle cx={x(current.b)} cy={y(current.a)} r={8} fill={CORAL} stroke={BG} strokeWidth={2} />
      </g>
      <text x={W - R - 6} y={T + 14} fill={TEXT} fontSize={12} textAnchor="end">{tr("croix : minimum, perte", "cross: minimum, loss")} {fixed(floor, 3)}</text>
    </svg>
  );
}

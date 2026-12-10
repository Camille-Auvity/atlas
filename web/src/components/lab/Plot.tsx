import { useId, type JSX, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import type { Point } from "../../lib/demos/penalized";
import { cx, cy, INNER_H, innerW, LINE, MUTED, VIEW } from "./view";
import { tr } from "../../lib/i18n";

export type SvgHandlers = {
  onPointerDown?: (e: PointerEvent<SVGSVGElement>) => void;
  onPointerMove?: (e: PointerEvent<SVGSVGElement>) => void;
  onPointerUp?: (e: PointerEvent<SVGSVGElement>) => void;
  onDoubleClick?: (e: MouseEvent<SVGSVGElement>) => void;
};

export const Diamond = ({ p, color, stroke, r = 9 }: { p: Point; color: string; stroke: string; r?: number }): JSX.Element => (
  <path d={`M${cx(p.x)} ${cy(p.y) - r}l${r} ${r}l${-r} ${r}l${-r} ${-r}z`} fill={color} stroke={stroke} strokeWidth={2} />
);

/** The shared (x, y) plane of the lab fiches: grid, axis labels and clipping. */
export function Plot({ label, handlers, xName, yTicks = [-2, -1, 0, 1, 2].map((y): [number, string] => [y, String(y)]), children }: {
  label: string; handlers?: SvgHandlers; xName?: string; yTicks?: [number, string][]; children: ReactNode;
}): JSX.Element {
  const clip = useId();
  return (
    <svg className={handlers ? "viz draggable" : "viz"} viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role="img" aria-label={label}
      {...handlers} onPointerCancel={handlers?.onPointerUp}>
      <defs>
        <clipPath id={clip}><rect x={VIEW.l} y={VIEW.t} width={innerW()} height={INNER_H} /></clipPath>
      </defs>
      {yTicks.map(([y, name]) => (
        <g key={y}>
          <line x1={VIEW.l} y1={cy(y)} x2={VIEW.w - VIEW.r} y2={cy(y)} stroke={LINE} />
          <text x={VIEW.l - 8} y={cy(y) + 4} fill={MUTED} fontSize={12} textAnchor="end">{name}</text>
        </g>
      ))}
      {[-1, -0.5, 0, 0.5, 1].map((x) => (
        <text key={x} x={cx(x)} y={VIEW.h - 12} fill={MUTED} fontSize={12} textAnchor="middle">{tr(String(x).replace(".", ","), String(x))}</text>
      ))}
      {xName && <text x={VIEW.w - VIEW.r - 6} y={VIEW.t + INNER_H - 8} fill={MUTED} fontSize={12} textAnchor="end">{tr("axe x : le", "x axis:")} {xName}</text>}
      <g clipPath={`url(#${clip})`}>{children}</g>
    </svg>
  );
}

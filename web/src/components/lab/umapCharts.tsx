import { useId, type JSX, type PointerEvent } from "react";
import { svgPoint } from "../../lib/svg";
import { chartWidth as W } from "./frame";
import { PLANE_B, PLANE_T, TICKS, unitPlane } from "./unitPlane";
import { BG, GROUP_COLORS, LINE, MUTED, TEXT } from "./view";
import { dmath } from "../../lib/dmath";

const decimal = (v: number) => String(v).replace(".", ",");

/**
 * Observations on the unit square and the links between them, each as visible as it is strong.
 * A colour per piece of the graph; the links of the point looked at are drawn over the others, in the ink colour of the theme.
 */
export function GraphPlane({ points, links, piece, at, onSelect, label }: {
  points: number[][]; links: [number, number, number][]; piece: number[]; at: number; onSelect: (i: number) => void; label: string;
}): JSX.Element {
  const clip = useId();
  const { side, x, y } = unitPlane();
  const colour = (i: number) => GROUP_COLORS[piece[i] % GROUP_COLORS.length];
  const own = ([i, j]: [number, number, number]) => i === at || j === at;
  const reached = new Set(links.filter(own).flatMap(([i, j]) => [i, j]));
  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(event.currentTarget, event);
    const away = points.map((p) => dmath.hypot(x(p[0]) - px, y(p[1]) - py));
    const nearest = away.indexOf(Math.min(...away));
    if (away[nearest] < 24) onSelect(nearest);
  };
  return (
    <svg className="viz clickable" viewBox={`0 0 ${W} ${PLANE_T + side + PLANE_B}`} role="img" aria-label={label} onPointerDown={pick}>
      {TICKS.map((v) => (
        <g key={v}>
          <text x={x(0) - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{decimal(v)}</text>
          <text x={x(v)} y={y(0) + 18} fill={MUTED} fontSize={12} textAnchor="middle">{decimal(v)}</text>
        </g>
      ))}
      <clipPath id={clip}><rect x={x(0)} y={y(1)} width={side} height={side} /></clipPath>
      <rect x={x(0)} y={y(1)} width={side} height={side} fill="none" stroke={LINE} />
      <g clipPath={`url(#${clip})`}>
        {[...links].sort((a, b) => Number(own(a)) - Number(own(b))).map((link) => {
          const [i, j, w] = link;
          return <line key={`${i}-${j}`} x1={x(points[i][0])} y1={y(points[i][1])} x2={x(points[j][0])} y2={y(points[j][1])}
            stroke={own(link) ? TEXT : colour(i)} strokeWidth={own(link) ? 1 + 2.5 * w : 1.2} strokeOpacity={own(link) ? 0.35 + 0.65 * w : 0.12 + 0.6 * w} />;
        })}
      </g>
      {points.map((p, i) => (
        <circle key={i} cx={x(p[0])} cy={y(p[1])} r={i === at ? 6.5 : reached.has(i) ? 5 : 3.8}
          fill={i === at ? TEXT : colour(i)} stroke={BG} strokeWidth={i === at ? 2 : 1} />
      ))}
      <text x={x(1)} y={y(0) + 36} fill={MUTED} fontSize={12} textAnchor="end">x₁</text>
      <text x={x(0) - 8} y={y(0.625) + 4} fill={MUTED} fontSize={12} textAnchor="end">x₂</text>
    </svg>
  );
}

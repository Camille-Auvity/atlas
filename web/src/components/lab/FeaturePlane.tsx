import { useId, type JSX, type ReactNode } from "react";
import type { Row } from "../../lib/demos/cart";
import { FB, fh, FL, FR, FT, FW, fx, fy } from "./featureView";
import { isNarrow } from "./frame";
import type { SvgHandlers } from "./Plot";
import { AMBER, BG, LINE, MUTED, SKY, TEXT } from "./view";
import { tr } from "../../lib/i18n";

const TICKS = [0, 0.25, 0.5, 0.75, 1];

/** The unit square of the two variables: a shaded background, then the observations. */
export function FeaturePlane({ label, rows, background, children, margin, handlers, drawn, selected, bare = false, axes = ["x₁", "x₂"] }: {
  label: string; rows: Row[]; background: ReactNode; children?: ReactNode; handlers?: SvgHandlers;
  /** Drawn around the square, where `children` would be clipped away. */
  margin?: ReactNode;
  /** Times each row entered a bootstrap sample; rows at zero are drawn hollow. */
  drawn?: number[]; selected?: number | null;
  /** For small side-by-side maps: no axis labels, larger marks. */
  bare?: boolean;
  /** The names of the two axes. */
  axes?: [string, string];
}): JSX.Element {
  const clip = useId();
  const FH = fh();
  // A phone frame magnifies the marks by itself; the small side-by-side maps of a wide screen need help.
  const scale = isNarrow() ? 0.75 : bare ? 1.4 : 1;
  return (
    <svg className={handlers ? "viz draggable" : "viz"} viewBox={bare ? `${FL} ${FT} ${FW - FL - FR} ${FH - FT - FB}` : `0 0 ${FW} ${FH}`} role="img" aria-label={label}
      {...handlers} onPointerCancel={handlers?.onPointerUp}>
      <defs><clipPath id={clip}><rect x={FL} y={FT} width={FW - FL - FR} height={FH - FT - FB} /></clipPath></defs>
      {!bare && TICKS.map((v) => (
        <g key={v}>
          <text x={FL - 8} y={fy(v) + 4} fill={MUTED} fontSize={13} textAnchor="end">{tr(String(v).replace(".", ","), String(v))}</text>
          <text x={fx(v)} y={FH - 20} fill={MUTED} fontSize={13} textAnchor="middle">{tr(String(v).replace(".", ","), String(v))}</text>
        </g>
      ))}
      {!bare && <text x={FW - FR} y={FH - 4} fill={MUTED} fontSize={13} textAnchor="end">{axes[0]}</text>}
      {!bare && <text x={6} y={FT + 30} fill={MUTED} fontSize={13}>{axes[1]}</text>}
      <rect x={FL} y={FT} width={FW - FL - FR} height={FH - FT - FB} fill="none" stroke={LINE} />
      <g clipPath={`url(#${clip})`}>
        {background}
        {rows.map((r, i) => {
          const x = fx(r.x[0]);
          const y = fy(r.x[1]);
          const times = drawn?.[i];
          const size = scale * (times === undefined ? 6 : times === 0 ? 5 : 3 + 2 * Math.min(times, 4));
          const color = r.y === 1 ? AMBER : SKY;
          const paint = times === 0 ? { fill: "none", stroke: color, strokeWidth: 1.5, opacity: 0.75 } : { fill: color, stroke: BG, strokeWidth: 1.5 };
          return (
            <g key={i} cursor={handlers ? "pointer" : undefined}>
              {r.y === 1
                ? <path d={`M${x} ${y - size - 1}l${size + 1} ${size + 1}l${-size - 1} ${size + 1}l${-size - 1} ${-size - 1}z`} {...paint} />
                : <circle cx={x} cy={y} r={size} {...paint} />}
              {selected === i && <circle cx={x} cy={y} r={size + 7} fill="none" stroke={TEXT} strokeWidth={2.5} />}
            </g>
          );
        })}
        {children}
      </g>
      {margin}
    </svg>
  );
}

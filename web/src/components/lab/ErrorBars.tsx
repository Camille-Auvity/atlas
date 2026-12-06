import type { JSX } from "react";
import { num } from "../../lib/format";
import { chartWidth as W, isNarrow } from "./frame";
import { AMBER, CORAL, LINE, MUTED, SKY, TEXT } from "./view";
import { tr } from "../../lib/i18n";

const H = 150;
const TOP = 20;
const BASE = 128;
const LEFT = 8;

/**
 * One bar per error, revealed step by step. Bars far above the rest are cut at
 * the top and marked in coral, so one explosion does not flatten the others.
 */
export function ErrorBars({ values, slots, current, mean, label, onSelect }: {
  values: (number | null)[]; slots: number; current: number; mean: number; label: string; onSelect?: (index: number) => void;
}): JSX.Element {
  const finite = values.filter((v): v is number => v !== null).sort((a, b) => a - b);
  const typical = finite.length ? finite[Math.floor((finite.length - 1) * 0.8)] : 1;
  const top = Math.max(Math.min(finite[finite.length - 1] ?? 1, typical * 2.5), 1e-9);
  const width = (W - 2 * LEFT) / slots;
  const height = (v: number) => (Math.min(v, top) / top) * (BASE - TOP);

  return (
    <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <line x1={LEFT} y1={BASE} x2={W - LEFT} y2={BASE} stroke={LINE} />
      {values.map((v, i) => (
        <g key={i} onClick={onSelect && (() => onSelect(i))} cursor={onSelect ? "pointer" : undefined}>
          <rect x={LEFT + i * width} y={TOP} width={width} height={BASE - TOP + 18} fill="transparent" />
          {v !== null && (
            <rect x={LEFT + i * width + width * 0.12} y={BASE - height(v)} width={width * 0.76} height={Math.max(1.5, height(v))} rx={2}
              fill={v > top ? CORAL : i === current ? AMBER : SKY} opacity={i === current ? 1 : 0.65} />
          )}
          {i === current && <rect x={LEFT + i * width + width * 0.12} y={BASE + 5} width={width * 0.76} height={4} rx={2} fill={AMBER} />}
        </g>
      ))}
      {Number.isFinite(mean) && mean <= top && (
        <line x1={LEFT} y1={BASE - height(mean)} x2={W - LEFT} y2={BASE - height(mean)} stroke={TEXT} strokeDasharray="5 5" pointerEvents="none" />
      )}
      <text x={W - LEFT} y={13} fill={MUTED} fontSize={12} textAnchor="end">
        {tr("moyenne", "mean")} {num(mean)} {tr("(pointillés)", "(dashed)")} · {isNarrow() ? "max" : tr("haut de l'échelle", "top of the scale")} {num(top)}
      </text>
    </svg>
  );
}

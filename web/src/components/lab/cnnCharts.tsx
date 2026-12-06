import { type JSX } from "react";
import { percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { chartWidth } from "./frame";
import { AMBER, LINE, MINT, MUTED, SKY, TEXT } from "./view";

const percent = (v: number) => percentOf(v);

/** The probability of each class, the largest one in full colour. */
export function ClassBars({ names, probabilities, label }: { names: string[]; probabilities: number[]; label: string }): JSX.Element {
  const width = chartWidth;
  const [named, row] = [108, 30];
  const room = width - named - 56;
  const best = Math.max(...probabilities);
  return (
    <svg className="viz" viewBox={`0 0 ${width} ${row * names.length + 8}`} role="img" aria-label={label}>
      {names.map((name, i) => {
        const y = 4 + i * row;
        return (
          <g key={name}>
            <text x={named - 8} y={y + row / 2 + 4} fontSize={12} textAnchor="end" fill={TEXT}>{name}</text>
            <rect x={named} y={y + 6} width={room} height={row - 12} rx={4} fill={LINE} fillOpacity={0.4} />
            <rect x={named} y={y + 6} width={Math.max(1, room * probabilities[i])} height={row - 12} rx={4} fill={probabilities[i] === best ? MINT : SKY} />
            <text x={named + room + 8} y={y + row / 2 + 4} fontSize={12} fill={MUTED}>{percent(probabilities[i])}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** The share of right answers on new images, pass after pass, up to the one looked at. */
export function AccuracyPlot({ accuracy, epoch, label }: { accuracy: number[]; epoch: number; label: string }): JSX.Element {
  const width = chartWidth;
  const [height, left, right, top, bottom] = [210, 46, 16, 14, 34];
  const last = accuracy.length - 1;
  const x = (i: number) => left + (i / last) * (width - left - right);
  const y = (v: number) => top + (1 - v) * (height - top - bottom);
  return (
    <svg className="viz" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      {[0, 0.5, 1].map((v) => (
        <g key={v}>
          <line x1={left} x2={width - right} y1={y(v)} y2={y(v)} stroke={LINE} />
          <text x={left - 6} y={y(v) + 4} fontSize={12} textAnchor="end" fill={MUTED}>{percent(v)}</text>
        </g>
      ))}
      <line x1={left} x2={width - right} y1={y(1 / 3)} y2={y(1 / 3)} stroke={MUTED} strokeDasharray="4 4" />
      <text x={width - right} y={y(1 / 3) - 5} fontSize={12} textAnchor="end" fill={MUTED}>{tr("au hasard : une fois sur trois", "chance: one time in three")}</text>
      {[0, last / 2, last].map((i) => <text key={i} x={x(i)} y={height - 18} fontSize={12} textAnchor="middle" fill={MUTED}>{i}</text>)}
      <text x={(left + width - right) / 2} y={height - 3} fontSize={12} textAnchor="middle" fill={MUTED}>{tr("passages sur les exemples", "passes over the examples")}</text>
      <polyline points={accuracy.slice(0, epoch + 1).map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke={SKY} strokeWidth={2.6} />
      <circle cx={x(epoch)} cy={y(accuracy[epoch])} r={5} fill={AMBER} />
    </svg>
  );
}

/** An image of `side` cases and the square that one case of the last map depends on. */
export function FieldPlot({ side, view, label }: { side: number; view: number; label: string }): JSX.Element {
  const width = 360;
  const cell = (width - 16) / side;
  const seen = Math.min(view, side);
  const from = Math.floor((side - seen) / 2);
  const lines = Array.from({ length: side + 1 }, (_, i) => `M${8 + i * cell} 8v${side * cell}M8 ${8 + i * cell}h${side * cell}`).join("");
  return (
    <svg className="viz" viewBox={`0 0 ${width} ${width}`} role="img" aria-label={label}>
      <rect data-seen={seen} x={8 + from * cell} y={8 + from * cell} width={seen * cell} height={seen * cell} fill={AMBER} fillOpacity={0.35} stroke={AMBER} strokeWidth={2.4} />
      <path d={lines} stroke={LINE} strokeWidth={0.6} fill="none" />
    </svg>
  );
}

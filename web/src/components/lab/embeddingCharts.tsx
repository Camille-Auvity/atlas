import { type JSX } from "react";
import { spread } from "../../lib/labels";
import { chartWidth, isNarrow } from "./frame";
import { BG, CORAL, FAMILY_COLORS, LINE, MINT, MUTED, SKY, TEXT } from "./view";

const two = (v: number) => v.toFixed(2).replace(".", ",").replace("-", "−");

/** One bar per word, in the order given, with its value written after it. */
export function WordBars({ bars, most, colour = SKY, best, label }: {
  bars: { word: string; value: number }[];
  /** The value of a full bar; the largest shown otherwise. */
  most?: number;
  colour?: string;
  /** The word drawn apart from the others. */
  best?: string;
  label: string;
}): JSX.Element {
  const width = chartWidth;
  const [named, row, written] = [92, 26, 58];
  const room = width - named - written;
  const full = most ?? Math.max(1e-9, ...bars.map((b) => b.value));
  return (
    <svg className="viz" viewBox={`0 0 ${width} ${row * bars.length + 8}`} role="img" aria-label={label}>
      {bars.map((bar, i) => {
        const y = 4 + i * row;
        return (
          <g key={bar.word} data-bar>
            <text x={named - 8} y={y + row / 2 + 4} fontSize={12} textAnchor="end" fill={TEXT}>{bar.word}</text>
            <rect x={named} y={y + 5} width={room} height={row - 10} rx={4} fill={LINE} fillOpacity={0.4} />
            <rect x={named} y={y + 5} width={Math.max(1, (room * Math.max(0, bar.value)) / full)} height={row - 10} rx={4} fill={bar.word === best ? MINT : colour} />
            <text x={named + room + 8} y={y + row / 2 + 4} fontSize={12} fill={MUTED}>{Number.isInteger(bar.value) ? bar.value : two(bar.value)}</text>
          </g>
        );
      })}
    </svg>
  );
}

type Point = { word: string; family: keyof typeof FAMILY_COLORS; x: number; y: number };

/** The words as points of a plane that does not move from one pass to the next. */
export function WordPlane({ points, label }: { points: Point[]; label: string }): JSX.Element {
  const width = chartWidth;
  const height = isNarrow() ? 360 : 420;
  const pad = 36;
  // The coordinates of unit vectors never leave this square.
  const reach = 0.9;
  const x = (v: number) => pad + ((v + reach) / (2 * reach)) * (width - 2 * pad - 24);
  const y = (v: number) => pad / 2 + ((reach - v) / (2 * reach)) * (height - pad);
  // Words of one family end almost on one another: their names are set one under the other.
  // A character of the chart's font is about 7.2 units wide at size 12.
  const lines = spread(points.map((p) => ({ x: x(p.x) + 8, y: y(p.y) + 4, width: p.word.length * 7.2 })), 13);
  return (
    <svg className="viz" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      <line x1={x(0)} x2={x(0)} y1={y(reach)} y2={y(-reach)} stroke={LINE} />
      <line x1={x(-reach)} x2={x(reach)} y1={y(0)} y2={y(0)} stroke={LINE} />
      {points.map((p) => <circle key={p.word} data-word cx={x(p.x)} cy={y(p.y)} r={5} fill={FAMILY_COLORS[p.family]} />)}
      {/* The names come over all the points, each edged with the ground so that no point cuts through one. */}
      {points.map((p, i) => <text key={p.word} x={x(p.x) + 8} y={lines[i]} fontSize={12} fill={TEXT} stroke={BG} strokeWidth={3} paintOrder="stroke">{p.word}</text>)}
    </svg>
  );
}

/** Vectors written one under the other, a cell per coordinate: blue above nothing, coral below. */
export function VectorRows({ rows, label }: { rows: { name: string; values: number[] }[]; label: string }): JSX.Element {
  const width = chartWidth;
  const [named, row] = [92, 30];
  const size = rows[0].values.length;
  const cell = Math.min(84, (width - named - 8) / size);
  const most = Math.max(1e-9, ...rows.flatMap((r) => r.values.map(Math.abs)));
  return (
    <svg className="viz" viewBox={`0 0 ${width} ${row * rows.length + 8}`} role="img" aria-label={label}>
      {rows.map((line, i) => {
        const y = 4 + i * row;
        return (
          <g key={line.name}>
            <text x={named - 8} y={y + row / 2 + 4} fontSize={12} textAnchor="end" fill={TEXT}>{line.name}</text>
            {line.values.map((v, k) => (
              <g key={k}>
                <rect x={named + k * cell} y={y + 2} width={cell - 3} height={row - 4} rx={3} fill={v > 0 ? SKY : CORAL} fillOpacity={0.1 + (0.55 * Math.abs(v)) / most} />
                {cell >= 34 && <text x={named + k * cell + (cell - 3) / 2} y={y + row / 2 + 4} fontSize={11} textAnchor="middle" fill={TEXT}>{two(v)}</text>}
              </g>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

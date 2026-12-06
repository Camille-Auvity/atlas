import { type JSX } from "react";
import { fixed } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { spread } from "../../lib/labels";
import { chartWidth, isNarrow } from "./frame";
import { BG, CORAL, LINE, MUTED, SKY, TEXT } from "./view";

const two = (v: number) => fixed(v, 2);

/** The two senses of a word as the two directions of a plane: where each value pulls, and where their mix lands. */
export function SensePlane({ values, alone, mix, label }: {
  values: { word: string; at: [number, number] }[];
  /** Where the word stands before looking at the others. */
  alone: [number, number];
  mix: [number, number];
  label: string;
}): JSX.Element {
  const width = chartWidth;
  const height = isNarrow() ? 320 : 380;
  const [left, bottom, top, right] = [34, 52, 16, 20];
  const reach = 3.4;
  const x = (v: number) => left + (v / reach) * (width - left - right);
  const y = (v: number) => height - bottom - (v / reach) * (height - bottom - top);
  // Words with the same value stand on the same point: they are named together.
  const points = [...new Set(values.map((v) => v.at.join(" ")))].map((key) => {
    const same = values.filter((v) => v.at.join(" ") === key);
    return { word: same.map((v) => v.word).join(", "), at: same[0].at };
  });
  // The words that lie on the horizontal axis are named under it, so that nothing is written across the
  // line the mix travels along; every other name stands above its point.
  const under = points.filter((p) => p.at[1] === 0);
  const named = [
    ...points.filter((p) => p.at[1] !== 0),
    { word: tr("avocat seul", "avocat alone"), at: alone },
    { word: tr("après attention", "after attention"), at: mix },
  ];
  // A name that would run past the right edge is written to the left of its point.
  const placed = named.map((n) => {
    const wide = n.word.length * 7.2;
    return { x: x(n.at[0]) + 10 + wide > width ? x(n.at[0]) - 10 - wide : x(n.at[0]) + 10, y: y(n.at[1]) - 12, width: wide };
  });
  // Names that meet are stacked upwards.
  const lines = spread(placed.map((n) => ({ ...n, y: -n.y })), 14).map((line) => -line);
  return (
    <svg className="viz" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      <line x1={x(0)} x2={x(reach)} y1={y(0)} y2={y(0)} stroke={LINE} />
      <line x1={x(0)} x2={x(0)} y1={y(0)} y2={y(reach)} stroke={LINE} />
      <line x1={x(0)} x2={x(reach)} y1={y(0)} y2={y(reach)} stroke={LINE} strokeDasharray="4 4" />
      <text x={x(reach)} y={height - 8} fontSize={12} textAnchor="end" fill={MUTED}>justice →</text>
      <text x={x(0) + 6} y={top + 4} fontSize={12} fill={MUTED}>{tr("↑ cuisine", "↑ cooking")}</text>
      {points.map((v) => <circle key={v.word} cx={x(v.at[0])} cy={y(v.at[1])} r={5} fill={SKY} />)}
      <line x1={x(alone[0])} y1={y(alone[1])} x2={x(mix[0])} y2={y(mix[1])} stroke={CORAL} strokeWidth={1.5} />
      <circle cx={x(alone[0])} cy={y(alone[1])} r={6} fill={BG} stroke={CORAL} strokeWidth={2} />
      <circle data-mix cx={x(mix[0])} cy={y(mix[1])} r={8} fill={CORAL} />
      {under.map((n) => <text key={n.word} x={Math.min(x(n.at[0]) + n.word.length * 3.6, width - 4)} y={y(0) + 20} fontSize={12} textAnchor="end" fill={TEXT}>{n.word}</text>)}
      {named.map((n, i) => <text key={n.word} x={placed[i].x} y={lines[i]} fontSize={12} fill={TEXT} stroke={BG} strokeWidth={3} paintOrder="stroke">{n.word}</text>)}
    </svg>
  );
}

/** One line per word read, one column per word looked at; what lies ahead is left empty. */
export function AttentionMap({ words, matrix, label }: { words: string[]; matrix: number[][]; label: string }): JSX.Element {
  const width = chartWidth;
  const narrow = isNarrow();
  const named = narrow ? 76 : 92;
  const head = 82;
  // The slanted name of the last column runs past its cell: room is left for it on the right.
  const cell = Math.min(64, (width - named - 28) / 6);
  return (
    <svg className="viz" viewBox={`0 0 ${width} ${head + 6 * cell + 6}`} role="img" aria-label={label}>
      {words.map((word, i) => (
        <g key={i}>
          <text x={named - 8} y={head + i * cell + cell / 2 + 4} fontSize={12} textAnchor="end" fill={TEXT}>{word}</text>
          <text transform={`translate(${named + i * cell + cell / 2 + 4} ${head - 8}) rotate(-60)`} fontSize={12} fill={TEXT}>{word}</text>
        </g>
      ))}
      {matrix.map((row, i) => words.map((_, j) => {
        const [x, y] = [named + j * cell, head + i * cell];
        return j > i
          ? <text key={`${i}-${j}`} x={x + cell / 2} y={y + cell / 2 + 4} fontSize={12} textAnchor="middle" fill={MUTED}>·</text>
          : (
            <g key={`${i}-${j}`} data-cell>
              <rect x={x + 2} y={y + 2} width={cell - 4} height={cell - 4} rx={4} fill={SKY} fillOpacity={0.08 + 0.62 * row[j]} />
              {cell >= 40 && <text x={x + cell / 2} y={y + cell / 2 + 4} fontSize={11} textAnchor="middle" fill={TEXT}>{two(row[j])}</text>}
            </g>
          );
      }))}
    </svg>
  );
}

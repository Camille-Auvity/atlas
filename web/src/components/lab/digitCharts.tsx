import { type JSX } from "react";
import { chance } from "../../lib/readings";
import { chartWidth, isNarrow } from "./frame";
import { AMBER, CORAL, LINE, MINT, MUTED, SKY, TEXT } from "./view";
import { LOCALE, tr } from "../../lib/i18n";
import { fixed, percentOf } from "../../lib/format";

/** A probability as the bars write it: a certainty it does not have is never claimed. */
const said = (p: number): string => (p > 0.995 ? `${isNarrow() ? ">99" : "> 99"}${tr(" %", "%")}` : chance(p));

/** The probability of each of the ten digits, the most probable in full colour. */
export function DigitBars({ probabilities, label }: { probabilities: number[] | null; label: string }): JSX.Element {
  const width = chartWidth;
  const [height, top, bottom] = [170, 22, 22];
  const column = width / 10;
  const room = height - top - bottom;
  const best = probabilities ? Math.max(...probabilities) : 0;
  return (
    <svg className="viz" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      <line x1={0} x2={width} y1={height - bottom} y2={height - bottom} stroke={LINE} />
      {Array.from({ length: 10 }, (_, digit) => {
        const p = probabilities?.[digit] ?? 0;
        const middle = (digit + 0.5) * column;
        const first = probabilities !== null && p === best;
        return (
          <g key={digit}>
            <rect x={middle - column * 0.34} y={height - bottom - Math.max(1, room * p)} width={column * 0.68} height={Math.max(1, room * p)} rx={3} fill={first ? MINT : SKY} />
            {/* Only the figures that matter are written: ten of them would run into each other on a phone. */}
            {p >= 0.05 && <text x={middle} y={height - bottom - room * p - 6} fontSize={12} textAnchor="middle" fill={MUTED}>{said(p)}</text>}
            <text x={middle} y={height - 5} fontSize={13} textAnchor="middle" fill={first ? MINT : TEXT} fontWeight={first ? 700 : 400}>{digit}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** The share of right answers on images never shown, at each mark of the learning, up to the one looked at. */
export function LearningPlot({ marks, at, label }: { marks: { seen: number; accuracy: number }[]; at: number; label: string }): JSX.Element {
  const width = chartWidth;
  const [height, left, right, top, bottom] = [220, 46, 24, 14, 34];
  // The marks are spread evenly: most of what is learnt is learnt early.
  const x = (i: number) => left + (marks.length > 1 ? i / (marks.length - 1) : 0) * (width - left - right);
  const y = (v: number) => top + (1 - v) * (height - top - bottom);
  const line = (upTo: number) => marks.slice(0, upTo + 1).map((m, i) => `${x(i)},${y(m.accuracy)}`).join(" ");
  const every = isNarrow() ? 3 : 1;
  const last = marks.length - 1;
  return (
    <svg className="viz" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      {[0, 0.5, 1].map((v) => (
        <g key={v}>
          <line x1={left} x2={width - right} y1={y(v)} y2={y(v)} stroke={LINE} />
          <text x={left - 6} y={y(v) + 4} fontSize={12} textAnchor="end" fill={MUTED}>{percentOf(Math.round(v * 100) / 100)}</text>
        </g>
      ))}
      <line x1={left} x2={width - right} y1={y(0.1)} y2={y(0.1)} stroke={MUTED} strokeDasharray="4 4" />
      <text x={width - right} y={y(0.1) - 6} fontSize={12} textAnchor="end" fill={MUTED}>{tr("au hasard : une fois sur dix", "by chance: one in ten")}</text>
      {marks.map((m, i) => (last - i) % every === 0 && <text key={m.seen} x={x(i)} y={height - 18} fontSize={11} textAnchor="middle" fill={MUTED}>{m.seen.toLocaleString(LOCALE)}</text>)}
      <text x={(left + width - right) / 2} y={height - 3} fontSize={12} textAnchor="middle" fill={MUTED}>{tr("images montrées au réseau", "images shown to the network")}</text>
      <polyline points={line(last)} fill="none" stroke={SKY} strokeWidth={1.2} strokeOpacity={0.35} />
      <polyline points={line(at)} fill="none" stroke={SKY} strokeWidth={2.6} />
      <circle cx={x(at)} cy={y(marks[at].accuracy)} r={5} fill={AMBER} />
    </svg>
  );
}

/** What each map of the last layer brings to the first choice, to the right, or takes from it, to the left. */
export function Votes({ votes, label }: { votes: number[]; label: string }): JSX.Element {
  const width = chartWidth;
  // Wide enough for « carte 12 » (“map 12”).
  const [named, row] = [78, 20];
  const middle = named + (width - named) / 2;
  const reach = (width - named) / 2 - 46;
  const most = Math.max(1e-9, ...votes.map(Math.abs));
  return (
    <svg className="viz" viewBox={`0 0 ${width} ${row * votes.length + 8}`} role="img" aria-label={label}>
      {votes.map((vote, i) => {
        const y = 4 + i * row;
        const long = (Math.abs(vote) / most) * reach;
        const up = vote >= 0;
        const size = fixed(Math.abs(vote), 1);
        const written = Number(size.replace(",", ".")) === 0 ? size : `${up ? "+" : "−"}${size}`;
        return (
          <g key={i}>
            <text x={named - 8} y={y + row / 2 + 4} fontSize={12} textAnchor="end" fill={TEXT}>{tr("carte", "map")} {i + 1}</text>
            <rect x={up ? middle : middle - long} y={y + 4} width={Math.max(1, long)} height={row - 8} rx={3} fill={up ? MINT : CORAL} />
            <text x={up ? middle + long + 6 : middle - long - 6} y={y + row / 2 + 4} fontSize={11} textAnchor={up ? "start" : "end"} fill={MUTED}>{written}</text>
          </g>
        );
      })}
      <line x1={middle} x2={middle} y1={2} y2={row * votes.length + 6} stroke={LINE} />
    </svg>
  );
}

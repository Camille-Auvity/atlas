import type { JSX } from "react";
import { tr } from "../../lib/i18n";
import { isNarrow } from "./frame";
import { AMBER, SKY, TEXT } from "./view";

const ROW = 26;

/** One square per tree for a single point; hollow when the tree never drew it. */
export function VoteGrid({ votes, size, onSelect }: { votes: { p: number; unseen: boolean }[]; size: number; onSelect: (size: number) => void }): JSX.Element {
  // Half as many squares per line on a phone, each large enough to be tapped.
  const COLUMNS = isNarrow() ? 10 : 20;
  const CELL = isNarrow() ? 36 : 38;
  return (
    <svg className="viz clickable" viewBox={`0 0 ${COLUMNS * CELL} ${Math.ceil(votes.length / COLUMNS) * ROW}`} role="img"
      aria-label={tr(`Votes des ${votes.length} arbres pour le point choisi`, `Votes of the ${votes.length} trees for the chosen point`)}>
      {votes.map((vote, b) => {
        const color = vote.p > 0.5 ? AMBER : SKY;
        return (
          <g key={b} transform={`translate(${(b % COLUMNS) * CELL} ${Math.floor(b / COLUMNS) * ROW})`} opacity={b < size ? 1 : 0.18} onClick={() => onSelect(b + 1)}>
            <rect width={CELL} height={ROW} fill="transparent" />
            <rect x={4} y={4} width={CELL - 8} height={ROW - 8} rx={4}
              fill={vote.unseen ? "none" : color} fillOpacity={0.45 + Math.abs(vote.p - 0.5)} stroke={color} strokeWidth={2} />
            {b === size - 1 && <rect x={1} y={1} width={CELL - 2} height={ROW - 2} rx={6} fill="none" stroke={TEXT} strokeWidth={2} />}
          </g>
        );
      })}
    </svg>
  );
}

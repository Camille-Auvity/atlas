import type { JSX } from "react";

/** Two quantities compared line by line, as pairs of bars on one scale from 0 to `most`. */
export function PairBars({ label, rows, names, most = 1, format }: {
  label: string; rows: [line: string, first: number, second: number][];
  names: [string, string]; most?: number; format: (v: number) => string;
}): JSX.Element {
  // Names longer than a letter need their own width beside the bars.
  const wide = names.some((name) => name.length > 1);
  return (
    <div className={`pair-bars${wide ? " wide" : ""}`} role="group" aria-label={label}>
      {rows.map(([line, first, second]) => (
        <div key={line}>
          <span className="pair-name">{line}</span>
          {([[names[0], first], [names[1], second]] as const).map(([name, v], i) => (
            <span key={name} className={`pair-bar ${i === 0 ? "first" : "second"}`}>
              <b>{name}</b>
              <span className="pair-track"><i style={{ width: `${Math.min(100, (Math.abs(v) / most) * 100)}%` }} /></span>
              <span className="value">{format(v)}</span>
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

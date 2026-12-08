import type { JSX, ReactNode } from "react";
import { tr } from "../../lib/i18n";
import { Parts } from "./Parts";

/** The manipulation of a fiche, in parts taken in order: one chart and few settings at a time. */
export function Workbench<T extends string>({ parts, part, onPart, onBreak, breakLabel, ask, controls, result, children }: {
  parts: readonly { id: T; name: string }[];
  part: T;
  onPart: (next: T) => void;
  onBreak: () => void;
  /** What the button after the last part says; by default it leads to the “Break” moment. */
  breakLabel?: string;
  /** What there is to try in this part. */
  ask: ReactNode;
  controls?: ReactNode;
  result: ReactNode;
  /** The chart. */
  children: ReactNode;
}): JSX.Element {
  const index = parts.findIndex((p) => p.id === part);
  const following = parts[index + 1];
  return (
    <>
      <Parts parts={parts} value={part} onChange={onPart} />
      <div className="lab">
        <section className="stage panel" aria-label={tr("Graphique", "Chart")}>{children}</section>
        <aside className="controls side-stack" aria-label={tr("Réglages", "Settings")}>
          <div className="panel">
            <h2 className="panel-title">{parts[index].name}</h2>
            <p className="ask">{ask}</p>
            {controls}
          </div>
          {result}
          <button type="button" className="btn next" onClick={following ? () => onPart(following.id) : onBreak}>
            {following ? tr(`Partie suivante : ${following.name}`, `Next part: ${following.name}`) : breakLabel ?? tr("Passer au moment « Casser »", "Go to the “Break” moment")}
          </button>
        </aside>
      </div>
    </>
  );
}

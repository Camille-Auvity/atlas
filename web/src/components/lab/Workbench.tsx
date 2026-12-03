import type { JSX, ReactNode } from "react";
import { Parts } from "./Parts";

/** The manipulation of a fiche, in parts taken in order: one chart and few settings at a time. */
export function Workbench<T extends string>({ parts, part, onPart, onBreak, ask, controls, result, children }: {
  parts: readonly { id: T; name: string }[];
  part: T;
  onPart: (next: T) => void;
  onBreak: () => void;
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
        <section className="stage panel" aria-label="Graphique">{children}</section>
        <aside className="controls side-stack" aria-label="Réglages">
          <div className="panel">
            <h2 className="panel-title">{parts[index].name}</h2>
            <p className="ask">{ask}</p>
            {controls}
          </div>
          {result}
          <button type="button" className="btn next" onClick={following ? () => onPart(following.id) : onBreak}>
            {following ? `Partie suivante : ${following.name}` : "Passer au moment « Casser »"}
          </button>
        </aside>
      </div>
    </>
  );
}

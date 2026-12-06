import type { JSX, KeyboardEvent, ReactNode } from "react";
import { tr } from "../../lib/i18n";
import { MOMENTS, type Moment } from "./useMoment";

/** The three moments of a fiche, one on screen at a time: manipulate, break, read the course. */
export function Moments({ value, onChange, children }: {
  value: Moment; onChange: (next: Moment) => void; children: ReactNode;
}): JSX.Element {
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = MOMENTS.findIndex(([id]) => id === value);
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: MOMENTS.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const next = (to + MOMENTS.length) % MOMENTS.length;
    onChange(MOMENTS[next][0]);
    (event.currentTarget.children[next] as HTMLElement).focus();
  };
  return (
    <>
      <div className="moments" role="tablist" aria-label={tr("Moments de la fiche", "Moments of the entry")} onKeyDown={move}>
        {MOMENTS.map(([id, name]) => (
          <button key={id} type="button" role="tab" id={`moment-${id}`} aria-controls="moment-panel"
            aria-selected={value === id} tabIndex={value === id ? 0 : -1} onClick={() => onChange(id)}>
            {name}
          </button>
        ))}
      </div>
      <div id="moment-panel" role="tabpanel" aria-labelledby={`moment-${value}`}>{children}</div>
    </>
  );
}

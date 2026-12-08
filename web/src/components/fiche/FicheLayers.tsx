import type { JSX, KeyboardEvent, ReactNode } from "react";
import { LabHead } from "../lab/LabHead";
import { tr } from "../../lib/i18n";
import { Intent } from "./Intent";
import { LAYERS, useLayer, type Layer, type WorkshopMode } from "./useLayer";
import { Workshop } from "./Workshop";

/**
 * A fiche in three layers: a lesson to follow, a workshop to explore (free, or as challenges), a memo to revise from.
 * It replaces the three moments Manipulate, Break and Course.
 */
export function FicheLayers({ to, title, lead, goals, needs = [], minutes, lesson, free, challenges, memo }: {
  to: string; title: string; lead: string;
  goals: string[]; needs?: { to: string; name: string }[]; minutes: number;
  /** The lesson; it is given a way to open another layer. */
  lesson: (go: (layer: Layer) => void) => ReactNode;
  free: (toChallenges: () => void) => ReactNode;
  challenges: () => ReactNode;
  memo: () => ReactNode;
}): JSX.Element {
  const [layer, go, mode]: [Layer, (next: Layer) => void, WorkshopMode] = useLayer();
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = LAYERS.findIndex(([id]) => id === layer);
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: LAYERS.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const to = (next + LAYERS.length) % LAYERS.length;
    go(LAYERS[to][0]);
    (event.currentTarget.children[to] as HTMLElement).focus();
  };
  return (
    <>
      <LabHead to={to} title={title} lead={lead} />
      <div className="moments layers" role="tablist" aria-label={tr("Façons de lire la fiche", "Ways to read the entry")} onKeyDown={move}>
        {LAYERS.map(([id, name, hint]) => (
          <button key={id} type="button" role="tab" id={`moment-${id}`} aria-controls="moment-panel"
            aria-selected={layer === id} tabIndex={layer === id ? 0 : -1} onClick={() => go(id)}>
            {name}<small>{hint}</small>
          </button>
        ))}
      </div>
      <div id="moment-panel" role="tabpanel" aria-labelledby={`moment-${layer}`}>
        {/* The lesson stays in the page while another layer is shown, so that coming back loses nothing. */}
        <div hidden={layer !== "lecon"}><Intent goals={goals} needs={needs} minutes={minutes} />{lesson(go)}</div>
        {layer === "atelier" && <Workshop initial={mode} free={free} challenges={challenges} />}
        {layer === "memo" && memo()}
      </div>
    </>
  );
}

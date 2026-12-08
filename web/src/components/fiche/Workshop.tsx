import { useState, type JSX, type ReactNode } from "react";
import { tr } from "../../lib/i18n";
import type { WorkshopMode } from "./useLayer";

/** The workshop: the free manipulation, and the challenges where a broken model is to be repaired. */
export function Workshop({ initial, free, challenges }: {
  initial: WorkshopMode;
  /** The free manipulation; it is given a way to go to the challenges. */
  free: (toChallenges: () => void) => ReactNode;
  challenges: () => ReactNode;
}): JSX.Element {
  const [mode, setMode] = useState<WorkshopMode>(initial);
  const MODES: [WorkshopMode, string][] = [["free", tr("Explorer", "Explore")], ["challenges", tr("Défis", "Challenges")]];
  return (
    <>
      <div className="seg workshop-modes" role="group" aria-label={tr("Dans l’atelier", "In the workshop")}>
        {MODES.map(([id, name]) => <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}>{name}</button>)}
      </div>
      {mode === "free" ? free(() => setMode("challenges")) : challenges()}
    </>
  );
}

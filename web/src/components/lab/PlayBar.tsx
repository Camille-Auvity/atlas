import type { JSX } from "react";
import { LANG, tr } from "../../lib/i18n";

const SPEEDS = [0.5, 1, 2];

export function PlayBar({ playing, onToggle, onBack, onForward, onReset, speed, onSpeed, label }: {
  playing: boolean; onToggle: () => void; onBack: () => void; onForward: () => void; onReset?: () => void;
  speed: number; onSpeed: (next: number) => void; label: string;
}): JSX.Element {
  return (
    <div className="playbar">
      <button type="button" className="btn primary play" onClick={onToggle}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d={playing ? "M4 3h3v10H4zm5 0h3v10H9z" : "M4 2.5v11l9-5.5z"} />
        </svg>
        {playing ? "Pause" : tr("Lecture", "Play")}
      </button>
      <button type="button" className="btn icon" onClick={onBack} aria-label={tr("Étape précédente", "Previous step")}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M12 3 6 8l6 5zM3 3h2v10H3z" /></svg>
      </button>
      <button type="button" className="btn icon" onClick={onForward} aria-label={tr("Étape suivante", "Next step")}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 3 6 5-6 5zm7 0h2v10h-2z" /></svg>
      </button>
      {onReset && <button type="button" className="btn" onClick={onReset}>{tr("Réinitialiser", "Reset")}</button>}
      <div className="seg" role="group" aria-label={tr("Vitesse", "Speed")}>
        {SPEEDS.map((s) => (
          <button key={s} type="button" aria-pressed={speed === s} onClick={() => onSpeed(s)}>{LANG === "en" ? String(s) : String(s).replace(".", ",")}×</button>
        ))}
      </div>
      <span className="mono muted">{label}</span>
    </div>
  );
}

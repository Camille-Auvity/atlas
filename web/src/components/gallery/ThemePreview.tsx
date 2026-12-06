import type { CSSProperties, JSX, KeyboardEvent, Ref } from "react";
import { Link } from "react-router-dom";
import { THEME_COLORS, THEME_NAMES, type Fiche, type Theme } from "../../lib/catalog";
import { tr } from "../../lib/i18n";
import { fichesCount } from "./labels";

/** The territory pointed at, with every fiche of it that the level keeps, each one click away. */
export function ThemePreview({ ref, theme, fiches, onLeave }: {
  ref: Ref<HTMLDivElement>;
  theme: Theme | null;
  fiches: Fiche[];
  /** Escape in the list: go back to the territory. */
  onLeave: (theme: Theme) => void;
}): JSX.Element {
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && theme) onLeave(theme);
  };
  return (
    <div ref={ref} className="preview theme-preview" aria-live="polite" onKeyDown={onKeyDown}
      style={theme ? ({ "--c": THEME_COLORS[theme] } as CSSProperties) : undefined}>
      {!theme ? (
        <p className="muted">{tr("Posez le curseur sur un territoire, ou tabulez de l’un à l’autre : ses fiches s’affichent ici. Au clavier, flèche bas pour entrer dans la liste.", "Rest the pointer on a territory, or tab from one to the next: its entries show here. From the keyboard, press the down arrow to enter the list.")}</p>
      ) : (
        <>
          <div className="theme-preview-head">
            <h2>{THEME_NAMES[theme]}</h2>
            <span className="small-text muted">{fichesCount(fiches.length)}</span>
          </div>
          {fiches.length === 0 ? <p className="muted">{tr("Aucune fiche de ce niveau dans ce territoire.", "No entry of this level in this territory.")}</p> : (
            <ul>
              {fiches.map((f) => <li key={f.name}>{f.status === "bientot" ? <span>{f.name}</span> : <Link to={f.to}>{f.name}</Link>}</li>)}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

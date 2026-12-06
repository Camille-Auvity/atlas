import type { CSSProperties, JSX } from "react";
import { Link } from "react-router-dom";
import { LEVEL_NAMES, THEME_COLORS, THEME_NAMES, type Fiche } from "../../lib/catalog";
import { tr } from "../../lib/i18n";
import { Thumb } from "../Thumb";

/** Everything a visitor needs to choose a fiche, shown beside a map. */
export function FichePreview({ fiche }: { fiche: Fiche | null }): JSX.Element {
  if (!fiche) {
    return (
      <div className="preview" aria-live="polite">
        <p className="muted">{tr("Posez le curseur sur un point, ou tabulez de l’un à l’autre : la fiche s’affiche ici.", "Rest the pointer on a point, or tab from one to the next: the entry shows here.")}</p>
      </div>
    );
  }
  const color = THEME_COLORS[fiche.theme];
  return (
    <div className="preview" aria-live="polite" style={{ "--c": color } as CSSProperties}>
      <Thumb kind={fiche.thumb} color={color} />
      <div>
        <h2>{fiche.name}</h2>
        <p>{fiche.blurb}</p>
        <p className="small-text muted">{THEME_NAMES[fiche.theme]} · {LEVEL_NAMES[fiche.level]}</p>
        {fiche.status !== "bientot" && <Link className="open" to={fiche.to}>{tr("Ouvrir la fiche", "Open the entry")}</Link>}
      </div>
    </div>
  );
}

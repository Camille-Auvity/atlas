import type { CSSProperties, JSX } from "react";
import { Link } from "react-router-dom";
import { THEME_COLORS, type Fiche } from "../../lib/catalog";
import { Thumb } from "../Thumb";

/** Everything a visitor needs to choose a fiche, shown beside a map. */
export function FichePreview({ fiche }: { fiche: Fiche | null }): JSX.Element {
  if (!fiche) {
    return (
      <div className="preview" aria-live="polite">
        <p className="muted">Posez le curseur sur un point, ou tabulez de l’un à l’autre : la fiche s’affiche ici.</p>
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
        <p className="small-text muted">{fiche.theme} · {fiche.level}</p>
        {fiche.status !== "bientot" && <Link className="open" to={fiche.to}>Ouvrir la fiche</Link>}
      </div>
    </div>
  );
}

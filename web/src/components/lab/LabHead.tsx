import type { JSX } from "react";
import { Link } from "react-router-dom";
import { FICHES, LEVEL_NAMES, territoryPath, THEME_NAMES } from "../../lib/catalog";
import { tr } from "../../lib/i18n";
import { TerritoryMark } from "../gallery/TerritoryMark";

/** Title block of an interactive fiche, short so that the chart and its controls show without scrolling. */
export function LabHead({ to, title, lead }: { to: string; title: string; lead: string }): JSX.Element {
  const fiche = FICHES.find((f) => f.status !== "bientot" && f.to === to)!;
  return (
    <div className="fiche-head compact">
      <div className="fiche-head-text">
        <p className="crumbs"><Link to="/fiches">{tr("Les fiches", "Entries")}</Link> / <Link to={territoryPath(fiche.theme)}>{THEME_NAMES[fiche.theme]}</Link> · {LEVEL_NAMES[fiche.level]}</p>
        <h1>{title}</h1>
        <p className="lead">{lead}</p>
      </div>
      <TerritoryMark fiche={fiche} />
    </div>
  );
}

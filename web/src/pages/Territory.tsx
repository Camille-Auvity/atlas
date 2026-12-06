import { useState, type CSSProperties, type JSX } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { FichePreview } from "../components/gallery/FichePreview";
import { MapKey } from "../components/gallery/MapKey";
import { RouteList } from "../components/gallery/RouteList";
import { TerritoryMap } from "../components/gallery/TerritoryMap";
import { Toolbar } from "../components/gallery/Toolbar";
import { FICHES, THEME_COLORS, THEME_NAMES, territoryPath, themeOfSlug, type Fiche, type Theme } from "../lib/catalog";
import { atLevel } from "../lib/filters";
import { tr } from "../lib/i18n";
import { neighbourThemes } from "../lib/territory";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useFilters } from "../lib/useFilters";
import { useNarrow } from "../lib/useNarrow";
import { usePreviewed } from "../lib/usePreviewed";

/** One territory of the map seen up close, at /carte/<territoire>. */
export default function Territory(): JSX.Element {
  const theme = themeOfSlug(useParams().slug);
  return theme ? <Ground theme={theme} /> : <Navigate to="/fiches" replace />;
}

function Ground({ theme }: { theme: Theme }): JSX.Element {
  useDocumentTitle(`Atlas — ${THEME_NAMES[theme]}`);
  const filters = useFilters();
  const narrow = useNarrow();
  const all = FICHES.filter((f) => f.theme === theme);
  const shown = atLevel(filters.level).filter((f) => f.theme === theme);
  const { before, after } = neighbourThemes(theme);

  // Passing to another territory forgets what was pointed at on the one left behind.
  const { previewed, show, point, leave, forget } = usePreviewed<Fiche>();
  const [seen, setSeen] = useState(theme);
  if (seen !== theme) {
    setSeen(theme);
    forget();
  }

  return (
    <section className="gallery" style={{ "--c": THEME_COLORS[theme] } as CSSProperties}>
      <header className="ground-head">
        <h1>{THEME_NAMES[theme]}</h1>
        <nav aria-label={tr("Autres territoires", "Other territories")}>
          <Link to={`/fiches${filters.suffix}`}>{tr("← Tous les territoires", "← All territories")}</Link>
          {before && <Link className="neighbour" to={territoryPath(before) + filters.suffix} aria-label={tr(`Territoire précédent : ${THEME_NAMES[before]}`, `Previous territory: ${THEME_NAMES[before]}`)}>‹ {THEME_NAMES[before]}</Link>}
          {after && <Link className="neighbour" to={territoryPath(after) + filters.suffix} aria-label={tr(`Territoire suivant : ${THEME_NAMES[after]}`, `Next territory: ${THEME_NAMES[after]}`)}>{THEME_NAMES[after]} ›</Link>}
        </nav>
      </header>
      <Toolbar filters={filters} />
      <p className="count" aria-live="polite">{tr(`${shown.length} fiche${shown.length > 1 ? "s" : ""} sur ${all.length} dans ce territoire`, `${shown.length} of ${all.length} ${all.length === 1 ? "entry" : "entries"} in this territory`)}</p>
      {shown.length === 0 && <p className="muted">{tr("Aucune fiche de ce niveau dans ce territoire.", "No entry of this level in this territory.")}</p>}
      {narrow ? <RouteList shown={shown} headed={false} /> : (
        <div className="atlas">
          <TerritoryMap key={theme} theme={theme} shown={shown} onFocus={show} onPoint={point} onLeave={leave} />
          <div className="atlas-foot">
            <FichePreview fiche={previewed && shown.some((f) => f.name === previewed.name) ? previewed : null} />
            <MapKey route={tr("Parcours conseillé, d’une fiche à la suivante", "Suggested route, from one entry to the next")} />
          </div>
        </div>
      )}
    </section>
  );
}

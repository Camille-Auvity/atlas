import { useState, type CSSProperties, type JSX } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { FichePreview } from "../components/gallery/FichePreview";
import { MapKey } from "../components/gallery/MapKey";
import { RouteList } from "../components/gallery/RouteList";
import { TerritoryMap } from "../components/gallery/TerritoryMap";
import { Toolbar } from "../components/gallery/Toolbar";
import { FICHES, THEME_COLORS, territoryPath, themeOfSlug, type Fiche, type Theme } from "../lib/catalog";
import { atLevel } from "../lib/filters";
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
  useDocumentTitle(`Atlas — ${theme}`);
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
        <h1>{theme}</h1>
        <nav aria-label="Autres territoires">
          <Link to={`/fiches${filters.suffix}`}>← Tous les territoires</Link>
          {before && <Link className="neighbour" to={territoryPath(before) + filters.suffix} aria-label={`Territoire précédent : ${before}`}>‹ {before}</Link>}
          {after && <Link className="neighbour" to={territoryPath(after) + filters.suffix} aria-label={`Territoire suivant : ${after}`}>{after} ›</Link>}
        </nav>
      </header>
      <Toolbar filters={filters} />
      <p className="count" aria-live="polite">{shown.length} fiche{shown.length > 1 ? "s" : ""} sur {all.length} dans ce territoire</p>
      {shown.length === 0 && <p className="muted">Aucune fiche de ce niveau dans ce territoire.</p>}
      {narrow ? <RouteList shown={shown} headed={false} /> : (
        <div className="atlas">
          <TerritoryMap key={theme} theme={theme} shown={shown} onFocus={show} onPoint={point} onLeave={leave} />
          <div className="atlas-foot">
            <FichePreview fiche={previewed && shown.some((f) => f.name === previewed.name) ? previewed : null} />
            <MapKey route="Parcours conseillé, d’une fiche à la suivante" />
          </div>
        </div>
      )}
    </section>
  );
}

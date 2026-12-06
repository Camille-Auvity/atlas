import type { JSX } from "react";
import { TerritoryList } from "../components/gallery/TerritoryList";
import { Toolbar } from "../components/gallery/Toolbar";
import { WorldView } from "../components/gallery/WorldView";
import { FICHES } from "../lib/catalog";
import { atLevel } from "../lib/filters";
import { tr } from "../lib/i18n";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useFilters } from "../lib/useFilters";
import { useNarrow } from "../lib/useNarrow";

/** Every fiche at once: the territories of the map, with the search and the level. */
export default function Fiches(): JSX.Element {
  useDocumentTitle(tr("Atlas — Toutes les fiches", "Atlas — All entries"));
  const filters = useFilters();
  const narrow = useNarrow();
  const kept = atLevel(filters.level).length;

  return (
    <section className="gallery">
      <h1>{tr("Toutes les fiches", "All entries")}</h1>
      <Toolbar filters={filters} />
      <p className="count" aria-live="polite">{tr(`${kept} fiche${kept > 1 ? "s" : ""} sur ${FICHES.length}`, `${kept} of ${FICHES.length} ${FICHES.length === 1 ? "entry" : "entries"}`)}</p>
      {narrow
        ? <TerritoryList level={filters.level} suffix={filters.suffix} />
        : <WorldView level={filters.level} suffix={filters.suffix} />}
    </section>
  );
}

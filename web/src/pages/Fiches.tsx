import type { JSX } from "react";
import { TerritoryList } from "../components/gallery/TerritoryList";
import { Toolbar } from "../components/gallery/Toolbar";
import { WorldView } from "../components/gallery/WorldView";
import { FICHES } from "../lib/catalog";
import { atLevel } from "../lib/filters";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useFilters } from "../lib/useFilters";
import { useNarrow } from "../lib/useNarrow";

/** Every fiche at once: the territories of the map, with the search and the level. */
export default function Fiches(): JSX.Element {
  useDocumentTitle("Atlas — Toutes les fiches");
  const filters = useFilters();
  const narrow = useNarrow();
  const kept = atLevel(filters.level).length;

  return (
    <section className="gallery">
      <h1>Toutes les fiches</h1>
      <Toolbar filters={filters} />
      <p className="count" aria-live="polite">{kept} fiche{kept > 1 ? "s" : ""} sur {FICHES.length}</p>
      {narrow
        ? <TerritoryList level={filters.level} suffix={filters.suffix} />
        : <WorldView level={filters.level} suffix={filters.suffix} />}
    </section>
  );
}

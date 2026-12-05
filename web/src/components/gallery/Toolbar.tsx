import type { JSX, ReactNode } from "react";
import { Link } from "react-router-dom";
import { LEVELS } from "../../lib/catalog";
import { found, type LevelChoice } from "../../lib/filters";
import type { Filters } from "../../lib/useFilters";

const CHOICES: LevelChoice[] = ["Tous niveaux", ...LEVELS];

/** What the two levels of the map share: a search through all of Atlas, and the level shown on the map. */
export function Toolbar({ filters, children }: { filters: Filters; children?: ReactNode }): JSX.Element {
  const { query, level, setQuery, setLevel } = filters;
  const searching = query.trim() !== "";
  const results = found(query);

  return (
    <div className="toolbar">
      <div className="filters">
        <input type="search" className="search" value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="Chercher une méthode (ex. forêt)" aria-label="Chercher une méthode" />
        <div className="chips" role="group" aria-label="Filtrer par niveau">
          {CHOICES.map((choice) => (
            <button key={choice} type="button" aria-pressed={choice === level} onClick={() => setLevel(choice)}>{choice}</button>
          ))}
        </div>
      </div>
      <div aria-live="polite">
        {searching && (
          <p className="count">
            {results.length === 0
              ? "Aucune fiche ne correspond. Essayez un autre mot."
              : `${results.length} fiche${results.length > 1 ? "s trouvées" : " trouvée"}`}
          </p>
        )}
      </div>
      {results.length > 0 && (
        <ul className="found" aria-label="Fiches trouvées">
          {results.map((f) => f.status !== "bientot" && (
            <li key={f.name}><Link to={f.to}>{f.name} · {f.level}</Link></li>
          ))}
        </ul>
      )}
      {children}
    </div>
  );
}

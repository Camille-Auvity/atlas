import type { JSX, ReactNode } from "react";
import { Link } from "react-router-dom";
import { LEVEL_NAMES, LEVELS } from "../../lib/catalog";
import { found, type LevelChoice } from "../../lib/filters";
import { tr } from "../../lib/i18n";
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
          placeholder={tr("Chercher une méthode (ex. forêt)", "Search for a method (e.g. forest)")} aria-label={tr("Chercher une méthode", "Search for a method")} />
        <div className="chips" role="group" aria-label={tr("Filtrer par niveau", "Filter by level")}>
          {CHOICES.map((choice) => (
            <button key={choice} type="button" aria-pressed={choice === level} onClick={() => setLevel(choice)}>{LEVEL_NAMES[choice]}</button>
          ))}
        </div>
      </div>
      <div aria-live="polite">
        {searching && (
          <p className="count">
            {results.length === 0
              ? tr("Aucune fiche ne correspond. Essayez un autre mot.", "No entry matches. Try another word.")
              : tr(`${results.length} fiche${results.length > 1 ? "s trouvées" : " trouvée"}`, `${results.length} ${results.length === 1 ? "entry" : "entries"} found`)}
          </p>
        )}
      </div>
      {results.length > 0 && (
        <ul className="found" aria-label={tr("Fiches trouvées", "Entries found")}>
          {results.map((f) => f.status !== "bientot" && (
            <li key={f.name}><Link to={f.to}>{f.name} · {LEVEL_NAMES[f.level]}</Link></li>
          ))}
        </ul>
      )}
      {children}
    </div>
  );
}

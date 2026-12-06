import type { CSSProperties, JSX } from "react";
import { Link } from "react-router-dom";
import { THEME_COLORS, THEME_NAMES, THEMES, territoryPath } from "../../lib/catalog";
import { tr } from "../../lib/i18n";
import { atLevel, type LevelChoice } from "../../lib/filters";
import { fichesCount } from "./labels";
import { Glyph } from "./RouteList";

/** The territories read from top to bottom, for a screen too narrow for the map. */
export function TerritoryList({ level, suffix }: { level: LevelChoice; suffix: string }): JSX.Element {
  const kept = atLevel(level);
  return (
    <ol className="territory-list" aria-label={tr("Territoires", "Territories")}>
      {THEMES.map((theme) => {
        const count = fichesCount(kept.filter((f) => f.theme === theme).length);
        return (
          <li key={theme} style={{ "--c": THEME_COLORS[theme] } as CSSProperties}>
            <Link to={territoryPath(theme) + suffix} aria-label={`${THEME_NAMES[theme]}, ${count}`}>
              <Glyph />
              <strong>{THEME_NAMES[theme]}</strong>
              <span>{count}</span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

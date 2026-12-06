import type { CSSProperties, JSX } from "react";
import { Link } from "react-router-dom";
import { FICHES, THEME_COLORS, THEME_NAMES, THEMES, territoryPath } from "../../lib/catalog";
import { tr } from "../../lib/i18n";
import { fichesCount } from "./labels";

/**
 * The territories as tiles, numbered in the order the dictionary suggests: all of them at a glance on a
 * screen too narrow for the map, where the list would push the last ones far down the page.
 */
export function TerritoryTiles(): JSX.Element {
  return (
    <ol className="tiles" aria-label={tr("Territoires", "Territories")}>
      {THEMES.map((theme) => {
        const count = fichesCount(FICHES.filter((f) => f.theme === theme).length);
        return (
          <li key={theme} style={{ "--c": THEME_COLORS[theme] } as CSSProperties}>
            <Link to={territoryPath(theme)} aria-label={`${THEME_NAMES[theme]}, ${count}`}>
              <i aria-hidden="true" />
              <strong>{THEME_NAMES[theme]}</strong>
              <span>{count}</span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

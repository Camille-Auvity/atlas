import type { CSSProperties, JSX } from "react";
import { Link } from "react-router-dom";
import { FICHES, THEME_COLORS, THEMES, territoryPath } from "../../lib/catalog";
import { fichesCount } from "./labels";

/**
 * The territories as tiles, numbered in the order the dictionary suggests: all of them at a glance on a
 * screen too narrow for the map, where the list would push the last ones far down the page.
 */
export function TerritoryTiles(): JSX.Element {
  return (
    <ol className="tiles" aria-label="Territoires">
      {THEMES.map((theme) => {
        const count = fichesCount(FICHES.filter((f) => f.theme === theme).length);
        return (
          <li key={theme} style={{ "--c": THEME_COLORS[theme] } as CSSProperties}>
            <Link to={territoryPath(theme)} aria-label={`${theme}, ${count}`}>
              <i aria-hidden="true" />
              <strong>{theme}</strong>
              <span>{count}</span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

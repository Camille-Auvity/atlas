import type { CSSProperties, JSX } from "react";
import { Link } from "react-router-dom";
import { FICHES, LEVEL_NAMES, THEME_COLORS, THEME_NAMES, THEMES, type Fiche } from "../../lib/catalog";
import { altitude } from "../../lib/territory";
import { Thumb } from "../Thumb";

function Stop({ fiche }: { fiche: Fiche }): JSX.Element {
  const color = THEME_COLORS[fiche.theme];
  const body = (
    <>
      <span className="stop-point" aria-hidden="true">
        {Array.from({ length: altitude(fiche.level) }, (_, i) => <i key={i} style={{ inset: `${-4 - 4 * i}px` }} />)}
      </span>
      <span className="stop-thumb"><Thumb kind={fiche.thumb} color={color} /></span>
      <span className="stop-text">
        <strong>{fiche.name}</strong>
        <span>{fiche.blurb}</span>
        <span className="muted small-text">{LEVEL_NAMES[fiche.level]}</span>
      </span>
    </>
  );
  return (
    <li style={{ "--c": color } as CSSProperties}>
      {fiche.status === "bientot" ? <div className="stop">{body}</div> : <Link className="stop" to={fiche.to}>{body}</Link>}
    </li>
  );
}

/** The small sign of a territory: three contour lines. */
export function Glyph(): JSX.Element {
  return (
    <svg className="glyph" viewBox="0 0 40 28" width="40" height="28" aria-hidden="true">
      <ellipse cx="20" cy="14" rx="18" ry="12" /><ellipse cx="20" cy="14" rx="12" ry="7.5" /><ellipse cx="20" cy="14" rx="5.5" ry="3" />
    </svg>
  );
}

/**
 * The same fiches as a route read from top to bottom, for a narrow screen: one stretch per theme.
 * `headed` drops the theme's title where the page already carries it.
 */
export function RouteList({ shown, headed = true }: { shown: Fiche[]; headed?: boolean }): JSX.Element {
  const kept = new Set(shown.map((f) => f.name));
  return (
    <div className="route-list">
      {THEMES.map((theme) => {
        const stops = FICHES.filter((f) => f.theme === theme && kept.has(f.name));
        if (stops.length === 0) return null;
        return (
          <section key={theme} style={{ "--c": THEME_COLORS[theme] } as CSSProperties} aria-label={THEME_NAMES[theme]}>
            {headed && <h2><Glyph />{THEME_NAMES[theme]}</h2>}
            <ol>{stops.map((f) => <Stop key={f.name} fiche={f} />)}</ol>
          </section>
        );
      })}
    </div>
  );
}

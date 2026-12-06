import type { CSSProperties, JSX } from "react";
import { Link } from "react-router-dom";
import { FICHES, THEME_COLORS, THEME_NAMES, type Fiche } from "../../lib/catalog";
import { tr } from "../../lib/i18n";
import { altitude, contours, field, MAP, neighbours, place } from "../../lib/territory";

/** Where a fiche stands: its territory in miniature, the fiches of its theme as points, and its neighbours on the route. */
export function TerritoryMark({ fiche }: { fiche: Fiche }): JSX.Element {
  const { before, after } = neighbours(fiche.name);
  const same = FICHES.filter((f) => f.theme === fiche.theme);
  const points = place(same.length); // the arrangement of the territory seen up close
  return (
    <aside className="territory-mark" style={{ "--c": THEME_COLORS[fiche.theme] } as CSSProperties} aria-label={tr(`Place de la fiche sur la carte, territoire ${THEME_NAMES[fiche.theme]}`, `Place of the entry on the map, ${THEME_NAMES[fiche.theme]} territory`)}>
      <nav aria-label={tr(`Fiches du thème ${THEME_NAMES[fiche.theme]}`, `Entries of the ${THEME_NAMES[fiche.theme]} theme`)}>
        <svg viewBox={`0 0 ${MAP.width} ${MAP.height}`} role="group" aria-label={tr(`Territoire ${THEME_NAMES[fiche.theme]}`, `${THEME_NAMES[fiche.theme]} territory`)}>
          {contours(field(fiche.theme)).map((d, i) => <path key={d} d={d} className={i === 0 ? "coast" : "contour"} />)}
          {same.map((f, i) => {
            const [x, y] = points[i];
            const here = f.name === fiche.name;
            const dots = (
              <>
                {here && <circle className="here" cx={x} cy={y} r={70} />}
                {Array.from({ length: altitude(f.level) }, (_, ring) => <circle key={ring} className="level" cx={x} cy={y} r={38 + 12 * ring} />)}
                <circle className={here ? "point" : "point other"} cx={x} cy={y} r={here ? 28 : 24} />
                <title>{f.name}</title>
              </>
            );
            return f.status === "bientot" || here
              ? <g key={f.name} aria-current={here ? "page" : undefined}>{dots}</g>
              : <Link key={f.name} to={f.to} aria-label={f.name}>{dots}</Link>;
          })}
        </svg>
      </nav>
      <p className="route-steps">
        {before && before.status !== "bientot" && <Link to={before.to} rel="prev" aria-label={tr(`Avant : ${before.name}`, `Before: ${before.name}`)}>← {before.name}</Link>}
        {after && after.status !== "bientot" && <Link to={after.to} rel="next" aria-label={tr(`Après : ${after.name}`, `After: ${after.name}`)}>{after.name} →</Link>}
      </p>
    </aside>
  );
}

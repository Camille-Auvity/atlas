import type { CSSProperties, JSX } from "react";
import { Link } from "react-router-dom";
import { FICHES, LEVEL_NAMES, THEME_COLORS, THEME_NAMES, type Fiche, type Theme } from "../../lib/catalog";
import { tr } from "../../lib/i18n";
import { altitude, contours, field, MAP, place, smooth, wrapName } from "../../lib/territory";

/** One territory filling the frame: its fiches as named points, linked by the dashed route. */
export function TerritoryMap({ theme, shown, onFocus, onPoint, onLeave }: {
  theme: Theme; shown: Fiche[]; onFocus: (fiche: Fiche) => void; onPoint: (fiche: Fiche) => void; onLeave: () => void;
}): JSX.Element {
  const fiches = FICHES.filter((f) => f.theme === theme);
  const points = place(fiches.length);
  const kept = new Set(shown.map((f) => f.name));
  const color = THEME_COLORS[theme];

  return (
    <svg className="atlas-map arrive" viewBox={`0 0 ${MAP.width} ${MAP.height}`} role="group" aria-label={tr(`Carte du territoire ${THEME_NAMES[theme]}`, `Map of the ${THEME_NAMES[theme]} territory`)}>
      <g className="territory" style={{ "--c": color } as CSSProperties}>
        {contours(field(theme)).map((d, i) => <path key={d} d={d} className={i === 0 ? "coast" : "contour"} />)}
      </g>

      {points.length > 1 && <path d={smooth(points, false)} className="route" fill="none" />}

      {fiches.map((fiche, i) => {
        const [x, y] = points[i];
        const on = kept.has(fiche.name);
        const content = (
          <>
            <circle className="halo" cx={x} cy={y} r={22} />
            {Array.from({ length: altitude(fiche.level) }, (_, ring) => (
              <circle key={ring} className="level" cx={x} cy={y} r={11 + 5 * ring} />
            ))}
            <circle className="point" cx={x} cy={y} r={6.5} fill={color} />
            <text textAnchor="middle" className="point-name">
              {wrapName(fiche.name).map((line, row) => <tspan key={line} x={x} y={y + 28 + 17 * row}>{line}</tspan>)}
            </text>
          </>
        );
        const props = {
          className: `spot${on ? "" : " off"}`,
          style: { "--c": color } as CSSProperties,
          onMouseEnter: () => onPoint(fiche),
          onMouseMove: () => onPoint(fiche),
          onMouseLeave: onLeave,
          onFocus: () => onFocus(fiche),
        };
        return fiche.status === "bientot"
          ? <g key={fiche.name} {...props}>{content}</g>
          : (
            <Link key={fiche.name} to={fiche.to} {...props} aria-label={`${fiche.name}, ${THEME_NAMES[fiche.theme]}, ${LEVEL_NAMES[fiche.level]}`}
              {...(on ? {} : { tabIndex: -1, "aria-hidden": true })}>
              {content}
            </Link>
          );
      })}
    </svg>
  );
}

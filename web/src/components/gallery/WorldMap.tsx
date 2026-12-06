import { useId, useState, type CSSProperties, type JSX, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { FICHES, THEME_COLORS, THEME_NAMES, THEMES, territoryPath, type Theme } from "../../lib/catalog";
import { tr } from "../../lib/i18n";
import type { LevelChoice } from "../../lib/filters";
import { altitude, contours, countAt, MAP, MARK, markScale, miniature, sized, smooth, WORLD } from "../../lib/territory";
import { fichesCount, territoryLabel } from "./labels";

/** The dashed route from one territory to the next, in the order of the themes. */
const ROUTE = smooth(THEMES.map((t) => WORLD[t].centre), false);

/**
 * Atlas seen from afar: one territory per theme, larger the more fiches it holds, and one point per fiche.
 * A territory is a single link; its names are read once inside, or in the preview.
 */
export function WorldMap({ level, suffix, onFocus, onPoint, onLeave, onEnter }: {
  level: LevelChoice;
  suffix: string;
  onFocus: (theme: Theme) => void;
  onPoint: (theme: Theme) => void;
  onLeave: () => void;
  /** The down arrow on a territory: go to its fiches in the preview. */
  onEnter: (event: KeyboardEvent) => void;
}): JSX.Element {
  const id = useId();
  const [near, setNear] = useState<Theme | null>(null);

  return (
    <svg className="atlas-map" viewBox={`0 0 ${MAP.width} ${MAP.height}`} role="group" aria-label={tr("Carte des fiches, rangées par territoire", "Map of the entries, sorted by territory")}>
      <defs>
        <mask id={`${id}-trace`}>
          <path d={ROUTE} className="trace" pathLength={1} fill="none" stroke="white" strokeWidth={10} />
        </mask>
      </defs>
      <path d={ROUTE} className="route" mask={`url(#${id}-trace)`} fill="none" />

      {THEMES.map((theme) => {
        const fiches = FICHES.filter((f) => f.theme === theme);
        const kept = level === "Tous niveaux" ? fiches.length : fiches.filter((f) => f.level === level).length;
        const shape = sized(theme, fiches.length);
        const [cx, cy] = shape.centre;
        const points = miniature(theme, fiches.length);
        const scale = markScale(points); // marks shrink where a full territory brings them close
        const [countX, countY] = countAt(shape);
        const color = THEME_COLORS[theme];
        const point = () => { setNear(theme); onPoint(theme); };
        const leave = () => { setNear(null); onLeave(); };
        return (
          <Link key={theme} to={territoryPath(theme) + suffix} data-theme={theme} aria-label={territoryLabel(theme, kept)}
            className={`territory${near === theme ? " near" : ""}${kept === 0 ? " off" : ""}`} style={{ "--c": color } as CSSProperties}
            onMouseEnter={point} onMouseMove={point} onMouseLeave={leave} onBlur={leave}
            onFocus={() => { setNear(theme); onFocus(theme); }}
            onKeyDown={(event) => { if (event.key === "ArrowDown") onEnter(event); }}>
            {contours(shape).map((d, i) => <path key={d} d={d} className={i === 0 ? "coast" : "contour"} />)}
            <text x={cx} y={cy - shape.ry - 10} textAnchor="middle" className="territory-name">{THEME_NAMES[theme]}</text>
            {fiches.map((fiche, i) => {
              const [x, y] = points[i];
              const on = level === "Tous niveaux" || fiche.level === level;
              return (
                <g key={fiche.name} className={`spot${on ? "" : " off"}`}>
                  {Array.from({ length: altitude(fiche.level) }, (_, ring) => (
                    <circle key={ring} className="level" cx={x} cy={y} r={(MARK.inner + (MARK.ring - MARK.inner) * ring) * scale} />
                  ))}
                  <circle className="point" cx={x} cy={y} r={MARK.point * scale} fill={color} />
                </g>
              );
            })}
            <text x={countX} y={countY} textAnchor="middle" className="territory-count">{fichesCount(kept)}</text>
          </Link>
        );
      })}
    </svg>
  );
}

import { useId, useState, type CSSProperties, type JSX } from "react";
import { Link } from "react-router-dom";
import { FICHES, THEME_COLORS, THEMES, type Fiche, type Theme } from "../../lib/catalog";
import { altitude, MAP, rings, route, SPOTS, TERRITORIES, type Side } from "../../lib/territory";
import { Thumb } from "../Thumb";

const LABEL: Record<Side, { dx: number; dy: number; anchor: "start" | "end" | "middle" }> = {
  right: { dx: 16, dy: 5, anchor: "start" },
  left: { dx: -16, dy: 5, anchor: "end" },
  below: { dx: 0, dy: 27, anchor: "middle" },
  above: { dx: 0, dy: -20, anchor: "middle" },
};

/** Everything a visitor needs to choose a fiche, shown beside the map. */
export function Preview({ fiche }: { fiche: Fiche | null }): JSX.Element {
  if (!fiche) {
    return (
      <div className="preview" aria-live="polite">
        <p className="muted">Posez le curseur sur un point, ou tabulez de l’un à l’autre : la fiche s’affiche ici.</p>
      </div>
    );
  }
  const color = THEME_COLORS[fiche.theme];
  return (
    <div className="preview" aria-live="polite" style={{ "--c": color } as CSSProperties}>
      <Thumb kind={fiche.thumb} color={color} />
      <div>
        <h2>{fiche.name}</h2>
        <p>{fiche.blurb}</p>
        <p className="small-text muted">{fiche.theme} · {fiche.level}</p>
        {fiche.status !== "bientot" && <Link className="open" to={fiche.to}>Ouvrir la fiche</Link>}
      </div>
    </div>
  );
}

/** The fiches as points on a map: one territory per theme, a dashed route in the suggested order. */
export function AtlasMap({ shown, onPreview }: { shown: Fiche[]; onPreview: (fiche: Fiche) => void }): JSX.Element {
  const id = useId();
  const [near, setNear] = useState<Theme | null>(null);
  const kept = new Set(shown.map((f) => f.name));
  const rings_ = Object.fromEntries(THEMES.map((t) => [t, rings(t)]));

  return (
    <svg className="atlas-map" viewBox={`0 0 ${MAP.width} ${MAP.height}`} role="group" aria-label="Carte des fiches, rangées par thème">
      <defs>
        <mask id={`${id}-trace`}>
          <path d={route()} className="trace" pathLength={1} fill="none" stroke="white" strokeWidth={10} />
        </mask>
      </defs>

      {THEMES.map((theme) => {
        const { centre, ry } = TERRITORIES[theme];
        const count = FICHES.filter((f) => f.theme === theme && kept.has(f.name)).length;
        return (
          <g key={theme} className={`territory${near === theme ? " near" : ""}${count === 0 ? " off" : ""}`} style={{ "--c": THEME_COLORS[theme] } as CSSProperties}>
            {rings_[theme].map((d, i) => <path key={d} d={d} className={i === 0 ? "coast" : "contour"} />)}
            <text x={centre[0]} y={centre[1] - ry - 10} textAnchor="middle" className="territory-name">{theme}</text>
          </g>
        );
      })}

      <path d={route()} className="route" mask={`url(#${id}-trace)`} fill="none" />

      {FICHES.map((fiche) => {
        const { at, side } = SPOTS[fiche.name];
        const { dx, dy, anchor } = LABEL[side];
        const on = kept.has(fiche.name);
        const color = THEME_COLORS[fiche.theme];
        const content = (
          <>
            <circle className="halo" cx={at[0]} cy={at[1]} r={22} />
            {Array.from({ length: altitude(fiche.level) }, (_, i) => (
              <circle key={i} className="level" cx={at[0]} cy={at[1]} r={11 + 5 * i} />
            ))}
            <circle className="point" cx={at[0]} cy={at[1]} r={6.5} fill={color} />
            <text x={at[0] + dx} y={at[1] + dy} textAnchor={anchor} className="point-name">{fiche.name}</text>
          </>
        );
        const props = {
          className: `spot${on ? "" : " off"}`,
          style: { "--c": color } as CSSProperties,
          onMouseEnter: () => { setNear(fiche.theme); onPreview(fiche); },
          onFocus: () => { setNear(fiche.theme); onPreview(fiche); },
          onMouseLeave: () => setNear(null),
          onBlur: () => setNear(null),
        };
        return fiche.status === "bientot"
          ? <g key={fiche.name} {...props}>{content}</g>
          : (
            <Link key={fiche.name} to={fiche.to} {...props} aria-label={`${fiche.name}, ${fiche.theme}, ${fiche.level}`}
              {...(on ? {} : { tabIndex: -1, "aria-hidden": true })}>
              {content}
            </Link>
          );
      })}
    </svg>
  );
}

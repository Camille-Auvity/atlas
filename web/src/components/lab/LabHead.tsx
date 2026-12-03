import type { CSSProperties, JSX } from "react";
import { Link, NavLink } from "react-router-dom";
import { FICHES, THEME_COLORS } from "../../lib/catalog";

/** Title block of an interactive fiche, with the other fiches of its theme. */
export function LabHead({ to, title, lead }: { to: string; title: string; lead: string }): JSX.Element {
  const fiche = FICHES.find((f) => f.status !== "bientot" && f.to === to)!;
  const siblings = FICHES.flatMap((f) => (f.status === "nouvelle" && f.theme === fiche.theme ? [f] : []));
  return (
    <div className="fiche-head">
      <p className="crumbs"><Link to="/fiches">Les fiches</Link> / {fiche.theme}</p>
      <h1>{title}</h1>
      <div className="tags">
        <span className="tag" style={{ "--c": THEME_COLORS[fiche.theme] } as CSSProperties}>{fiche.theme}</span>
        <span className="tag level">{fiche.level}</span>
      </div>
      <p className="lead">{lead}</p>
      <nav className="siblings" aria-label={`Fiches du thème ${fiche.theme}`}>
        {siblings.map((f) => <NavLink key={f.to} to={f.to}>{f.name}</NavLink>)}
      </nav>
    </div>
  );
}

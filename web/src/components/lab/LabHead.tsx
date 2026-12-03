import type { JSX } from "react";
import { Link, NavLink } from "react-router-dom";
import { FICHES } from "../../lib/catalog";

/** Title block of an interactive fiche, short so that the chart and its controls show without scrolling. */
export function LabHead({ to, title, lead }: { to: string; title: string; lead: string }): JSX.Element {
  const fiche = FICHES.find((f) => f.status !== "bientot" && f.to === to)!;
  const siblings = FICHES.flatMap((f) => (f.status === "nouvelle" && f.theme === fiche.theme ? [f] : []));
  return (
    <div className="fiche-head compact">
      <p className="crumbs"><Link to="/fiches">Les fiches</Link> / {fiche.theme} · {fiche.level}</p>
      <h1>{title}</h1>
      <p className="lead">{lead}</p>
      <nav className="siblings" aria-label={`Fiches du thème ${fiche.theme}`}>
        {siblings.map((f) => <NavLink key={f.to} to={f.to}>{f.name}</NavLink>)}
      </nav>
    </div>
  );
}

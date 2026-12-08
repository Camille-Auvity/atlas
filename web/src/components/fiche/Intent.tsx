import type { JSX } from "react";
import { Link } from "react-router-dom";
import { tr } from "../../lib/i18n";

/** What the reader will be able to do, what to have seen before, and how long it takes. */
export function Intent({ goals, needs, minutes }: {
  goals: string[]; needs: { to: string; name: string }[]; minutes: number;
}): JSX.Element {
  return (
    <div className="intent">
      <section className="panel">
        <h2>{tr("À la fin, vous saurez", "By the end, you will be able to")}</h2>
        <ul>{goals.map((g) => <li key={g}>{g}</li>)}</ul>
      </section>
      <section className="panel">
        <h2>{tr("Avant de commencer", "Before you start")}</h2>
        <div className="chips-static">
          <span>{tr(`${minutes} minutes`, `${minutes} minutes`)}</span>
          {needs.map((n) => <Link key={n.to} to={n.to}>{tr("à voir avant :", "see first:")} {n.name}</Link>)}
          {needs.length === 0 && <span>{tr("aucun prérequis", "nothing to know first")}</span>}
        </div>
      </section>
    </div>
  );
}

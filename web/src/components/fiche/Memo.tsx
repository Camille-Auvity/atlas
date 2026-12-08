import type { JSX, ReactNode } from "react";
import { Link } from "react-router-dom";
import { tr } from "../../lib/i18n";

/** The memo of a notion, to revise from: what it is, its formula, when to use it, what goes wrong. */
export function MemoSheet({ summary, formula, formulaNote, use, pitfalls, know, see, source }: {
  summary: ReactNode;
  formula: ReactNode;
  formulaNote?: ReactNode;
  use: ReactNode[];
  pitfalls: { name: string; text: ReactNode }[];
  know?: ReactNode[];
  see: { to: string; name: string }[];
  source: ReactNode;
}): JSX.Element {
  return (
    <div className="memo-sheet">
      <section className="panel wide"><h2>{tr("En une phrase", "In one sentence")}</h2><p className="memo-summary">{summary}</p></section>
      <section className="panel"><h2>{tr("La formule", "The formula")}</h2><div className="memo-formula">{formula}</div>{formulaNote && <p className="muted small-text">{formulaNote}</p>}</section>
      <section className="panel"><h2>{tr("Quand l’utiliser", "When to use it")}</h2><ul>{use.map((u, i) => <li key={i}>{u}</li>)}</ul></section>
      <section className="panel wide">
        <h2>{tr("Ce qui peut mal tourner", "What can go wrong")}</h2>
        <div className="memo-pitfalls">{pitfalls.map((p) => <div key={p.name}><b>{p.name}</b>{p.text}</div>)}</div>
      </section>
      {know && know.length > 0 && <section className="panel"><h2>{tr("À savoir", "Good to know")}</h2><ul>{know.map((k, i) => <li key={i}>{k}</li>)}</ul></section>}
      <section className="panel"><h2>{tr("Voir aussi", "See also")}</h2><div className="chips-static">{see.map((s) => <Link key={s.to} to={s.to}>{s.name}</Link>)}</div></section>
      <p className="source wide">{source}</p>
    </div>
  );
}

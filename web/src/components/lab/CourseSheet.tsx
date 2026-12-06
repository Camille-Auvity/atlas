import type { JSX, ReactNode } from "react";
import { tr } from "../../lib/i18n";

/** The course of a notion: its sections, what to remember, and where it comes from. */
export function CourseSheet({ retain, source, children }: { retain: ReactNode[]; source: ReactNode; children: ReactNode }): JSX.Element {
  return (
    <div className="explain course">
      {children}
      <section>
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">{retain.map((line, i) => <li key={i}>{line}</li>)}</ul>
        <p className="source">{source}</p>
      </section>
    </div>
  );
}

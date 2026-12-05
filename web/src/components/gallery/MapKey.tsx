import type { JSX } from "react";

/** The key to the drawing: the dashed route and the rings around a point. */
export function MapKey({ route }: { route: string }): JSX.Element {
  return (
    <dl className="key">
      <div><dt><svg viewBox="0 0 44 8" aria-hidden="true"><path d="M2 4h40" /></svg></dt><dd>{route}</dd></div>
      <div><dt><svg viewBox="0 0 44 28" aria-hidden="true"><circle cx="22" cy="14" r="4" /><circle cx="22" cy="14" r="8" /><circle cx="22" cy="14" r="12" /></svg></dt><dd>Un anneau de plus à chaque niveau : aucun pour débutant, deux pour avancé</dd></div>
    </dl>
  );
}

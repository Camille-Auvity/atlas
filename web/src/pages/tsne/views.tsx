import type { JSX } from "react";
import { tr } from "../../lib/i18n";

export function Origins(): JSX.Element {
  return <p className="muted small-text">{tr("Une couleur par groupe d’origine, que t-SNE ne connaît pas. La carte n’a ni axes ni unités : elle est recadrée à sa taille.", "One color per original group, which t-SNE does not know. The map has no axes or units: it is rescaled to fit.")}</p>;
}

import type { JSX } from "react";
import { tr } from "../../lib/i18n";

export function Kinds(): JSX.Element {
  return <p className="muted small-text">{tr("Une couleur par groupe. Disque plein : au cœur. Anneau : au bord. Croix : bruit.", "One color per group. Filled disc: at the core. Ring: on the border. Cross: noise.")}</p>;
}

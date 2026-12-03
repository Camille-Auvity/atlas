import { useState, type JSX } from "react";
import type { Fiche } from "../../lib/catalog";
import { AtlasMap, Preview } from "./AtlasMap";

/** The map of the fiches with, beneath it, the fiche pointed at and the key to the drawing. */
export function AtlasView({ shown }: { shown: Fiche[] }): JSX.Element {
  const [previewed, setPreviewed] = useState<Fiche | null>(null);
  return (
    <div className="atlas">
      <AtlasMap shown={shown} onPreview={setPreviewed} />
      <div className="atlas-foot">
        <Preview fiche={previewed && shown.some((f) => f.name === previewed.name) ? previewed : null} />
        <dl className="key">
          <div><dt><svg viewBox="0 0 44 8" aria-hidden="true"><path d="M2 4h40" /></svg></dt><dd>Parcours conseillé, d’une fiche à la suivante</dd></div>
          <div><dt><svg viewBox="0 0 44 28" aria-hidden="true"><circle cx="22" cy="14" r="4" /><circle cx="22" cy="14" r="8" /><circle cx="22" cy="14" r="12" /></svg></dt><dd>Un anneau de plus à chaque niveau : aucun pour débutant, deux pour avancé</dd></div>
        </dl>
      </div>
    </div>
  );
}

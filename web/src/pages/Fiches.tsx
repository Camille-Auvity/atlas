import { useState, type JSX } from "react";
import { AtlasMap, Preview } from "../components/gallery/AtlasMap";
import { RouteList } from "../components/gallery/RouteList";
import { FICHES, LEVELS, plain, THEMES, type Fiche, type Level, type Theme } from "../lib/catalog";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useNarrow } from "../lib/useNarrow";

function Chips<T extends string>({ label, options, value, onChange }: {
  label: string; options: T[]; value: T; onChange: (next: T) => void;
}): JSX.Element {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option} type="button" aria-pressed={option === value} onClick={() => onChange(option)}>{option}</button>
      ))}
    </div>
  );
}

/** Every fiche at once, drawn as a map, with search and filters. */
export default function Fiches(): JSX.Element {
  useDocumentTitle("Atlas — Toutes les fiches");
  const [query, setQuery] = useState("");
  const [theme, setTheme] = useState<Theme | "Tous">("Tous");
  const [level, setLevel] = useState<Level | "Tous niveaux">("Tous niveaux");
  const [previewed, setPreviewed] = useState<Fiche | null>(null);
  const narrow = useNarrow();

  const shown = FICHES.filter(
    (f) =>
      (theme === "Tous" || f.theme === theme) &&
      (level === "Tous niveaux" || f.level === level) &&
      plain(`${f.name} ${f.blurb} ${f.theme}`).includes(plain(query.trim())),
  );

  return (
    <section className="gallery">
      <h1>Toutes les fiches</h1>
      <div className="filters">
        <input type="search" className="search" value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="Chercher une méthode (ex. forêt)" aria-label="Chercher une méthode" />
        <Chips label="Filtrer par thème" options={["Tous", ...THEMES]} value={theme} onChange={setTheme} />
        <Chips label="Filtrer par niveau" options={["Tous niveaux", ...LEVELS]} value={level} onChange={setLevel} />
      </div>
      <p className="count" aria-live="polite">{shown.length} fiche{shown.length > 1 ? "s" : ""} sur {FICHES.length}</p>
      {shown.length === 0 && <p className="muted">Aucune fiche ne correspond. Effacez la recherche ou choisissez « Tous ».</p>}
      {narrow ? <RouteList shown={shown} /> : (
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
      )}
    </section>
  );
}

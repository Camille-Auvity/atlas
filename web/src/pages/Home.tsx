import { useRef, useState, type CSSProperties, type JSX } from "react";
import { Link } from "react-router-dom";
import { ClassifierDemo } from "../components/ClassifierDemo";
import { Thumb } from "../components/Thumb";
import { FICHES, LEVELS, plain, THEME_COLORS, THEMES, type Fiche, type Level, type Theme } from "../lib/catalog";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const ACTION: Record<Fiche["status"], string> = { nouvelle: "Ouvrir", classique: "Ancienne version", bientot: "Bientôt" };

function Card({ fiche }: { fiche: Fiche }): JSX.Element {
  const color = THEME_COLORS[fiche.theme];
  const style = { "--c": color } as CSSProperties;
  const content = (
    <>
      <Thumb kind={fiche.thumb} color={color} />
      <div className="body">
        <h3>{fiche.name}</h3>
        <p>{fiche.blurb}</p>
        <div className="tags">
          <span className="tag">{fiche.theme}</span>
          <span className="muted">{fiche.level}</span>
          <span className={`action ${fiche.status}`}>{ACTION[fiche.status]}</span>
        </div>
      </div>
    </>
  );
  return fiche.status === "bientot" ? (
    <article className="card panel" style={style}>{content}</article>
  ) : (
    <Link className="card panel" style={style} to={fiche.to}>{content}</Link>
  );
}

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

export default function Home(): JSX.Element {
  useDocumentTitle("Atlas");
  const gallery = useRef<HTMLElement>(null);
  const [query, setQuery] = useState("");
  const [theme, setTheme] = useState<Theme | "Tous">("Tous");
  const [level, setLevel] = useState<Level | "Tous niveaux">("Tous niveaux");

  const shown = FICHES.filter(
    (f) =>
      (theme === "Tous" || f.theme === theme) &&
      (level === "Tous niveaux" || f.level === level) &&
      plain(`${f.name} ${f.blurb} ${f.theme}`).includes(plain(query.trim())),
  );
  const rebuilt = FICHES.filter((f) => f.status === "nouvelle").length;

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <h1>Le machine learning, à manipuler.</h1>
          <p>Posez des points, déplacez les curseurs, cassez les modèles. Chaque courbe est recalculée pour de vrai, dans votre navigateur.</p>
          <div className="row">
            <Link className="btn primary" to="/ridge">Essayer la fiche Ridge</Link>
            <button type="button" className="btn" onClick={() => gallery.current?.scrollIntoView({ behavior: "smooth" })}>
              Voir les {FICHES.length} fiches
            </button>
          </div>
        </div>
        <ClassifierDemo />
      </section>

      <section className="gallery" ref={gallery}>
        <h2>Les fiches</h2>
        <div className="filters">
          <input type="search" className="search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Chercher une méthode (ex. forêt)" aria-label="Chercher une méthode" />
          <Chips label="Filtrer par thème" options={["Tous", ...THEMES]} value={theme} onChange={setTheme} />
          <Chips label="Filtrer par niveau" options={["Tous niveaux", ...LEVELS]} value={level} onChange={setLevel} />
        </div>
        <p className="count" aria-live="polite">
          {shown.length} fiche{shown.length > 1 ? "s" : ""} sur {FICHES.length}. {rebuilt} sont dans le nouveau format, les autres arrivent.
        </p>
        <div className="cards">
          {shown.map((f) => <Card key={f.name} fiche={f} />)}
          {shown.length === 0 && <p className="muted">Aucune fiche ne correspond. Effacez la recherche ou choisissez « Tous ».</p>}
        </div>
      </section>
    </>
  );
}

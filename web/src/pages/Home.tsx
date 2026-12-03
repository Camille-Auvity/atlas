import type { CSSProperties, JSX } from "react";
import { Link } from "react-router-dom";
import { ClassifierDemo } from "../components/ClassifierDemo";
import { CurveDemo } from "../components/CurveDemo";
import { FICHES, THEME_COLORS, THEMES } from "../lib/catalog";
import { useDocumentTitle } from "../lib/useDocumentTitle";

/** The landing page: two models to play with, then the way into the fiches. */
export default function Home(): JSX.Element {
  useDocumentTitle("Atlas");

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <h1>Le machine learning, à manipuler.</h1>
          <p>Posez des points, déplacez les curseurs, cassez les modèles. Chaque courbe est recalculée pour de vrai, dans votre navigateur.</p>
          <div className="row">
            <Link className="btn primary" to="/fiches">Voir les {FICHES.length} fiches</Link>
            <Link className="btn" to="/regression-logistique">Comprendre ce classifieur</Link>
          </div>
        </div>
        <ClassifierDemo />
      </section>

      <section className="hero mirror">
        <div className="hero-copy">
          <h2>Courbez la droite.</h2>
          <p>
            Ici, le modèle prédit une valeur. Montez le degré du polynôme : l'erreur sur vos points baisse toujours,
            celle sur des points jamais vus finit par remonter. Ajoutez un point isolé et regardez la courbe se tordre.
          </p>
          <div className="row">
            <Link className="btn" to="/biais-variance">Comprendre ce compromis</Link>
          </div>
        </div>
        <CurveDemo />
      </section>

      <section className="index">
        <h2>Ce que contient Atlas</h2>
        <ul>
          {THEMES.map((theme) => (
            <li key={theme} style={{ "--c": THEME_COLORS[theme] } as CSSProperties}>
              <h3><i aria-hidden="true" />{theme}</h3>
              <p>
                {FICHES.map((f) => f.theme === theme && f.status !== "bientot" && <Link key={f.to} to={f.to}>{f.name}</Link>)}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

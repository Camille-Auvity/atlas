import type { JSX } from "react";
import { Link } from "react-router-dom";
import { TerritoryList } from "../components/gallery/TerritoryList";
import { WorldView } from "../components/gallery/WorldView";
import { ClassifierDemo } from "../components/ClassifierDemo";
import { CurveDemo } from "../components/CurveDemo";
import { FICHES, THEMES } from "../lib/catalog";
import { contours, viewBoxOf, WORLD } from "../lib/territory";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useNarrow } from "../lib/useNarrow";

/** The landing page: two models to play with, then the way into the fiches. */
export default function Home(): JSX.Element {
  useDocumentTitle("Atlas");
  const narrow = useNarrow();

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <svg className="hero-contours" viewBox={viewBoxOf(WORLD["Réseaux"])} aria-hidden="true">
            {contours(WORLD["Réseaux"]).map((d) => <path key={d} d={d} />)}
          </svg>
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
        <p className="index-lead">{FICHES.length} méthodes en {THEMES.length} territoires. Entrez dans un territoire pour voir ses fiches, dans l’ordre conseillé.</p>
        {narrow ? <TerritoryList level="Tous niveaux" suffix="" /> : <WorldView level="Tous niveaux" suffix="" />}
      </section>
    </>
  );
}

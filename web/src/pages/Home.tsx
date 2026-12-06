import type { JSX } from "react";
import { Link } from "react-router-dom";
import { TerritoryTiles } from "../components/gallery/TerritoryTiles";
import { WorldView } from "../components/gallery/WorldView";
import { ClassifierDemo } from "../components/ClassifierDemo";
import { MountainDemo } from "../components/MountainDemo";
import { FICHES, THEMES } from "../lib/catalog";
import { contours, viewBoxOf, WORLD } from "../lib/territory";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useNarrow } from "../lib/useNarrow";

/** The landing page: what Atlas is, the territories it covers at once, then two models to play with. */
export default function Home(): JSX.Element {
  useDocumentTitle("Atlas");
  const narrow = useNarrow();

  return (
    <>
      <section className="arrival">
        <svg className="hero-contours" viewBox={viewBoxOf(WORLD["Réseaux"])} aria-hidden="true">
          {contours(WORLD["Réseaux"]).map((d) => <path key={d} d={d} />)}
        </svg>
        <h1>Le machine learning, à manipuler.</h1>
        <div className="arrival-side">
          <p>Posez des points, déplacez les curseurs, cassez les modèles. Chaque courbe est recalculée pour de vrai, dans votre navigateur.</p>
          <Link className="btn primary" to="/fiches">Voir les {FICHES.length} fiches</Link>
        </div>
      </section>

      <section className="index">
        <div className="index-head">
          <h2>Ce que contient Atlas</h2>
          <p className="index-lead">{FICHES.length} méthodes en {THEMES.length} territoires. Entrez dans un territoire pour voir ses fiches, dans l’ordre conseillé.</p>
        </div>
        {narrow ? <TerritoryTiles /> : <WorldView level="Tous niveaux" suffix="" />}
      </section>

      <section className="pair" aria-label="Deux modèles à manipuler">
        <article className="try">
          <h2>Séparez deux classes.</h2>
          <p>
            Cliquez pour poser des points, bleus ou jaunes : la frontière du modèle se recalcule sous vos yeux à chaque ajout.
            Posez un point du mauvais côté et regardez-la bouger.
          </p>
          <ClassifierDemo />
          <div className="row">
            <Link className="btn" to="/regression-logistique">Comprendre ce classifieur</Link>
          </div>
        </article>

        <article className="try">
          <h2>Descendez la montagne.</h2>
          <p>
            La perte d’un modèle est un relief, vu ici de dessus. Posez la bille : la descente de gradient suit la pente sous ses pieds,
            et s’arrête dans un creux, pas forcément le plus profond. Passez la crête, et regardez où elle arrive.
          </p>
          <MountainDemo />
          <div className="row">
            <Link className="btn" to="/montagne-du-gradient">Explorer la montagne</Link>
          </div>
        </article>
      </section>
    </>
  );
}

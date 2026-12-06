import type { JSX } from "react";
import { Link } from "react-router-dom";
import { TerritoryTiles } from "../components/gallery/TerritoryTiles";
import { WorldView } from "../components/gallery/WorldView";
import { ClassifierDemo } from "../components/ClassifierDemo";
import { MountainDemo } from "../components/MountainDemo";
import { FICHES, THEMES } from "../lib/catalog";
import { tr } from "../lib/i18n";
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
        <h1>{tr("Le machine learning, à manipuler.", "Machine learning, hands on.")}</h1>
        <div className="arrival-side">
          <p>{tr("Posez des points, déplacez les curseurs, cassez les modèles. Chaque courbe est recalculée pour de vrai, dans votre navigateur.", "Place points, move the sliders, break the models. Every curve is recomputed for real, in your browser.")}</p>
          <Link className="btn primary" to="/fiches">{tr(`Voir les ${FICHES.length} fiches`, `See all ${FICHES.length} entries`)}</Link>
        </div>
      </section>

      <section className="index">
        <div className="index-head">
          <h2>{tr("Ce que contient Atlas", "What Atlas holds")}</h2>
          <p className="index-lead">{tr(`${FICHES.length} méthodes en ${THEMES.length} territoires. Entrez dans un territoire pour voir ses fiches, dans l’ordre conseillé.`, `${FICHES.length} methods in ${THEMES.length} territories. Step into a territory to see its entries, in the suggested order.`)}</p>
        </div>
        {narrow ? <TerritoryTiles /> : <WorldView level="Tous niveaux" suffix="" />}
      </section>

      <section className="pair" aria-label={tr("Deux modèles à manipuler", "Two models to play with")}>
        <article className="try">
          <h2>{tr("Séparez deux classes.", "Separate two classes.")}</h2>
          <p>
            {tr("Cliquez pour poser des points, bleus ou jaunes : la frontière du modèle se recalcule sous vos yeux à chaque ajout. Posez un point du mauvais côté et regardez-la bouger.",
              "Click to place points, blue or yellow: the model’s boundary is recomputed before your eyes each time you add one. Place a point on the wrong side and watch it move.")}
          </p>
          <ClassifierDemo />
          <div className="row">
            <Link className="btn" to="/regression-logistique">{tr("Comprendre ce classifieur", "Understand this classifier")}</Link>
          </div>
        </article>

        <article className="try">
          <h2>{tr("Descendez la montagne.", "Go down the mountain.")}</h2>
          <p>
            {tr("La perte d’un modèle est un relief, vu ici de dessus. Posez la bille : la descente de gradient suit la pente sous ses pieds, et s’arrête dans un creux, pas forcément le plus profond. Passez la crête, et regardez où elle arrive.",
              "A model’s loss is a relief, seen here from above. Set the ball down: gradient descent follows the slope under its feet, and stops in a hollow, not necessarily the deepest. Cross the ridge, and see where it ends up.")}
          </p>
          <MountainDemo />
          <div className="row">
            <Link className="btn" to="/montagne-du-gradient">{tr("Explorer la montagne", "Explore the mountain")}</Link>
          </div>
        </article>
      </section>
    </>
  );
}

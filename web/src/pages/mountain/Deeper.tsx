import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, SKY } from "../../components/lab/view";
import { curvature, gradient, steepness, type Point, type Relief } from "../../lib/demos/mountain";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { pair } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the gradient of the ball live, peak, saddle and hollow by curvature, and the pitfalls. */
export function Deeper({ relief, walker, eta }: { relief: Relief; walker: Point; eta: number }): JSX.Element {
  const gHere = gradient(relief, walker[0], walker[1]);
  const curve = curvature(relief, walker[0], walker[1]);

  return (
    <div className="explain course">
      <section>
        <h2>{tr("L’idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Entraîner un modèle, c’est chercher les paramètres qui rendent sa perte la plus basse. Avec deux paramètres, la perte est un relief : chaque point de la carte est un choix de paramètres, et son altitude est l’erreur qui en résulte.",
          "Training a model means looking for the parameters that make its loss as low as possible. With two parameters, the loss is a terrain: each point of the map is a choice of parameters, and its altitude is the error that results.")}</p>
        <p>{tr("La descente de gradient est une marche dans le brouillard. Elle ne voit pas le relief : elle sent seulement la pente sous ses pieds, et fait un pas dans la direction où le sol descend le plus. Puis elle recommence.",
          "Gradient descent is a walk in the fog. It cannot see the terrain: it only feels the slope under its feet, and takes a step in the direction where the ground goes down the most. Then it starts again.")}</p>
      </section>
      <section>
        <h2>{tr("Le gradient, en direct", "The gradient, live")}</h2>
        <p>{tr(`Le gradient est le vecteur des deux pentes, une par paramètre. Sur la bille de la première étape, en ${pair(walker[0], walker[1])} :`, `The gradient is the vector of the two slopes, one per parameter. At the ball of the first step, at ${pair(walker[0], walker[1])}:`)}</p>
        <div className="formula panel">
          <Term expr={<>∂z/∂θ₁</>} name={tr("pente vers l’est", "slope toward the east")} value={num(gHere[0], 2)} color={SKY} />
          <span>,</span>
          <Term expr={<>∂z/∂θ₂</>} name={tr("pente vers le nord", "slope toward the north")} value={num(gHere[1], 2)} color={AMBER} />
          <span>,</span>
          <Term expr={<>‖∇z‖</>} name={tr("longueur : la raideur", "length: the steepness")} value={num(steepness(gHere), 2)} color={CORAL} />
        </div>
        <p>{tr(`Le pas de la descente est −η fois ce vecteur : avec η = ${num(eta, 3)}, la bille avance de ${num(eta * gHere[0] * -1, 3)} vers l’est et de ${num(eta * gHere[1] * -1, 3)} vers le nord.`,
          `The descent step is −η times this vector: with η = ${num(eta, 3)}, the ball moves ${num(eta * gHere[0] * -1, 3)} toward the east and ${num(eta * gHere[1] * -1, 3)} toward the north.`)}</p>
        <p>{tr("La flèche de la carte dessine ce vecteur : sa longueur, son épaisseur et sa couleur disent la même chose, la raideur, pour qu’on la lise d’un coup d’œil.",
          "The arrow on the map draws this vector: its length, thickness and color all say the same thing, the steepness, so it can be read at a glance.")}</p>
      </section>
      <section>
        <h2>{tr("Sommet, col, creux : la courbure", "Peak, saddle, hollow: the curvature")}</h2>
        <p>{tr("Là où le gradient s’annule, la descente s’arrête. Mais ce n’est pas toujours un minimum. Les dérivées secondes, qui disent comment la pente change, séparent les trois cas.",
          "Where the gradient vanishes, the descent stops. But that is not always a minimum. The second derivatives, which tell how the slope changes, separate the three cases.")}</p>
        <div className="panel hand">
          <table aria-label={tr("Sommet, col, creux", "Peak, saddle, hollow")}>
            <thead><tr><th scope="col">{tr("Là où la pente est nulle", "Where the slope is zero")}</th><th scope="col">{tr("le sol", "the ground")}</th><th scope="col">{tr("la descente", "the descent")}</th></tr></thead>
            <tbody>
              <tr><th scope="row">{tr("un sommet", "a peak")}</th><td>{tr("redescend dans tous les sens", "falls away in every direction")}</td><td>{tr("s’y croit arrivée, mais le moindre écart la fait partir", "thinks it has arrived, but the slightest nudge sends it away")}</td></tr>
              <tr><th scope="row">{tr("un col", "a saddle")}</th><td>{tr("monte d’un côté, descend de l’autre", "rises on one side, falls on the other")}</td><td>{tr("s’y arrête si elle tombe pile dessus", "stops there if it lands right on it")}</td></tr>
              <tr><th scope="row">{tr("un creux", "a hollow")}</th><td>{tr("remonte dans tous les sens", "rises again in every direction")}</td><td>{tr("y reste : un minimum, local ou global", "stays there: a minimum, local or global")}</td></tr>
            </tbody>
          </table>
        </div>
        <p>{tr(`Sur la bille de la première étape, la courbure vaut ${num(curve.xx, 1)} vers l’est, ${num(curve.yy, 1)} vers le nord, et ${num(curve.xy, 1)} en croisé.`,
          `At the ball of the first step, the curvature is ${num(curve.xx, 1)} toward the east, ${num(curve.yy, 1)} toward the north, and ${num(curve.xy, 1)} crosswise.`)}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "The pitfalls")}</h2>
        <p>{tr("Croire que la descente trouve le creux le plus profond. Elle trouve celui qui est en dessous d’elle : sur les deux vallées, deux départs voisins arrivent dans deux creux différents.",
          "Believing that the descent finds the deepest hollow. It finds the one below it: on the two valleys, two neighboring starts end up in two different hollows.")}</p>
        <p>{tr("Régler le pas une fois pour toutes. Un creux étroit demande un pas petit, un creux large peut en supporter un grand : la limite vient de la courbure, qui change d’un endroit à l’autre.",
          "Setting the step once and for all. A narrow hollow needs a small step, a wide hollow can take a large one: the limit comes from the curvature, which changes from place to place.")}</p>
        <p>{tr("Oublier que la carte n’a ici que deux paramètres. Un réseau en a des millions : on ne voit plus le relief, mais la descente fait la même chose. Les cols y sont bien plus nombreux que les creux.",
          "Forgetting that the map has only two parameters here. A network has millions: you can no longer see the terrain, but the descent does the same thing. Saddles there are far more numerous than hollows.")}</p>
        <p>{tr("Ce qui n’est pas montré : l’élan (momentum) et Adam, qui lissent la marche. Ils sont sur la fiche des optimiseurs.",
          "What is not shown: momentum and Adam, which smooth the walk. They are in the optimizers entry.")}</p>
      </section>
    </div>
  );
}

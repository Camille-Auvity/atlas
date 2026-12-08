import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, SKY } from "../../components/lab/view";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { EXAMPLE, pair } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the formula live, one point rebuilt by hand, the course's table and the pitfalls. */
export function Deeper({ code, rebuilt }: { code: number; rebuilt: number[] }): JSX.Element {
  const gaps = EXAMPLE.map((v, j) => Math.abs(v - rebuilt[j]));
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Imaginez que vous deviez décrire chaque point par un seul nombre, assez bien pour qu’on puisse le replacer. Le réseau apprend les deux à la fois : comment résumer (l’encodeur) et comment reconstruire (le décodeur).", "Imagine you had to describe each point with a single number, well enough that someone could put it back. The network learns both at once: how to sum up (the encoder) and how to rebuild (the decoder).")}</p>
        <p>{tr("Parce que le goulot est étroit, il ne peut pas tout recopier : il doit trouver ce qui varie vraiment. Avec des calculs linéaires, ce qu’il trouve de mieux est la direction de la PCA. Avec une activation comme tanh, ce « résumé » peut suivre une courbe.", "Because the bottleneck is narrow, it cannot copy everything: it has to find what really varies. With linear calculations, the best it can find is the PCA direction. With an activation like tanh, this “summary” can follow a curve.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>{tr("z = encodeur(x)", "z = encoder(x)")}</>} name={tr("le nombre gardé pour le point d’exemple", "the number kept for the example point")} value={num(code, 3)} color={SKY} />
          <span>,</span>
          <Term expr={<>{tr("x̂ = décodeur(z)", "x̂ = decoder(z)")}</>} name={tr("le point reconstruit", "the rebuilt point")} value={pair(rebuilt)} color={CORAL} />
          <span>,</span>
          <Term expr={<>min Σ ‖x − x̂‖²</>} name={tr("ce que l’entraînement réduit", "what training reduces")} value={tr("sur tous les points", "over all the points")} color={AMBER} />
        </div>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr(<>Le point {pair(EXAMPLE)} passe dans le réseau tel qu’il est à l’étape « Résumer en un seul nombre ». Il ressort en {pair(rebuilt)} :</>, <>The point {pair(EXAMPLE)} goes through the network as it stands at the “Sum up in a single number” step. It comes out as {pair(rebuilt)}:</>)}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Reconstruction d’un point", "Rebuilding a point")}>
            <thead><tr><td /><th scope="col">x₁</th><th scope="col">x₂</th></tr></thead>
            <tbody>
              <tr><th scope="row">{tr("observé", "observed")}</th>{EXAMPLE.map((v, j) => <td key={j}>{num(v, 3)}</td>)}</tr>
              <tr><th scope="row">{tr("reconstruit", "rebuilt")}</th>{rebuilt.map((v, j) => <td key={j}>{num(v, 3)}</td>)}</tr>
              <tr><th scope="row">{tr("écart", "gap")}</th>{gaps.map((v, j) => <td key={j}>{num(v, 3)}</td>)}</tr>
            </tbody>
          </table>
        </div>
        <p>{tr(<>La moyenne des deux écarts vaut {num((gaps[0] + gaps[1]) / 2, 3)}. L’« erreur de reconstruction » affichée sur cette fiche est cette moyenne, calculée sur tout un ensemble de points.</>, <>The mean of the two gaps is {num((gaps[0] + gaps[1]) / 2, 3)}. The “reconstruction error” shown on this entry is that mean, computed over a whole set of points.</>)}</p>
      </section>
      <section>
        <h2>{tr("Sur la courbe des taux, dans le cours", "On the yield curve, in the course")}</h2>
        <p>{tr("Le cours résume les 30 variations mensuelles en 3 nombres, avec un entraînement de novembre 1985 à août 2016 et un test sur la suite (erreurs en points de base) :", "The course sums up the 30 monthly changes in 3 numbers, with training from November 1985 to August 2016 and a test on what follows (errors in basis points):")}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Erreurs de reconstruction du cours", "The course’s reconstruction errors")}>
            <thead><tr><th scope="col">{tr("Méthode", "Method")}</th><th scope="col">{tr("entraînement", "training")}</th><th scope="col">test</th></tr></thead>
            <tbody>
              <tr><th scope="row">{tr("PCA, 3 composantes", "PCA, 3 components")}</th><td>{tr("2,85", "2.85")}</td><td>{tr("2,50", "2.50")}</td></tr>
              <tr><th scope="row">{tr("Autoencodeur, 3 départs", "Autoencoder, 3 starts")}</th><td>{tr("2,10 à 2,33", "2.10 to 2.33")}</td><td>{tr("2,59 à 2,80", "2.59 to 2.80")}</td></tr>
            </tbody>
          </table>
        </div>
        <p>{tr("Meilleur sur les années d’entraînement, moins bon sur les nouvelles : la courbe des taux bouge presque linéairement. Les autoencodeurs paient sur des images, du texte, des données fortement non linéaires.", "Better on the training years, worse on the new ones: the yield curve moves almost linearly. Autoencoders pay off on images, text, strongly nonlinear data.")}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "Pitfalls")}</h2>
        <p>{tr("Avec peu de points et un réseau souple, l’erreur d’entraînement tombe presque à zéro sans que le réseau ait rien compris. Et un goulot aussi large que les données laisse tout recopier : il n’y a plus de résumé.", "With few points and a flexible network, the training error drops almost to zero without the network having understood anything. And a bottleneck as wide as the data lets everything be copied: there is no summary left.")}</p>
      </section>
    </div>
  );
}

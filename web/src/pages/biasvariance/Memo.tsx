import type { JSX } from "react";
import { Link } from "react-router-dom";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of bias and variance, to revise from. */
export function BiasVarianceMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("L’erreur d’un modèle sur du neuf se décompose en trois : le bruit, que rien n’enlève, le biais, ce que le modèle rate toujours, et la variance, ce qui change d’un échantillon à l’autre.",
        "A model’s error on new data breaks down into three: noise, which nothing removes, bias, what the model always misses, and variance, what changes from one sample to the next.")}
      formula={<>E(y<sub>0</sub> − f̂(x<sub>0</sub>))<sup>2</sup> = σ<sup>2</sup> + biais² + variance</>}
      formulaNote={tr("Biais² : (f(x₀) − E f̂(x₀))², l’écart entre la courbe moyenne et la vraie relation. Variance : E(f̂(x₀) − E f̂(x₀))², l’agitation autour de la moyenne. σ² : le bruit.",
        "Bias²: (f(x₀) − E f̂(x₀))², the gap between the average curve and the true relationship. Variance: E(f̂(x₀) − E f̂(x₀))², the scatter around the average. σ²: the noise.")}
      use={[
        tr("Il faut choisir la souplesse d’un modèle (degré, profondeur, nombre de voisins) : le biais et la variance disent ce que l’on gagne et ce que l’on perd.", "You must choose the flexibility of a model (degree, depth, number of neighbors): bias and variance say what you gain and what you lose."),
        tr("Il faut comprendre pourquoi un modèle simple l’emporte parfois : peu de points, beaucoup de bruit.", "You must understand why a simple model sometimes wins: few points, a lot of noise."),
      ]}
      pitfalls={[
        { name: tr("Croire qu’un jeu de données est le monde", "Believing one dataset is the world"), text: tr("Un jeu de données n’est qu’un tirage : recommencer donnerait une autre courbe.", "A dataset is just one draw: starting over would give another curve.") },
        { name: tr("Ajouter de la souplesse sans regarder la variance", "Adding flexibility without watching variance"), text: tr("Le biais baisse quand le modèle s’assouplit, mais la variance monte : l’erreur sur du neuf finit par remonter.", "Bias falls as the model gets more flexible, but variance rises: the error on new data ends up climbing back.") },
        { name: tr("Croire que plus de points règle tout", "Believing more points fix everything"), text: tr("Plus de points calme la variance, pas le biais : un modèle trop rigide se trompe de la même façon.", "More points calm the variance, not the bias: a model too rigid is wrong in the same way.") },
        { name: tr("Oublier le bruit", "Forgetting the noise"), text: tr("Il reste, quel que soit le modèle : aucun degré ne le fait descendre.", "It stays, whatever the model: no degree brings it down.") },
      ]}
      know={[
        tr("Le biais et la variance ne se mesurent que sur des données simulées, où l’on connaît la vraie relation. Sur de vraies données, on estime l’erreur sur du neuf (train / test, validation croisée).", "Bias and variance can only be measured on simulated data, where the true relationship is known. On real data, you estimate the error on new data (train / test, cross-validation)."),
      ]}
      see={[
        { to: "/train-test", name: tr("Train / test", "Train / test") },
        { to: "/validation-croisee", name: tr("Validation croisée", "Cross-validation") },
        { to: "/ridge", name: tr("Ridge (L2)", "Ridge (L2)") },
      ]}
      source={<>{tr("Source : Introduction to Machine Learning, séance 1. Données simulées, calculs en JavaScript dans votre navigateur.", "Source: Introduction to Machine Learning, session 1. Simulated data, computed in JavaScript in your browser.")}{" "}
        <Link to="/validation-croisee">{tr("Comment choisir le degré : la validation croisée", "How to choose the degree: cross-validation")}</Link></>} />
  );
}

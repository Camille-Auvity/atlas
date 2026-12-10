import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of extra-trees, to revise from. */
export function ExtraMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Les extra-trees sont une forêt d’arbres dont chaque coupe est tirée au hasard, entre le plus petit et le plus grand des points du nœud, au lieu d’être cherchée. Peu de coupes à comparer, des arbres profonds et très différents, une moyenne qui rattrape.",
        "Extra-trees are a forest of trees in which each cut is drawn at random, between the smallest and the largest of the points of the node, instead of being searched for. Few cuts to compare, deep and very different trees, an average that makes up.")}
      formula={<>θ ~ U(min, max), p̂(x) = (1/B) Σ<sub>b</sub> p̂<sub>b</sub>(x)</>}
      formulaNote={tr("θ : le seuil tiré pour la variable tirée ; avec K variables tirées, on garde la coupe de plus faible impureté parmi les K. Pas de tirage bootstrap en général : chaque arbre voit tout l’échantillon. La prédiction est la moyenne des B arbres.",
        "θ: the threshold drawn for the drawn feature; with K features drawn, the cut of lowest impurity among the K is kept. Usually no bootstrap draw: each tree sees the whole sample. The prediction is the average of the B trees.")}
      use={[
        tr("Entraîner vite une forêt sur beaucoup de lignes ou de colonnes : pas de tri, une coupe tirée par variable.", "Train a forest quickly on many rows or columns: no sorting, one cut drawn per feature."),
        tr("Obtenir une frontière un peu plus lisse qu’une forêt aléatoire, quand la vraie frontière est oblique ou arrondie.", "Get a boundary a little smoother than a random forest’s, when the true boundary is oblique or rounded."),
        tr("Servir de point de comparaison à la forêt aléatoire : si les deux se valent, le moins cher gagne.", "Serve as a point of comparison for the random forest: if the two are equal, the cheaper wins."),
      ]}
      pitfalls={[
        { name: tr("Des feuilles d’une seule observation", "Leaves of a single observation"), text: tr("Des coupes tirées laissent des arbres très profonds, presque une feuille par point. Fixez un minimum de quelques observations par feuille, et choisissez-le sur des données tenues de côté.", "Cuts drawn leave very deep trees, almost one leaf per point. Set a minimum of a few observations per leaf, and choose it on held-out data.") },
        { name: tr("Beaucoup de colonnes inutiles", "Many useless columns"), text: tr("Avec peu de variables tirées par nœud, une coupe est tirée sur du hasard sans autre choix. Tirez plus de variables, ou retirez les colonnes qui ne disent rien.", "With few features drawn per node, a cut is drawn on chance with no other choice. Draw more features, or remove the columns that say nothing.") },
        { name: tr("Compter le temps en coupes", "Counting time in cuts"), text: tr("Le nombre de coupes comparées n’est pas le temps de calcul : sur une machine, mesurez-le. L’avantage est surtout le tri des valeurs qui disparaît, et il grandit avec le nombre de lignes.", "The number of cuts compared is not the computing time: on a machine, measure it. The advantage is mostly the sorting of values that goes away, and it grows with the number of rows.") },
      ]}
      know={[
        tr("Un arbre seul est médiocre : jugez la forêt, avec assez d’arbres pour que la moyenne se stabilise.", "A single tree is mediocre: judge the forest, with enough trees for the average to settle."),
        tr("Sans tirage bootstrap, il n’y a pas d’erreur hors du sac : gardez des données de côté, ou tirez-les avec bootstrap.", "Without a bootstrap draw, there is no out-of-bag error: keep data aside, or draw them with bootstrap."),
      ]}
      see={[
        { to: "/foret-aleatoire", name: tr("Forêt aléatoire", "Random forest") },
        { to: "/bagging", name: tr("Bagging", "Bagging") },
        { to: "/arbre-de-decision", name: tr("Arbre de décision", "Decision tree") },
      ]}
      source={tr("Source : Geurts, Ernst et Wehenkel, « Extremely randomized trees », Machine Learning, 2006. Données simulées, calculs en JavaScript dans votre navigateur.",
        "Source: Geurts, Ernst and Wehenkel, “Extremely randomized trees”, Machine Learning, 2006. Simulated data, computed in JavaScript in your browser.")} />
  );
}

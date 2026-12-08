import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of hierarchical clustering, to revise from. */
export function HierarchyMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("La classification hiérarchique part d’un groupe par observation et réunit, pas à pas, les deux groupes les plus proches. L’arbre garde chaque fusion et sa distance ; on le coupe ensuite à la hauteur voulue pour obtenir autant de groupes qu’on veut.",
        "Hierarchical clustering starts with one group per observation and joins, step by step, the two closest groups. The tree keeps every merge and its distance; it is then cut at the height you want to get as many groups as you want.")}
      formula={tr(<>d(G, H) = min | max | moyenne<sub>i∈G, j∈H</sub> d(i, j) ; Ward : √(2 n<sub>G</sub> n<sub>H</sub> / (n<sub>G</sub> + n<sub>H</sub>)) ‖µ<sub>G</sub> − µ<sub>H</sub>‖</>,
        <>d(G, H) = min | max | mean<sub>i∈G, j∈H</sub> d(i, j); Ward: √(2 n<sub>G</sub> n<sub>H</sub> / (n<sub>G</sub> + n<sub>H</sub>)) ‖µ<sub>G</sub> − µ<sub>H</sub>‖</>)}
      formulaNote={tr("Le lien est la façon de mesurer la distance entre deux groupes G et H : la paire la plus proche (simple), la plus éloignée (complet), la moyenne de toutes les paires (moyen), ou l’écart des centres pesé par les effectifs (Ward).",
        "The linkage is the way of measuring the distance between two groups G and H: the closest pair (single), the farthest (complete), the mean of all pairs (average), or the gap between the centers weighted by the sizes (Ward).")}
      use={[
        tr("On ne connaît pas le nombre de groupes, et on veut le choisir après coup en regardant l’arbre.", "You do not know the number of groups, and want to choose it afterward by looking at the tree."),
        tr("On veut voir l’emboîtement des groupes, par exemple des titres qui se regroupent par secteur puis par marché.", "You want to see how groups nest, for example stocks that group by sector and then by market."),
        tr("Peu d’observations : le calcul compare toutes les paires.", "Few observations: the computation compares all pairs."),
      ]}
      pitfalls={[
        { name: tr("Le lien", "The linkage"), text: tr("Le simple suit les formes allongées mais s’enchaîne au moindre pont de points ; Ward et le complet préfèrent des groupes compacts et coupent les autres.", "Single follows elongated shapes but chains together at the slightest bridge of points; Ward and complete prefer compact groups and cut the others.") },
        { name: tr("Un arbre se dessine toujours", "A tree can always be drawn"), text: tr("Même sur du bruit : sur quelques semaines de rendements, les groupes de titres changent d’une période à l’autre. Vérifiez qu’ils reviennent sur d’autres données.", "Even on noise: over a few weeks of returns, the groups of stocks change from one period to the next. Check that they come back on other data.") },
        { name: tr("Les points isolés", "Isolated points"), text: tr("Ils prennent des groupes à eux seuls quand on coupe peu haut, et les nuages restent confondus : coupez plus bas ou écartez-les.", "They take groups all to themselves when you cut low, and the clouds stay merged: cut lower or set them aside.") },
        { name: tr("Une fusion est définitive", "A merge is final"), text: tr("Une mauvaise réunion au début reste dans tout l’arbre.", "A bad merge early on stays in the whole tree.") },
        { name: tr("Les distances", "The distances"), text: tr("Standardisez les variables, sinon l’unité la plus grande décide seule ; et le calcul, trop lourd au-delà de quelques milliers d’observations.", "Standardize the features, otherwise the largest unit alone decides; and the computation is too heavy beyond a few thousand observations.") },
      ]}
      know={[
        tr("Rien n’est tiré au hasard : le même jeu de données donne toujours le même arbre.", "Nothing is drawn at random: the same data always gives the same tree."),
        tr("Un grand saut de distance entre deux fusions signale une coupe naturelle.", "A big jump in distance between two merges signals a natural cut."),
      ]}
      see={[
        { to: "/k-means", name: "k-means" },
        { to: "/dbscan", name: "DBSCAN" },
        { to: "/melanges-gaussiens", name: tr("Mélanges gaussiens et EM", "Gaussian mixtures and EM") },
        { to: "/detection-de-regimes", name: tr("Détection de régimes", "Regime detection") },
      ]}
      source={tr("Au-delà des diapositives : la séance 6 d’Introduction to Machine Learning traite k-means, pas la classification hiérarchique ; elle mesure la même distance entre séries de rendements, qui ne dépend que de leur corrélation. Données simulées, calculs en JavaScript dans votre navigateur.",
        "Beyond the slides: session 6 of Introduction to Machine Learning covers k-means, not hierarchical clustering; it measures the same distance between return series, which depends only on their correlation. Simulated data, computed in JavaScript in your browser.")} />
  );
}

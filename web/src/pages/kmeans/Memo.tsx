import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of k-means, to revise from. */
export function KMeansMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("k-means range des points en k groupes, sans étiquette, en répétant deux gestes : affecter chaque point au centre le plus proche, déplacer chaque centre à la moyenne des siens.",
        "k-means sorts points into k groups, with no labels, by repeating two moves: assign each point to the nearest center, move each center to the mean of its points.")}
      formula={<>WCSS = Σ<sub>g</sub> Σ ‖x − µ<sub>g</sub>‖²</>}
      formulaNote={tr("Le critère à rendre petit : la somme, sur les groupes g, des carrés des distances entre chaque point et le centre µ de son groupe.", "The criterion to make small: the sum, over the groups g, of the squared distances between each point and the center µ of its group.")}
      use={[
        tr("On cherche des groupes dans des données sans cible.", "You are looking for groups in data with no target."),
        tr("Les groupes attendus sont ronds, de tailles voisines, dans une même unité.", "The expected groups are round, of similar sizes, in the same unit."),
        tr("On veut un premier découpage rapide, à affiner ensuite.", "You want a fast first split, to refine afterwards."),
      ]}
      pitfalls={[
        { name: tr("Un seul départ", "A single start"), text: tr("L’algorithme s’arrête sur un minimum local qui dépend du départ : lancez beaucoup de départs, gardez le meilleur.", "The algorithm stops at a local minimum that depends on the start: run many starts, keep the best.") },
        { name: tr("Des formes difficiles", "Difficult shapes"), text: tr("Bandes allongées, groupes de tailles très différentes, point isolé : la frontière à mi-chemin des centres se trompe.", "Elongated bands, groups of very different sizes, a stray point: the boundary halfway between the centers goes wrong.") },
        { name: tr("Des unités qui écrasent", "Units that crush"), text: tr("La variable aux grands nombres domine la distance : standardisez d’abord.", "The variable with large numbers dominates the distance: standardize first.") },
        { name: tr("Choisir k au critère", "Choosing k by the criterion"), text: tr("Il baisse toujours quand k grandit : cherchez un coude, et des groupes qui se racontent.", "It always goes down as k grows: look for an elbow, and for groups you can describe in words.") },
      ]}
      know={[
        tr("Chaque geste fait baisser le critère : l’algorithme s’arrête toujours.", "Each move lowers the criterion: the algorithm always stops."),
        tr("Pour des industries, des groupes évitent de croire qu’on diversifie en achetant dix titres qui bougent ensemble.", "For industries, groups keep you from believing you are diversifying by buying ten stocks that move together."),
      ]}
      see={[
        { to: "/detection-de-regimes", name: tr("Détection de régimes", "Regime detection") },
        { to: "/melanges-gaussiens", name: tr("Mélanges gaussiens et EM", "Gaussian mixtures and EM") },
        { to: "/mise-a-l-echelle", name: tr("Mise à l’échelle", "Feature scaling") },
        { to: "/classification-hierarchique", name: tr("Classification hiérarchique", "Hierarchical clustering") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 6. Données simulées, calculs en JavaScript dans votre navigateur.", "Source: Introduction to Machine Learning, session 6. Simulated data, computed in JavaScript in your browser.")} />
  );
}

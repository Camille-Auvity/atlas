import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of DBSCAN, to revise from. */
export function DbscanMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("DBSCAN voit un groupe comme une zone dense, de n’importe quelle forme. Un point est au cœur s’il compte assez de voisins dans son rayon ; le groupe se propage de point au cœur en point au cœur ; les points isolés restent du bruit.",
        "DBSCAN sees a group as a dense area, of any shape. A point is at the core if it has enough neighbors within its radius; the group spreads from core point to core point; isolated points stay noise.")}
      formula={<>N<sub>ε</sub>(p) = {"{"} q : d(p, q) ≤ ε {"}"} ; {tr("au cœur si", "at the core if")} |N<sub>ε</sub>(p)| ≥ minPts</>}
      formulaNote={tr("N est l’ensemble des voisins du point p dans un cercle de rayon ε, lui compris. Un point au bord n’a pas assez de voisins, mais un point au cœur est à sa portée ; sinon c’est du bruit.", "N is the set of neighbors of the point p within a circle of radius ε, itself included. A border point does not have enough neighbors, but a core point is within its reach; otherwise it is noise.")}
      use={[
        tr("Les groupes ont une forme quelconque (croissants, anneaux) et k-means les coupe mal.", "The groups have any shape (crescents, rings) and k-means cuts them badly."),
        tr("On ne connaît pas le nombre de groupes à l’avance : il sort de la propagation.", "You do not know the number of groups in advance: it comes out of the spreading."),
        tr("On veut repérer les observations isolées : le bruit est ici une réponse, pas un échec.", "You want to spot isolated observations: noise is here an answer, not a failure."),
      ]}
      pitfalls={[
        { name: tr("Le rayon", "The radius"), text: tr("Trop court, il brise les groupes et laisse tout en bruit ; trop long, il les soude en un seul. La courbe des distances au plus proche voisin suggère un rayon au coude.", "Too short, it breaks the groups and leaves everything as noise; too long, it fuses them into one. The curve of distances to the nearest neighbor suggests a radius at the elbow.") },
        { name: tr("Un seul rayon pour tous", "One radius for everyone"), text: tr("Des groupes de densités très différentes le mettent en échec : le groupe lâche devient du bruit, ou les groupes serrés se soudent.", "Groups of very different densities defeat it: the loose group becomes noise, or the tight groups fuse.") },
        { name: tr("Le bruit qui fait pont", "Noise that bridges"), text: tr("Avec trop peu de voisins exigés, des points perdus servent de relais et soudent deux groupes : montez minPts.", "With too few neighbors required, stray points act as relays and fuse two groups: raise minPts.") },
        { name: tr("Les distances", "The distances"), text: tr("Standardisez les variables, et méfiez-vous des données à très nombreuses colonnes, où tous les points finissent à peu près aussi loin les uns des autres.", "Standardize the features, and beware of data with a very large number of columns, where all the points end up about equally far from one another.") },
        { name: tr("Un point au bord", "A border point"), text: tr("À portée de deux groupes, il va au premier qui l’atteint : il peut changer de camp si l’on change l’ordre des données.", "Within reach of two groups, it goes to the first one that reaches it: it can switch sides if you change the order of the data.") },
      ]}
      know={[
        tr("Les points au cœur d’un groupe ne dépendent pas de l’ordre des données, ceux au bord, si.", "The core points of a group do not depend on the order of the data, the border ones do."),
        tr("DBSCAN ne prédit pas un nouveau point : on regarde s’il est à portée d’un point au cœur.", "DBSCAN does not predict a new point: you look at whether it is within reach of a core point."),
      ]}
      see={[
        { to: "/k-means", name: "k-means" },
        { to: "/classification-hierarchique", name: tr("Classification hiérarchique", "Hierarchical clustering") },
        { to: "/melanges-gaussiens", name: tr("Mélanges gaussiens et EM", "Gaussian mixtures and EM") },
        { to: "/detection-de-regimes", name: tr("Détection de régimes", "Regime detection") },
      ]}
      source={tr("Au-delà des diapositives : la séance 6 d’Introduction to Machine Learning traite k-means et les mélanges gaussiens, pas DBSCAN (Ester et autres, 1996). Données simulées, calculs en JavaScript dans votre navigateur.",
        "Beyond the slides: session 6 of Introduction to Machine Learning covers k-means and Gaussian mixtures, not DBSCAN (Ester and others, 1996). Simulated data, computed in JavaScript in your browser.")} />
  );
}

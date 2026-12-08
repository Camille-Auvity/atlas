import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of Gaussian mixtures and EM, to revise from. */
export function MixtureMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Un mélange gaussien décrit les données comme plusieurs lois normales : chaque composante a un poids, un centre et une forme. EM alterne deux étapes : donner à chaque point une part de chaque composante (E), refaire les composantes avec ces parts (M).",
        "A Gaussian mixture describes the data as several normal distributions: each component has a weight, a center and a shape. EM alternates two steps: give each point a share of each component (E), rebuild the components with those shares (M).")}
      formula={<>r<sub>ik</sub> = π<sub>k</sub> 𝒩(x<sub>i</sub>; µ<sub>k</sub>, Σ<sub>k</sub>) / Σ<sub>j</sub> π<sub>j</sub> 𝒩(x<sub>i</sub>; µ<sub>j</sub>, Σ<sub>j</sub>)</>}
      formulaNote={tr("Étape E : la part r d’une composante k dans un point i est son poids fois sa densité en ce point, divisés par la somme sur toutes les composantes. L’étape M refait poids, centre et covariance avec ces parts.", "E step: the share r of a component k in a point i is its weight times its density at that point, divided by the sum over all the components. The M step rebuilds weight, center and covariance with those shares.")}
      use={[
        tr("Les groupes se chevauchent, et un point entre deux groupes doit recevoir une part de chacun.", "The groups overlap, and a point between two groups should get a share of each."),
        tr("Les groupes ont des formes, des tailles et des poids différents : k-means, rond et tout ou rien, ne suffit pas.", "The groups have different shapes, sizes and weights: k-means, round and all-or-nothing, is not enough."),
        tr("On veut une probabilité d’appartenance, pas seulement une étiquette.", "You want a membership probability, not only a label."),
      ]}
      pitfalls={[
        { name: tr("Le sommet le plus proche", "The nearest peak"), text: tr("EM monte vers le sommet le plus proche de son départ : essayez plusieurs départs ou partez de k-means, et gardez le meilleur.", "EM climbs toward the peak nearest its start: try several starts or start from k-means, and keep the best.") },
        { name: tr("La vraisemblance seule", "The likelihood alone"), text: tr("Elle monte avec le nombre de composantes : BIC ou AIC retirent un prix par paramètre.", "It rises with the number of components: BIC or AIC charge a price per parameter.") },
        { name: tr("Une composante sur un point", "A component on a point"), text: tr("Sa variance tombe à zéro et la vraisemblance monte sans fin : gardez un plancher sous les variances, ni trop bas ni trop haut.", "Its variance falls to zero and the likelihood climbs without end: keep a floor under the variances, neither too low nor too high.") },
        { name: tr("Des composantes sans nom", "Nameless components"), text: tr("Les composantes 1, 2 et 3 d’un départ ne sont pas celles d’un autre : seules comptent les formes, pas les numéros.", "Components 1, 2 and 3 of one start are not those of another: only the shapes count, not the numbers.") },
        { name: tr("Des groupes non gaussiens", "Non-Gaussian groups"), text: tr("Un croissant ou un anneau reçoit plusieurs composantes : leur nombre ne dit plus le nombre de groupes.", "A crescent or a ring gets several components: their number no longer says the number of groups.") },
      ]}
      know={[
        tr("k-means est le cas limite : composantes rondes de même taille, parts tout ou rien.", "k-means is the limiting case: round components of the same size, all-or-nothing shares."),
        tr("La log-vraisemblance ne baisse jamais d’un tour à l’autre ; l’algorithme s’arrête quand elle ne monte plus.", "The log-likelihood never goes down from one round to the next; the algorithm stops when it no longer rises."),
      ]}
      see={[
        { to: "/k-means", name: "k-means" },
        { to: "/detection-de-regimes", name: tr("Détection de régimes", "Regime detection") },
        { to: "/dbscan", name: "DBSCAN" },
        { to: "/classification-hierarchique", name: tr("Classification hiérarchique", "Hierarchical clustering") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 6 : le modèle à deux régimes, dont les paramètres sont estimés par EM, et k-means. Les mélanges à deux dimensions, les parts, le choix du nombre de composantes par BIC, l’effondrement d’une composante et les défis vont au-delà des diapositives. Données simulées, calculs en JavaScript dans votre navigateur.",
        "Source: Introduction to Machine Learning, session 6: the two-regime model, whose parameters are estimated by EM, and k-means. The two-dimensional mixtures, the shares, the choice of the number of components by BIC, the collapse of a component and the challenges go beyond the slides. Simulated data, computed in JavaScript in your browser.")} />
  );
}

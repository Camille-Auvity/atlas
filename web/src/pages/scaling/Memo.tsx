import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of feature scaling, to revise from. */
export function ScalingMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Mettre à l’échelle, c’est écrire chaque colonne dans une mesure commune : on retire la moyenne et l’on divise par l’écart-type, calculés sur l’entraînement seul.",
        "Scaling means writing each column in a common measure: you subtract the mean and divide by the standard deviation, both computed on the training set alone.")}
      formula={<>z = (x − μ) / σ</>}
      formulaNote={tr("μ et σ : la moyenne et l’écart-type de la colonne, estimés sur l’entraînement. Un 0 est un client moyen, un 2 un client deux écarts-types au-dessus.", "μ and σ: the mean and standard deviation of the column, estimated on the training set. A 0 is an average client, a 2 a client two standard deviations above.")}
      use={[
        tr("La méthode compte des distances ou pèse la taille des coefficients : voisins, SVM, k-means, ACP, ridge, lasso, réseaux.", "The method counts distances or weighs the size of coefficients: neighbors, SVM, k-means, PCA, ridge, lasso, networks."),
        tr("Inutile pour les moindres carrés (leurs coefficients compensent l’unité) et pour les arbres (ils ne regardent que l’ordre).", "Unnecessary for least squares (their coefficients make up for the unit) and for trees (they look only at order)."),
      ]}
      pitfalls={[
        { name: tr("La fuite d’information", "Information leakage"), text: tr(<>Calculer μ et σ sur toutes les lignes avant de couper fait entrer le test dans le modèle. Enchaînez mise à l’échelle et modèle, pour que la première soit réapprise sur l’entraînement seul.</>, <>Computing μ and σ on all rows before splitting lets the test set into the model. Chain the scaling and the model, so that the first is relearned on the training set alone.</>) },
        { name: tr("Écrire les nouveaux cas avec leurs propres nombres", "Writing new cases with their own numbers"), text: tr("Ils s’écrivent avec les nombres de l’entraînement, même arrivés seuls : seul, un client est sa propre moyenne et devient ordinaire.", "They are written with the training numbers, even when they arrive alone: alone, a client is its own average and becomes ordinary.") },
        { name: tr("Croire que cela règle le client hors norme", "Believing it settles the outlier client"), text: tr("Centrer-réduire ne change pas la forme d’une colonne : une valeur extrême le reste. Une erreur de saisie se corrige ; une vraie valeur se garde, éventuellement rognée.", "Standardizing does not change the shape of a column: an extreme value stays one. A typing error is corrected; a true value is kept, possibly clipped.") },
        { name: tr("Entre 0 et 1, un piège à nouveaux cas", "Between 0 and 1, a trap for new cases"), text: tr("Un nouveau revenu plus haut que tous les anciens s’écrit au-delà de 1.", "A new income higher than all the old ones is written beyond 1.") },
      ]}
      know={[
        tr("Sensibles : voisins, SVM, k-means, ACP, ridge, lasso, réseaux. Indifférents : moindres carrés (prédictions), arbres et forêts.", "Sensitive: neighbors, SVM, k-means, PCA, ridge, lasso, networks. Indifferent: least squares (predictions), trees and forests."),
      ]}
      see={[
        { to: "/k-plus-proches-voisins", name: tr("k plus proches voisins", "k-nearest neighbors") },
        { to: "/ridge", name: tr("Ridge (L2)", "Ridge (L2)") },
        { to: "/train-test", name: tr("Train / test", "Train / test") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 1 (étapes 3a et 3b, fuite d’information), séance 3 pour ridge et lasso sur colonnes standardisées, séance 5 pour le réseau sur données brutes, séance 6 pour l’ACP et k-means. La mise entre 0 et 1, les clients simulés, la comparaison des quatre méthodes, les nouveaux clients et les trois défis vont au-delà des diapositives. Calculs en JavaScript dans votre navigateur.",
        "Source: Introduction to Machine Learning, session 1 (steps 3a and 3b, information leakage), session 3 for ridge and lasso on standardized columns, session 5 for the network on raw data, session 6 for PCA and k-means. Scaling between 0 and 1, the simulated clients, the comparison of the four methods, the new clients and the three challenges go beyond the slides. Computed in JavaScript in your browser.")} />
  );
}

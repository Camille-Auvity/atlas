import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of polynomials and splines, to revise from. */
export function SplinesMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Un polynôme ou une spline est une régression linéaire sur des colonnes bien choisies : le nombre de coefficients règle la souplesse de la courbe, et l’erreur sur des points neufs dit où s’arrêter.",
        "A polynomial or a spline is a linear regression on well-chosen columns: the number of coefficients sets how supple the curve is, and the error on fresh points says where to stop.")}
      formula={<>ŷ(x) = Σ<sub>j</sub> w<sub>j</sub> B<sub>j</sub>(x), B<sub>j</sub>(x) = x<sup>j</sup> ou (x − ξ<sub>k</sub>)³₊</>}
      formulaNote={tr("w : les coefficients, trouvés par moindres carrés comme pour une droite ; ξ : les nœuds, placés aux quantiles des x. Une spline naturelle est une droite au-delà de ses nœuds extrêmes.",
        "w: the coefficients, found by least squares as for a line; ξ: the knots, placed at the quantiles of x. A natural spline is a straight line beyond its outer knots.")}
      use={[
        tr("Suivre une relation courbe sans la deviner : la forme vient des données, le nombre de coefficients règle la souplesse.", "Follow a curved relationship without guessing it: the shape comes from the data, the number of coefficients sets the suppleness."),
        tr("Lisser une courbe de taux ou de volatilité, ou tracer l’effet non linéaire d’une variable sur une cible.", "Smooth a yield or volatility curve, or draw the nonlinear effect of a variable on a target."),
      ]}
      pitfalls={[
        { name: tr("Trop de coefficients", "Too many coefficients"), text: tr("L’erreur d’entraînement baisse toujours ; celle sur du neuf remonte. Un polynôme de haut degré finit par se tordre entre les points. On choisit le nombre de coefficients sur des points non vus.", "The training error always falls; the error on fresh points rises. A high-degree polynomial ends up twisting between the points. The number of coefficients is chosen on unseen points.") },
        { name: tr("Prolonger hors des données", "Extrapolating beyond the data"), text: tr("Au-delà des points, aucune courbe n’est fiable. Un polynôme s’envole ; une spline naturelle continue en droite, ce qui n’en fait pas une prévision.", "Beyond the points, no curve can be trusted. A polynomial flies off; a natural spline continues straight, which does not make it a forecast.") },
        { name: tr("Compter les nœuds au lieu des coefficients", "Counting knots instead of coefficients"), text: tr("Une spline cubique à K nœuds a K + 4 coefficients, une naturelle K. Pour comparer deux courbes, comparez leurs coefficients.", "A cubic spline with K knots has K + 4 coefficients, a natural one K. To compare two curves, compare their coefficients.") },
        { name: tr("Mal placer les nœuds", "Misplacing the knots"), text: tr("Des nœuds régulièrement espacés laissent des morceaux presque vides là où les points sont rares. On les place aux quantiles des x.", "Evenly spaced knots leave nearly empty pieces where points are scarce. They are placed at the quantiles of x.") },
      ]}
      know={[
        tr("Un polynôme à m coefficients est un cas particulier de celui à m + 1 : l’erreur d’entraînement ne peut que baisser.", "A polynomial with m coefficients is a special case of one with m + 1: the training error can only fall."),
        tr("Le modèle reste linéaire en ses coefficients : ce que la régression linéaire sait faire (erreurs types, pénalisation) s’applique.", "The model stays linear in its coefficients: what linear regression can do (standard errors, penalization) applies."),
      ]}
      see={[
        { to: "/regression-lineaire", name: tr("Régression linéaire", "Linear regression") },
        { to: "/biais-variance", name: tr("Biais et variance", "Bias and variance") },
        { to: "/validation-croisee", name: tr("Validation croisée", "Cross-validation") },
        { to: "/ridge", name: tr("Ridge (L2)", "Ridge (L2)") },
      ]}
      source={tr("Source : Hastie, Tibshirani et Friedman, The Elements of Statistical Learning, chapitre 5. Données simulées, calculs en JavaScript dans votre navigateur.", "Source: Hastie, Tibshirani and Friedman, The Elements of Statistical Learning, chapter 5. Simulated data, computed in JavaScript in your browser.")} />
  );
}

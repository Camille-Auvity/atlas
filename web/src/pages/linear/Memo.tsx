import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of linear regression, to revise from. */
export function LinearMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("La régression linéaire cherche la droite qui rend la moyenne des erreurs au carré la plus petite : une formule exacte, sans tâtonner.",
        "Linear regression looks for the line that makes the mean of the squared errors smallest: an exact formula, no trial and error.")}
      formula={<>β̂ = Cov(x, y) / Var(x), α̂ = ȳ − β̂ x̄</>}
      formulaNote={tr("β̂ : la pente estimée ; α̂ : la hauteur en zéro, choisie pour que la droite passe par le point moyen (x̄, ȳ). R² = 1 − somme des carrés des résidus / somme des carrés totale.",
        "β̂: the estimated slope; α̂: the height at zero, chosen so that the line goes through the mean point (x̄, ȳ). R² = 1 − sum of squared residuals / total sum of squares.")}
      use={[
        tr("Prévoir une grandeur continue à partir d’une ou de plusieurs variables, et lire l’effet de chacune par son coefficient.", "Predict a continuous quantity from one or more variables, and read the effect of each by its coefficient."),
        tr("Le modèle est linéaire en ses coefficients : x², un logarithme ou une interaction restent permis.", "The model is linear in its coefficients: x², a logarithm or an interaction are still allowed."),
      ]}
      pitfalls={[
        { name: tr("Un point aberrant", "An outlier"), text: tr("L’erreur est élevée au carré : un seul point loin des autres incline toute la droite. On le vérifie avant de le retirer ou de le garder.", "The error is squared: a single point far from the others tilts the whole line. Check it before removing or keeping it.") },
        { name: tr("Une relation qui n’est pas une droite", "A relationship that is not a line"), text: tr("R² peut valoir presque 0 alors que x détermine y : la droite ne voit pas une cloche. Regardez le nuage avant le chiffre.", "R² can be almost 0 while x determines y: the line does not see a bell. Look at the cloud before the figure.") },
        { name: tr("Deux séries qui montent ensemble", "Two series that rise together"), text: tr("Deux marches aléatoires indépendantes paraissent liées dans la majorité des cas. Sur des séries, régressez les variations plutôt que les niveaux.", "Two independent random walks look related in the majority of cases. On series, regress the changes rather than the levels.") },
        { name: tr("Des erreurs de variance inégale", "Errors of unequal variance"), text: tr("Les erreurs types classiques deviennent trop optimistes : l’intervalle à 95 % rate la vraie pente bien plus d’une fois sur vingt. Publiez celles de White, ou de Newey–West.", "Classical standard errors become too optimistic: the 95% interval misses the true slope far more than once in twenty. Report White’s, or Newey–West.") },
      ]}
      know={[
        tr("À l’optimum, les résidus ont une somme nulle et ne sont plus corrélés avec x.", "At the optimum, the residuals sum to zero and are no longer correlated with x."),
        tr("R² mesure la part des variations de y que la droite reproduit, pas la qualité du modèle.", "R² measures the share of the variation in y that the line reproduces, not how good the model is."),
      ]}
      see={[
        { to: "/regression", name: tr("Régression", "Regression") },
        { to: "/regression-logistique", name: tr("Régression logistique", "Logistic regression") },
        { to: "/descente-de-gradient", name: tr("Descente de gradient", "Gradient descent") },
        { to: "/fonctions-de-perte", name: tr("Fonctions de perte", "Loss functions") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 2. Données simulées, calculs en JavaScript dans votre navigateur.", "Source: Introduction to Machine Learning, session 2. Simulated data, computed in JavaScript in your browser.")} />
  );
}

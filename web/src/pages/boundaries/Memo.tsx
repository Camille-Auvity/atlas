import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the decision boundaries, to revise from. */
export function BoundariesMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Un classifieur découpe le plan : d’un côté « défaut », de l’autre « remboursé ». La frontière est la ligne où il hésite. Sa forme vient du modèle et des colonnes qu’il reçoit.",
        "A classifier cuts up the plane: “default” on one side, “repaid” on the other. The boundary is the line where it hesitates. Its shape comes from the model and the columns it receives.")}
      formula={<>p̂(x) = 50 %</>}
      formulaNote={tr("Pour une régression logistique, c’est la droite β₀ + β₁x₁ + β₂x₂ = 0. Un arbre trace des marches parallèles aux axes, une forêt des marches plus fines, des plus proches voisins une ligne dentelée, un SVM à noyau une courbe lisse, un réseau ReLU des morceaux droits.",
        "For a logistic regression, it is the line β₀ + β₁x₁ + β₂x₂ = 0. A tree draws steps parallel to the axes, a forest finer steps, nearest neighbors a jagged line, a kernel SVM a smooth curve, a ReLU network straight pieces.")}
      use={[
        tr("Choisir un modèle d’après la forme que la vraie frontière doit avoir.", "Choosing a model according to the shape the true boundary should have."),
        tr("Courber une régression avec des carrés, ou aider un arbre avec des colonnes tournées comme x₂ − x₁.", "Bending a regression with squares, or helping a tree with turned columns like x₂ − x₁."),
      ]}
      pitfalls={[
        { name: tr("Comparer les seules erreurs", "Comparing errors alone"), text: tr("Deux modèles à la même erreur peuvent juger plus d’une centaine de clients sur 2 000 différemment. Comparez aussi leurs réponses.", "Two models with the same error can judge more than a hundred clients out of 2,000 differently. Compare their answers too.") },
        { name: tr("Croire un modèle loin de ses données", "Trusting a model far from its data"), text: tr("Là où il n’a rien vu, il prolonge sa forme, sans rien pour la corriger. En finance : un régime de taux ou de volatilité jamais observé.", "Where it has seen nothing, it extends its shape, with nothing to correct it. In finance: a rate or volatility regime never observed.") },
        { name: tr("Oublier le seuil", "Forgetting the threshold"), text: tr("La frontière dessinée est à 50 %. Refuser dès 22 % en trace une autre.", "The boundary drawn is at 50%. Refusing from 22% draws another one.") },
        { name: tr("Oublier les dimensions", "Forgetting the dimensions"), text: tr("Avec deux variables on voit la frontière ; avec cinquante, on ne la voit plus, et les voisins ne sont plus proches.", "With two features you can see the boundary; with fifty, you no longer can, and the neighbors are no longer close.") },
      ]}
      know={[
        tr("Linéaire dans ses paramètres ne veut pas dire linéaire dans les variables : avec des carrés ou des produits, la frontière est droite pour les nouvelles colonnes et courbe sur le plan d’origine.", "Linear in its parameters does not mean linear in the features: with squares or products, the boundary is straight for the new columns and curved on the original plane."),
        tr("La vraie règle garde une erreur non nulle : les clients ont une part de hasard qu’aucun modèle ne peut prévoir.", "The true rule keeps a nonzero error: the clients have a share of chance that no model can predict."),
      ]}
      see={[
        { to: "/regression-logistique", name: tr("Régression logistique", "Logistic regression") },
        { to: "/k-plus-proches-voisins", name: tr("k plus proches voisins", "k-nearest neighbors") },
        { to: "/arbre-de-decision", name: tr("Arbre de décision", "Decision tree") },
        { to: "/foret-aleatoire", name: tr("Forêt aléatoire", "Random forest") },
        { to: "/svm", name: tr("Machine à vecteurs de support", "Support vector machine") },
        { to: "/reseau-de-neurones", name: tr("Réseau de neurones", "Neural network") },
      ]}
      source={tr("Introduction to Machine Learning, séance 1 (modèles paramétriques ou non, flexibilité), séance 2 (modèle linéaire dans ses paramètres, seuil de décision), séance 4 (rectangles, escalier, absence d’extrapolation), séance 5 (réseaux). Le SVM à noyau n’est que cité en séance 1. Les trois règles simulées, les comparaisons côte à côte, les colonnes tournées et les trois défis vont au-delà des diapositives. Calculs en JavaScript dans votre navigateur.",
        "Introduction to Machine Learning, session 1 (parametric or not, flexibility), session 2 (model linear in its parameters, decision threshold), session 4 (rectangles, staircase, no extrapolation), session 5 (networks). The kernel SVM is only mentioned in session 1. The three simulated rules, the side-by-side comparisons, the turned columns and the three challenges go beyond the slides. Computed in JavaScript in your browser.")} />
  );
}

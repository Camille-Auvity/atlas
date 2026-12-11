import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of gradient boosting, to revise from. */
export function GradientMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Le gradient boosting ajoute de petits arbres, chacun ajusté à l’opposé de la pente de la perte en chaque point. Pour la perte au carré, c’est le reste ; pour une autre perte, c’est autre chose, et c’est ce qui permet de se protéger des valeurs aberrantes ou de classer.",
        "Gradient boosting adds small trees, each fitted to the opposite of the slope of the loss at each point. For the squared loss, that is the residual; for another loss, it is something else, which lets you protect against wild values or classify.")}
      formula={<>F<sub>m</sub>(x) = F<sub>m−1</sub>(x) + η h<sub>m</sub>(x), h<sub>m</sub> ≈ g<sub>i</sub> = −∂L(y<sub>i</sub>, F)/∂F</>}
      formulaNote={tr("F est la prédiction, h l’arbre ajusté aux pentes g, η le pas. Chaque feuille est ensuite recalculée pour que la perte baisse le plus : une moyenne pour le carré, une médiane pour la perte absolue. En classement, la perte logistique donne g = y − p.",
        "F is the prediction, h the tree fitted to the slopes g, η the step. Each leaf is then recomputed so the loss falls as much as possible: a mean for the square, a median for the absolute loss. In classification, the logistic loss gives g = y − p.")}
      use={[
        tr("Des données tabulaires où l’on veut la meilleure précision, avec une perte adaptée au besoin (absolue pour des valeurs aberrantes, quantile pour un intervalle, logistique pour classer).", "Tabular data where you want the best accuracy, with a loss that fits the need (absolute for wild values, quantile for an interval, logistic for classification)."),
        tr("Quand un pas petit et beaucoup d’arbres sont abordables : on règle le nombre d’arbres sur des points de validation, avec un arrêt anticipé.", "When a small step and many trees are affordable: the number of trees is set on validation points, with early stopping."),
      ]}
      pitfalls={[
        { name: tr("Valeurs aberrantes et perte au carré", "Wild values and the squared loss"), text: tr("Chaque arbre apprend ces écarts comme les autres, et plus fort : un écart de 3 tire trois fois plus qu’un écart de 1. Passez à une perte absolue ou de Huber.", "Each tree learns these gaps like the others, and harder: a gap of 3 pulls three times as much as a gap of 1. Move to an absolute or Huber loss.") },
        { name: tr("Un petit pas, trop peu d’arbres", "A small step, too few trees"), text: tr("Diviser le pas par 10 demande environ 10 fois plus d’arbres. Avec trop peu, le modèle n’a fait qu’une part du chemin.", "Dividing the step by 10 takes about 10 times more trees. With too few, the model has covered only part of the way.") },
        { name: tr("Aucun arrêt", "No stop"), text: tr("Sans arrêt anticipé, les derniers arbres n’apprennent que le bruit. Arrêtez-vous quand la validation n’a plus progressé depuis quelques arbres, sans attendre trop : les arbres ajoutés en attendant sont gardés.", "Without early stopping, the last trees only learn the noise. Stop when validation has not improved for a few trees, without waiting too long: the trees added while waiting are kept.") },
        { name: tr("Juger sur la validation", "Judging on validation"), text: tr("Les points de validation servent à choisir le nombre d’arbres : ils ne peuvent plus juger le modèle. Gardez de nouveaux points pour cela.", "The validation points are used to choose the number of trees: they can no longer judge the model. Keep new points for that.") },
      ]}
      know={[
        tr("Les arbres se calculent à la suite : on ne peut pas les entraîner tous en parallèle, comme ceux d’une forêt.", "The trees are computed in a row: they cannot all be trained in parallel, like those of a forest."),
        tr("Tirer au hasard une part des points pour chaque arbre (gradient boosting stochastique) ajoute un frein de plus, utile quand les données sont nombreuses ; ici, avec 80 points, il ne change presque rien.", "Drawing a random share of the points for each tree (stochastic gradient boosting) adds one more brake, useful when data are plentiful; here, with 80 points, it changes almost nothing."),
        tr("Comme tout modèle fait d’arbres, il ne prolonge aucune tendance au-delà des données vues.", "Like any model made of trees, it extends no trend beyond the data it has seen."),
      ]}
      see={[
        { to: "/boosting", name: tr("Boosting", "Boosting") },
        { to: "/fonctions-de-perte", name: tr("Fonctions de perte", "Loss functions") },
        { to: "/regression-quantile", name: tr("Régression quantile", "Quantile regression") },
        { to: "/foret-aleatoire", name: tr("Forêt aléatoire", "Random forest") },
      ]}
      source={tr("Source : Friedman, « Greedy Function Approximation: A Gradient Boosting Machine », Annals of Statistics, 2001 ; Chen et Guestrin (2016) pour XGBoost. Points simulés, calculs en JavaScript dans votre navigateur.",
        "Source: Friedman, “Greedy Function Approximation: A Gradient Boosting Machine”, Annals of Statistics, 2001; Chen and Guestrin (2016) for XGBoost. Simulated points, computed in JavaScript in your browser.")} />
  );
}

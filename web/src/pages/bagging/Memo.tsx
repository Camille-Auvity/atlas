import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of bagging, to revise from. */
export function BaggingMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Le bagging apprend le même modèle sur des tirages avec remise de l’échantillon, puis fait la moyenne des réponses : la moyenne enlève de la variance, pas du biais.",
        "Bagging trains the same model on draws with replacement from the sample, then averages the answers: averaging removes variance, not bias.")}
      formula={tr(<>f(x) = (f₁(x) + … + f<sub>B</sub>(x)) / B, variance de la moyenne = ρσ² + (1 − ρ)σ²/B</>, <>f(x) = (f₁(x) + … + f<sub>B</sub>(x)) / B, variance of the average = ρσ² + (1 − ρ)σ²/B</>)}
      formulaNote={tr("Un tirage avec remise de n observations parmi n laisse de côté (1 − 1/n)ⁿ ≈ 37 % d’entre elles (1/e ≈ 0,368). Si les B modèles ont la même variance σ² et une corrélation ρ deux à deux, beaucoup de modèles enlèvent le second terme, jamais le premier.",
        "A draw with replacement of n observations out of n leaves out (1 − 1/n)ⁿ ≈ 37% of them (1/e ≈ 0.368). If the B models have the same variance σ² and a pairwise correlation ρ, many models remove the second term, never the first.")}
      use={[
        tr("Stabiliser un modèle très souple, comme un arbre assez profond, qui change beaucoup d’un échantillon à l’autre.", "Steady a very flexible model, like a fairly deep tree, that changes a lot from one sample to the next."),
        tr("Mesurer l’incertitude d’une statistique sans formule : l’écart des tirages (le bootstrap).", "Measure the uncertainty of a statistic without a formula: the spread of the draws (the bootstrap)."),
      ]}
      pitfalls={[
        { name: tr("Un modèle trop rigide", "A model that is too stiff"), text: tr("Une droite ou un arbre à une seule coupe reste à côté de la courbe, moyenné ou non : le biais ne bouge presque pas. Partez d’un modèle peu biaisé.", "A line or a one-split tree stays off the curve, averaged or not: the bias barely moves. Start from a model with little bias.") },
        { name: tr("Des copies du même arbre", "Copies of the same tree"), text: tr("Des tirages sans remise de tout l’échantillon contiennent les mêmes points : tous les arbres sont identiques et la moyenne ne vaut pas mieux qu’un seul.", "Draws without replacement of the whole sample hold the same points: all the trees are identical and the average is no better than one.") },
        { name: tr("Des observations qui se suivent", "Observations that follow one another"), text: tr("Tirées une à une, elles perdent leur lien et le bootstrap annonce une moyenne trop sûre. On tire des blocs, dont la longueur reste un choix.", "Drawn one by one, they lose their link and the bootstrap reports a mean that is too certain. You draw blocks, whose length remains a choice.") },
        { name: tr("Croire que la variance tombe à zéro", "Believing the variance falls to zero"), text: tr("Les tirages se recouvrent et les arbres se ressemblent : la variance de la moyenne garde le terme ρσ².", "The draws overlap and the trees look alike: the variance of the average keeps the term ρσ².") },
      ]}
      know={[
        tr("Les observations jamais tirées par un modèle le jugent comme des données neuves : c’est l’erreur hors du sac, vue sur la fiche Forêt aléatoire.", "The observations a model never drew judge it as new data: this is the out-of-bag error, seen in the Random forest entry."),
        tr("Une moyenne d’arbres reste une fonction en escalier : au-delà des points observés, elle demeure plate.", "An average of trees is still a step function: beyond the observed points, it stays flat."),
      ]}
      see={[
        { to: "/biais-variance", name: tr("Biais et variance", "Bias and variance") },
        { to: "/arbre-de-decision", name: tr("Arbre de décision", "Decision tree") },
        { to: "/foret-aleatoire", name: tr("Forêt aléatoire", "Random forest") },
        { to: "/boosting", name: tr("Boosting", "Boosting") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 4 : le bootstrap, le bagging, la variance d’une moyenne d’arbres corrélés, les observations hors du sac, et les deux mises en garde sur les séries mensuelles et la régression linéaire. Le bootstrap est dû à Efron, 1979. La date du bagging, proposé par Breiman, en 1996, la mesure du biais et de la variance sur 200 échantillons, le tirage sans remise, le choix de la longueur des blocs et les trois défis vont au-delà des diapositives. Clients, points et mois simulés pour la fiche, calculés dans votre navigateur.",
        "Source: Introduction to Machine Learning, session 4: the bootstrap, bagging, the variance of an average of correlated trees, out-of-bag observations, and the two warnings on monthly series and linear regression. The bootstrap is due to Efron, 1979. The date of bagging, proposed by Breiman, in 1996, the measure of bias and variance over 200 samples, drawing without replacement, the choice of block length and the three challenges go beyond the slides. Clients, points and months are simulated for the entry and computed in your browser.")} />
  );
}

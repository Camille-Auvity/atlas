import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the random forest, to revise from. */
export function ForestMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Une forêt aléatoire fait la moyenne d’arbres profonds, chacun appris sur un tirage avec remise et avec quelques variables tirées au sort à chaque coupe : la moyenne enlève de la variance, et le tirage des variables rend les arbres moins semblables.",
        "A random forest averages deep trees, each trained on a draw with replacement and with a few features drawn at random at each cut: averaging removes variance, and the draw of features makes the trees less alike.")}
      formula={<>Var = ρσ² + (1 − ρ)σ² / B</>}
      formulaNote={tr("Pour B arbres de même variance σ² et de corrélation ρ deux à deux. Plus d’arbres enlèvent le second terme, jamais le premier : seul un tirage de variables qui diminue ρ fait baisser le plancher. Un client est absent d’environ 37 % des tirages, (1 − 1/n)ⁿ.",
        "For B trees with the same variance σ² and a pairwise correlation ρ. More trees remove the second term, never the first: only a draw of features that lowers ρ brings the floor down. A client is missing from about 37% of the draws, (1 − 1/n)ⁿ.")}
      use={[
        tr("Un bon modèle de départ pour des données tabulaires : peu de réglages, sans standardiser, avec des interactions et des seuils gratuits.", "A good starting model for tabular data: few settings, no standardizing, with interactions and thresholds for free."),
        tr("Estimer son erreur sans jeu de test, avec les points que chaque arbre n’a pas vus : l’erreur hors du sac.", "Estimate its error without a test set, with the points each tree has not seen: the out-of-bag error."),
        tr("Classer les colonnes par importance, à condition de la mesurer par permutation, sur du neuf.", "Rank the columns by importance, provided it is measured by permutation, on new data."),
      ]}
      pitfalls={[
        { name: tr("Noter sur l’entraînement", "Scoring on the training set"), text: tr("Chaque point a été appris par la plupart des arbres : l’erreur d’entraînement tombe à presque zéro et ne dit rien. Utilisez l’erreur hors du sac ou un jeu de test.", "Every point was learned by most of the trees: the training error falls to almost zero and says nothing. Use the out-of-bag error or a test set.") },
        { name: tr("Garder toutes les variables à chaque coupe", "Keeping every feature at each cut"), text: tr("C’est du bagging : les arbres se ressemblent, la corrélation ρ reste haute et le plancher ρσ² aussi.", "This is bagging: the trees look alike, the correlation ρ stays high and so does the floor ρσ².") },
        { name: tr("Croire l’importance par impureté", "Trusting impurity importance"), text: tr("Mesurée sur l’entraînement, elle donne du poids à des colonnes de pur hasard. La permutation, sur du neuf, les ignore.", "Measured on the training set, it gives weight to columns of pure noise. Permutation, on new data, ignores them.") },
        { name: tr("Des observations qui se suivent", "Observations that follow one another"), text: tr("Le tirage avec remise brise leur lien : sur des rendements mensuels, on rééchantillonne des blocs.", "Drawing with replacement breaks their link: on monthly returns, you resample blocks.") },
      ]}
      know={[
        tr("Ajouter des arbres ne fait pas sur-apprendre : l’erreur baisse puis se stabilise.", "Adding trees does not overfit: the error falls then levels off."),
        tr("Une forêt est une moyenne d’arbres, donc une fonction en escalier fine : elle ne prolonge pas une tendance au-delà des points observés.", "A forest is an average of trees, hence a fine step function: it does not extend a trend beyond the observed points."),
        tr("Une forêt est moins lisible qu’un arbre seul : on en lit les importances, pas les questions.", "A forest is harder to read than a single tree: you read its importances, not its questions."),
      ]}
      see={[
        { to: "/arbre-de-decision", name: tr("Arbre de décision", "Decision tree") },
        { to: "/bagging", name: tr("Bagging", "Bagging") },
        { to: "/boosting", name: tr("Boosting", "Boosting") },
        { to: "/biais-variance", name: tr("Biais et variance", "Bias and variance") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 4. Clients simulés, arbres entraînés en JavaScript dans votre navigateur.",
        "Source: Introduction to Machine Learning, session 4. Simulated clients, trees trained in JavaScript in your browser.")} />
  );
}

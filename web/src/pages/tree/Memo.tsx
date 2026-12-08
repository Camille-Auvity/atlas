import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the decision tree, to revise from. */
export function TreeMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Un arbre de décision pose une suite de questions oui ou non, chacune choisie pour mélanger le moins possible les deux issues, et découpe ainsi le plan en rectangles.",
        "A decision tree asks a series of yes-or-no questions, each chosen to mix the two outcomes as little as possible, and so cuts the plane into rectangles.")}
      formula={tr(<>G = 2p(1 − p), coupe retenue : min (n<sub>1</sub>/n) G<sub>1</sub> + (n<sub>2</sub>/n) G<sub>2</sub></>, <>G = 2p(1 − p), split kept: min (n<sub>1</sub>/n) G<sub>1</sub> + (n<sub>2</sub>/n) G<sub>2</sub></>)}
      formulaNote={tr("G est l’impureté d’un nœud, avec p la part de défauts : 0 pour un nœud pur, 0,5 au pire. À chaque nœud, CART essaie toutes les variables et tous les seuils et garde la coupe qui baisse le plus l’impureté pondérée.",
        "G is the impurity of a node, with p the share of defaults: 0 for a pure node, 0.5 at worst. At each node, CART tries every feature and every threshold and keeps the split that lowers the weighted impurity the most.")}
      use={[
        tr("Expliquer une décision par une suite de questions simples, lisibles sur un schéma.", "Explain a decision by a series of simple questions, readable on a diagram."),
        tr("Capter sans effort des seuils et des interactions entre variables, sans standardiser : multiplier une variable par 10 ne change pas l’arbre.", "Pick up thresholds and interactions between features without effort and without standardizing: multiplying a feature by 10 does not change the tree."),
      ]}
      pitfalls={[
        { name: tr("Un arbre trop profond", "A tree that is too deep"), text: tr("Il apprend le bruit de l’échantillon : erreur d’entraînement proche de 0 %, mais plus d’erreurs sur du neuf. On l’élague, avec la profondeur ou α choisis par validation croisée, jamais sur le test.", "It learns the noise of the sample: training error close to 0%, but more errors on new data. It is pruned, with the depth or α chosen by cross-validation, never on the test set.") },
        { name: tr("Interpréter un arbre isolé", "Reading too much into a single tree"), text: tr("La première question reste la même, mais son seuil, et surtout les suivantes, changent d’un échantillon à l’autre.", "The first question stays the same, but its threshold, and above all the following ones, change from one sample to the next.") },
        { name: tr("Une frontière oblique", "A slanted boundary"), text: tr("Elle devient un escalier de rectangles : une régression logistique la décrit en trois coefficients.", "It becomes a staircase of rectangles: a logistic regression describes it with three coefficients.") },
        { name: tr("Croire qu’il trouve le meilleur arbre", "Believing it finds the best tree"), text: tr("Il choisit la meilleure question à chaque nœud et ne revient jamais sur un choix : un bon arbre, pas forcément le meilleur.", "It picks the best question at each node and never goes back on a choice: a good tree, not necessarily the best one.") },
      ]}
      know={[
        tr("Un arbre n’extrapole pas : hors de la zone des données, il répond comme sa dernière feuille.", "A tree does not extrapolate: outside the area of the data, it answers like its nearest leaf."),
        tr("Plusieurs arbres moyennés (bagging, forêt aléatoire) réduisent cette instabilité.", "Several averaged trees (bagging, random forest) reduce this instability."),
      ]}
      see={[
        { to: "/biais-variance", name: tr("Biais et variance", "Bias and variance") },
        { to: "/validation-croisee", name: tr("Validation croisée", "Cross-validation") },
        { to: "/regression-logistique", name: tr("Régression logistique", "Logistic regression") },
        { to: "/bagging", name: tr("Bagging", "Bagging") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 4. Clients simulés, calculs en JavaScript dans votre navigateur.", "Source: Introduction to Machine Learning, session 4. Simulated clients, computed in JavaScript in your browser.")} />
  );
}

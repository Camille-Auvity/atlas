import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the confusion matrix, to revise from. */
export function ConfusionMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("La matrice de confusion croise ce qui s’est passé, en ligne, et ce que le modèle a répondu, en colonne : les bonnes réponses sont sur la diagonale, les erreurs ailleurs.",
        "The confusion matrix crosses what happened, in rows, with what the model answered, in columns: the right answers are on the diagonal, the errors elsewhere.")}
      formula={tr(<>rappel = VP / (VP + FN), précision = VP / (VP + FP), exactitude = (VP + VN) / n</>, <>recall = TP / (TP + FN), precision = TP / (TP + FP), accuracy = (TP + TN) / n</>)}
      formulaNote={tr("VP, FN, FP, VN : vrais positifs, faux négatifs, faux positifs, vrais négatifs. Le rappel se lit sur une ligne, la précision sur une colonne, l’exactitude sur tout le tableau.",
        "TP, FN, FP, TN: true positives, false negatives, false positives, true negatives. Recall reads along a row, precision along a column, accuracy over the whole table.")}
      use={[
        tr("Voir quelles erreurs un modèle fait, en quel nombre et au détriment de quelle classe, là où un total de bonnes réponses les cache.", "See which errors a model makes, how many, and at the expense of which class, where a total of right answers hides them."),
        tr("Avec plus de deux classes, mettre une classe seule contre les autres pour retrouver ses quatre cases.", "With more than two classes, set one class alone against the others to recover its four cells."),
      ]}
      pitfalls={[
        { name: tr("Lire dans le mauvais sens", "Reading the wrong way"), text: tr("En ligne, on part de ce qui s’est passé (rappel) ; en colonne, de la réponse (précision). Dites toujours dans quel sens vous lisez.", "By row, you start from what happened (recall); by column, from the answer (precision). Always say which way you are reading.") },
        { name: tr("L’ordre des cases", "The order of the cells"), text: tr("scikit-learn met la réalité en lignes, la réponse en colonnes, et range les classes dans l’ordre 0 puis 1 : sa première case compte les vrais négatifs. Vérifiez un total que vous connaissez.", "scikit-learn puts the truth in rows, the answer in columns, and orders the classes 0 then 1: its first cell counts the true negatives. Check a total you know.") },
        { name: tr("La couleur des cases", "The color of the cells"), text: tr("Colorée par nombre de cas, la matrice attire l’œil sur les classes les plus fréquentes ; colorée en part de sa ligne, elle montre le risque qu’un cas d’une classe soit mal lu.", "Colored by number of cases, the matrix draws the eye to the most frequent classes; colored by share of its row, it shows the risk that a case of a class is misread.") },
        { name: tr("Un seul seuil pour tous", "One threshold for everyone"), text: tr("Un seul seuil, ou une seule moyenne, peut laisser à un groupe l’essentiel d’une erreur : regardez la matrice groupe par groupe.", "A single threshold, or a single average, can leave one group with most of an error: read the matrix group by group.") },
      ]}
      know={[
        tr("Un modèle qui ne refuse jamais peut avoir une meilleure exactitude qu’un modèle utile : comparez-la à cette réponse.", "A model that never refuses can have better accuracy than a useful model: compare it with that answer."),
        tr("Le seuil change la matrice : choisissez-le d’après le coût de chaque erreur.", "The threshold changes the matrix: choose it from the cost of each error."),
      ]}
      see={[
        { to: "/precision-rappel", name: tr("Précision, rappel et F1", "Precision, recall and F1") },
        { to: "/courbe-roc", name: tr("Courbe ROC et AUC", "ROC curve and AUC") },
        { to: "/regression-logistique", name: tr("Régression logistique", "Logistic regression") },
        { to: "/chiffre-dessine", name: tr("Reconnaître un chiffre", "Recognizing a digit") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 5, partie G, pour la matrice de confusion et ses taux ; séance 2 pour le choix du seuil et l’audit par groupe. La matrice à dix classes, le modèle à l’image moyenne, l’ordre des cases de scikit-learn, les clients simulés et les trois défis vont au-delà des diapositives. Chiffres manuscrits : MNIST (LeCun et Cortes, licence CC BY-SA 3.0). Calculs en JavaScript dans votre navigateur.",
        "Source: Introduction to Machine Learning, session 5, part G, for the confusion matrix and its rates; session 2 for the choice of the threshold and the audit by group. The ten-class matrix, the average-image model, scikit-learn’s cell order, the simulated clients and the three challenges go beyond the slides. Handwritten digits: MNIST (LeCun and Cortes, CC BY-SA 3.0 license). Computed in JavaScript in your browser.")} />
  );
}

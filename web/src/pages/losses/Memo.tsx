import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of loss functions, to revise from. */
export function LossesMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("La perte dit ce que coûte une erreur ; apprendre, c’est chercher les réglages qui la rendent la plus petite en moyenne. Changer la perte, c’est changer le modèle choisi.",
        "The loss says what an error costs; learning means looking for the settings that make it smallest on average. Changing the loss changes the model chosen.")}
      formula={<>R = (1/n) Σ L(y, ŷ)</>}
      formulaNote={tr("Le risque empirique : la moyenne de la perte sur les observations. Au carré, L = (y − ŷ)² vise la moyenne ; en valeur absolue, L = |y − ŷ| vise la médiane ; Huber fait le pont. Pour classer, tout se lit sur la marge m = y · s.", "The empirical risk: the average of the loss over the observations. Squared, L = (y − ŷ)² aims for the mean; absolute, L = |y − ŷ| aims for the median; Huber bridges the two. For classification, everything reads off the margin m = y · s.")}
      use={[
        tr("Au carré pour une réponse chiffrée sans valeurs aberrantes ; absolue ou Huber s’il y en a.", "Squared for a numeric answer with no outliers; absolute or Huber if there are some."),
        tr("Entropie croisée pour des probabilités sur deux classes ; charnière si seule la frontière compte (SVM).", "Cross-entropy for probabilities on two classes; hinge if only the boundary matters (SVM)."),
        tr("0/1, le taux d’erreur, pour juger à la fin : on ne peut pas le descendre.", "0/1, the error rate, to judge at the end: you cannot descend it."),
      ]}
      pitfalls={[
        { name: tr("Un point loin des autres", "A point far from the others"), text: tr("Au carré, il fait tourner la droite ; en valeur absolue ou avec Huber, presque pas. Mais un point isolé en x peut encore l’emporter.", "With squared loss, it turns the line; with absolute loss or Huber, hardly at all. But a point isolated in x can still drag it away.") },
        { name: tr("Le carré sur les points très bien classés", "Squared on well-classified points"), text: tr("Il leur demande encore quelque chose, et ces points tirent la frontière. La logistique et la charnière ne leur demandent presque rien.", "It still asks something of them, and these points pull the boundary. Logistic and hinge ask almost nothing of them.") },
        { name: tr("Le carré derrière une sigmoïde", "Squared behind a sigmoid"), text: tr("Sûr et faux, sa pente est presque nulle : le modèle ne se corrige plus. L’entropie croisée garde une pente forte.", "Sure and wrong, its slope is almost zero: the model no longer corrects itself. Cross-entropy keeps a steep slope.") },
        { name: tr("Comparer deux pertes par leurs valeurs", "Comparing two losses by their values"), text: tr("Les nombres ne se comparent pas : pour départager deux modèles, mesurez-les avec la même perte.", "The numbers cannot be compared: to choose between two models, measure them with the same loss.") },
      ]}
      know={[
        tr("L’entropie croisée n’a pas de plafond : une seule réponse sûre et fausse peut peser plus que toutes les autres.", "Cross-entropy has no ceiling: a single answer that is confident and wrong can weigh more than all the others."),
      ]}
      see={[
        { to: "/regression-lineaire", name: tr("Régression linéaire", "Linear regression") },
        { to: "/svm", name: tr("Machine à vecteurs de support", "Support vector machine") },
        { to: "/neurone", name: tr("Un neurone seul", "A single neuron") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séances 1 (la perte et le risque empirique) et 2 (moindres carrés, vraisemblance), puis séance 5 (sigmoïde et log-loss). La perte absolue, celle de Huber, la marge et ses pertes 0/1, charnière et au carré, la comparaison des pentes et les trois défis vont au-delà des diapositives. Points choisis pour la fiche, calculs en JavaScript dans votre navigateur.",
        "Source: Introduction to Machine Learning, sessions 1 (the loss and the empirical risk) and 2 (least squares, likelihood), then session 5 (sigmoid and log-loss). The absolute loss, the Huber loss, the margin and its 0/1, hinge and squared losses, the comparison of slopes and the three challenges go beyond the slides. Points chosen for the entry, computed in JavaScript in your browser.")} />
  );
}

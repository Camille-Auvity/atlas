import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of precision, recall and F1, to revise from. */
export function PrecisionMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("La précision dit si les refus sont justifiés ; le rappel dit combien de défauts sont attrapés ; le F1 résume les deux par leur moyenne harmonique.",
        "Precision says whether the refusals are justified; recall says how many defaults are caught; the F1 sums up both by their harmonic mean.")}
      formula={tr(<>précision = VP / (VP + FP), rappel = VP / (VP + FN), F1 = 2 P R / (P + R)</>, <>precision = TP / (TP + FP), recall = TP / (TP + FN), F1 = 2 P R / (P + R)</>)}
      formulaNote={tr("Le F1 peut aussi s’écrire 2 VP / (2 VP + FP + FN) : les vrais négatifs n’y entrent pas. Il reste tiré vers la plus faible des deux valeurs.", "The F1 can also be written 2 TP / (2 TP + FP + FN): the true negatives do not enter it. It stays pulled toward the weaker of the two values.")}
      use={[
        tr("Évaluer un modèle quand l’événement est rare : l’exactitude y est trompeuse, car tout accepter donne déjà un bon score.", "Evaluate a model when the event is rare: accuracy is misleading there, since accepting everything already gives a good score."),
        tr("Choisir un seuil : baisser le seuil augmente le rappel et fait en général baisser la précision.", "Choose a threshold: lowering it raises recall and usually lowers precision."),
      ]}
      pitfalls={[
        { name: tr("Se fier à l’exactitude", "Trusting accuracy"), text: tr("Un modèle qui ne détecte presque aucun défaut peut afficher une exactitude flatteuse. Regardez le rappel.", "A model that detects almost no defaults can show a flattering accuracy. Look at recall.") },
        { name: tr("Une précision mesurée sur un test rééquilibré", "A precision measured on a rebalanced test"), text: tr("La précision dépend de la part des défauts, pas le rappel ni le taux de faux positifs : mesurez-la sur un test à la proportion réelle.", "Precision depends on the share of defaults, recall and the false positive rate do not: measure it on a test with the real proportion.") },
        { name: tr("Croire le F1 neutre", "Believing the F1 neutral"), text: tr("Il pèse précision et rappel de la même façon : si une erreur coûte plus cher que l’autre, choisissez le seuil d’après le coût plutôt que d’après le F1.", "It weighs precision and recall the same way: if one error costs more than the other, choose the threshold from the cost rather than from the F1.") },
        { name: tr("Le F1 ignore les vrais négatifs", "The F1 ignores true negatives"), text: tr("Ajouter des bons clients faciles ne le change pas : il ne dit rien de la façon dont les bons clients sont traités.", "Adding easy good clients does not change it: it says nothing of how good clients are treated.") },
      ]}
      know={[
        tr("Précision : parmi les clients refusés, la part qui fait vraiment défaut. Rappel : parmi les défauts, la part détectée.", "Precision: among the clients refused, the share that really default. Recall: among the defaults, the share detected."),
        tr("La règle de Bayes redonne la précision depuis le rappel, le taux de faux positifs et la part des défauts.", "Bayes’ rule gives the precision back from the recall, the false positive rate and the share of defaults."),
      ]}
      see={[
        { to: "/matrice-de-confusion", name: tr("Matrice de confusion", "Confusion matrix") },
        { to: "/courbe-roc", name: tr("Courbe ROC et AUC", "ROC curve and AUC") },
        { to: "/regression-logistique", name: tr("Régression logistique", "Logistic regression") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 5, partie G, pour la matrice de confusion, la précision et le rappel ; le F1 et l’effet de la rareté prolongent le cours. Clients simulés, ce ne sont pas les données de crédit du cours. Calculs en JavaScript dans votre navigateur.",
        "Source: Introduction to Machine Learning, session 5, part G, for the confusion matrix, precision and recall; the F1 and the effect of rarity extend the course. Simulated clients, not the course’s credit data. Computed in JavaScript in your browser.")} />
  );
}

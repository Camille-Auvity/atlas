import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the ROC curve and the AUC, to revise from. */
export function RocMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("La courbe ROC trace, pour tous les seuils, les défauts détectés contre les bons clients refusés ; l’AUC, l’aire sous la courbe, juge le classement du modèle sans tenir compte des coûts.",
        "The ROC curve plots, for every threshold, the defaults caught against the good clients turned away; the AUC, the area under the curve, judges the model’s ranking without regard to the costs.")}
      formula={tr(<>AUC = P(score d’un défaut &gt; score d’un bon client), seuil = cFP / (cFP + cFN)</>, <>AUC = P(score of a default &gt; score of a good client), threshold = cFP / (cFP + cFN)</>)}
      formulaNote={tr("L’AUC vaut 0,5 pour un classement au hasard et 1 pour un classement parfait. Un client de probabilité p est refusé quand p dépasse le seuil des coûts : on ne le lit pas sur la courbe.", "The AUC is 0.5 for a random ranking and 1 for a perfect one. A client of probability p is turned away when p exceeds the cost threshold: it is not read off the curve.")}
      use={[
        tr("Comparer des modèles sans choisir de seuil : l’AUC juge le classement, quel que soit le seuil.", "Compare models without choosing a threshold: the AUC judges the ranking, whatever the threshold."),
        tr("Choisir un compromis : chaque point de la courbe est un seuil, avec son taux de défauts détectés et de bons clients refusés.", "Choose a trade-off: each point of the curve is a threshold, with its rate of defaults caught and good clients turned away."),
      ]}
      pitfalls={[
        { name: tr("Un AUC de 1,000", "An AUC of 1.000"), text: tr("Il vient presque toujours d’une fuite : une variable connue seulement après coup, ou des données d’entraînement mélangées au test.", "It almost always comes from a leak: a feature known only afterwards, or training data mixed into the test.") },
        { name: tr("Un AUC sur un petit test", "An AUC on a small test"), text: tr("Il change de plusieurs centièmes d’un échantillon à l’autre : rapportez-le avec sa dispersion, sur l’échantillon de test seulement.", "It changes by several hundredths from one sample to the next: report it with its spread, on the test sample only.") },
        { name: tr("Choisir le seuil par habitude", "Choosing the threshold out of habit"), text: tr("0,5 n’est pas le seuil des coûts : l’AUC ne dit rien du seuil à retenir.", "0.5 is not the cost threshold: the AUC says nothing about the threshold to keep.") },
        { name: tr("Événement très rare", "A very rare event"), text: tr("Les bons clients sont si nombreux que quelques refus de plus changent peu le taux de faux positifs : l’AUC paraît flatteuse. Regardez aussi la précision.", "Good clients are so numerous that a few more refusals change the false positive rate little: the AUC looks flattering. Look at the precision as well.") },
      ]}
      know={[
        tr("Un AUC sous 0,5 signale un classement à l’envers : inverser les scores le ramène au-dessus.", "An AUC below 0.5 signals an upside-down ranking: reversing the scores brings it above."),
        tr("Deux calculs de l’AUC donnent le même nombre : l’aire sous la courbe, et la part des paires (défaut, bon client) bien classées.", "Two ways to compute the AUC give the same number: the area under the curve, and the share of (default, good client) pairs ranked correctly."),
      ]}
      see={[
        { to: "/matrice-de-confusion", name: tr("Matrice de confusion", "Confusion matrix") },
        { to: "/precision-rappel", name: tr("Précision, rappel et F1", "Precision, recall and F1") },
        { to: "/regression-logistique", name: tr("Régression logistique", "Logistic regression") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 5, partie G. Clients simulés (un score de risque décalé pour les défauts, transformé en probabilité par une régression logistique), ce ne sont pas les données de crédit du cours. Calculs en JavaScript dans votre navigateur.",
        "Source: Introduction to Machine Learning, session 5, part G. Simulated clients (a risk score shifted for the defaults, turned into a probability by a logistic regression), not the course’s credit data. Computed in JavaScript in your browser.")} />
  );
}

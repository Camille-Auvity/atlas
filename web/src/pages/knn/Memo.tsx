import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the k nearest neighbours, to revise from. */
export function KnnMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Un cas nouveau reçoit ce qu’ont reçu les k cas passés qui lui ressemblent le plus. Aucun paramètre n’est estimé : tout repose sur ce que « proche » veut dire, et sur k.",
        "A new case receives what the k past cases most like it received. No parameter is estimated: everything rests on what “close” means, and on k.")}
      formula={<>p̂(x) = (1/k) Σ yᵢ</>}
      formulaNote={tr("La somme porte sur les k anciens cas les plus proches de x pour la distance euclidienne ; yᵢ vaut 1 pour un défaut. On classe « défaut » si p̂ dépasse 50 %. Pour prédire un nombre, on moyenne leurs valeurs.",
        "The sum runs over the k past cases closest to x for the Euclidean distance; yᵢ is 1 for a default. We class “default” if p̂ exceeds 50%. To predict a number, we average their values.")}
      use={[
        tr("Une première réponse sans hypothèse sur la forme des données, quand il y a peu de colonnes et assez de cas.", "A first answer with no assumption on the shape of the data, when there are few columns and enough cases."),
        tr("Un point de comparaison honnête : un modèle plus savant doit faire mieux que les voisins.", "An honest point of comparison: a cleverer model should do better than the neighbors."),
      ]}
      pitfalls={[
        { name: tr("Un k trop petit ou trop grand", "A k too small or too large"), text: tr("k = 1 recopie le bruit : zéro erreur à l’entraînement, mais beaucoup sur du neuf. Un k énorme tend vers la classe majoritaire. Choisissez k par validation croisée, impair pour éviter les égalités.", "k = 1 copies the noise: zero error on training, but a lot on new data. A huge k drifts toward the majority class. Choose k by cross-validation, odd to avoid ties.") },
        { name: tr("Des unités qui écrasent", "Units that swamp"), text: tr("Une colonne en grandes unités décide seule de la distance. Standardisez, avec les moyennes et écarts-types de l’entraînement.", "A column in large units decides the distance alone. Standardize, with the means and standard deviations of the training set.") },
        { name: tr("Trop de colonnes", "Too many columns"), text: tr("Des colonnes sans rapport éloignent les voisins : « proche » ne veut plus rien dire. C’est la malédiction de la dimension.", "Unrelated columns push the neighbors away: “close” no longer means anything. This is the curse of dimensionality.") },
        { name: tr("Mélanger le temps", "Shuffling time"), text: tr("Sur une série dans le temps, un test tiré au hasard est entouré de mois presque identiques : le R² est trop beau. Testez sur les derniers mois.", "On a series over time, a randomly drawn test is surrounded by almost identical months: the R² is too good. Test on the last months.") },
      ]}
      know={[
        tr("Il n’y a pas d’entraînement, mais il faut garder tous les anciens cas et les parcourir à chaque nouvelle question.", "There is no training, but you must keep all the past cases and scan them at every new question."),
        tr("Les voisins ne dépassent jamais les niveaux déjà vus : ils ne prolongent aucune tendance.", "The neighbors never go beyond the levels already seen: they extend no trend."),
      ]}
      see={[
        { to: "/validation-croisee", name: tr("Validation croisée", "Cross-validation") },
        { to: "/mise-a-l-echelle", name: tr("Mise à l’échelle des variables", "Feature scaling") },
        { to: "/frontieres-de-decision", name: tr("Frontières de décision", "Decision boundaries") },
        { to: "/train-test", name: tr("Train / test", "Train / test") },
      ]}
      source={tr("Introduction to Machine Learning : la méthode sans paramètres (séance 1), la standardisation des méthodes à distance, la malédiction de la dimension et le test chronologique. Clients et historique simulés, calculs en JavaScript dans votre navigateur.",
        "Introduction to Machine Learning: the method with no parameters (session 1), the standardization of distance-based methods, the curse of dimensionality and the chronological test. Simulated clients and history, computed in JavaScript in your browser.")} />
  );
}

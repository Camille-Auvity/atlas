import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of categorical encoding, to revise from. */
export function EncodingMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Un modèle ne lit que des nombres : une catégorie s’écrit en nombres, et la façon de l’écrire décide de ce que le modèle peut dire.",
        "A model reads only numbers: a category is written in numbers, and how you write it decides what the model can say.")}
      formula={tr(<>ŷ = β<sub>0</sub> + β<sub>quartier</sub></>, <>ŷ = β<sub>0</sub> + β<sub>neighborhood</sub></>)}
      formulaNote={tr("Avec une constante β₀ et une colonne par quartier sauf un : β₀ est le prix du quartier laissé de côté, et chaque β l’écart avec lui. Les prédictions sont les mêmes qu’avec une colonne par quartier.", "With an intercept β₀ and one column per neighborhood but one: β₀ is the price of the neighborhood left out, and each β is the gap from it. The predictions are the same as with one column per neighborhood.")}
      use={[
        tr("Une catégorie sans ordre (quartier, couleur, secteur) : une colonne par catégorie, dont une seule vaut 1.", "A category with no order (neighborhood, color, sector): one column per category, exactly one of which is 1."),
        tr("Une catégorie vraiment ordonnée (taille S, M, L) : des numéros, qui disent l’ordre sans inventer d’écarts réguliers.", "A truly ordered category (size S, M, L): numbers, which say the order without inventing regular gaps."),
        tr("Beaucoup de catégories presque uniques : la moyenne de la cible, calculée sans la ligne qu’elle décrit.", "Many almost-unique categories: the target mean, computed without the row it describes."),
      ]}
      pitfalls={[
        { name: tr("Des numéros qui inventent un ordre", "Numbers that invent an order"), text: tr("Numéroter les quartiers leur donne un ordre et des écarts, et la droite du modèle y cherche un lien qui n’existe pas.", "Numbering the neighborhoods gives them an order and gaps, and the model’s line looks in them for a link that does not exist.") },
        { name: tr("Le piège des variables indicatrices", "The dummy variable trap"), text: tr("Toutes les colonnes et une constante : les colonnes s’additionnent en la constante. Les prédictions restent bonnes, les coefficients perdent leur sens. On laisse de côté une catégorie, la référence.", "All the columns and an intercept: the columns add up to the intercept. The predictions stay good, the coefficients lose their meaning. You leave one category out, the reference.") },
        { name: tr("Le quartier jamais vu ou rare", "The neighborhood never seen or rare"), text: tr("Prévoir sa place avant : une catégorie « autre », le prix moyen. Une estimation tirée sur deux ventes change beaucoup d’un échantillon à l’autre.", "Plan its place ahead of time: an “other” category, the average price. An estimate drawn from two sales changes a lot from one sample to the next.") },
        { name: tr("La moyenne de la cible avec la vente dedans", "The target mean with the sale in it"), text: tr("Le modèle y retrouve la réponse au lieu de l’apprendre : excellent à l’entraînement, sans valeur sur des ventes nouvelles.", "The model finds the answer there instead of learning it: excellent on training, worthless on new sales.") },
      ]}
      know={[
        tr("L’écriture est apprise sur l’entraînement, comme la mise à l’échelle : colonnes, moyennes et quartiers connus font partie du modèle.", "The way of writing is learned on the training set, like feature scaling: the columns, the means and the known neighborhoods are part of the model."),
      ]}
      see={[
        { to: "/mise-a-l-echelle", name: tr("Mise à l’échelle", "Feature scaling") },
        { to: "/regression-logistique", name: tr("Régression logistique", "Logistic regression") },
        { to: "/ridge", name: tr("Ridge (L2)", "Ridge (L2)") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 1 (étape 3b : un secteur à K valeurs devient K colonnes binaires ; une case vide est une catégorie « aucune »), séances 4 et 5 pour les catégories écrites en colonnes avant la régression logistique et le réseau. Les codes numérotés, le piège des variables indicatrices, le quartier jamais vu, le regroupement des rares, la moyenne de la cible et les trois défis vont au-delà des diapositives. Ventes simulées, calculs en JavaScript dans votre navigateur.",
        "Source: Introduction to Machine Learning, session 1 (step 3b: a sector with K values becomes K binary columns; an empty cell is a “none” category), sessions 4 and 5 for the categories written as columns before logistic regression and the network. The numbered codes, the dummy variable trap, the never-seen neighborhood, the grouping of the rare ones, the target mean and the three challenges go beyond the slides. Simulated sales, computed in JavaScript in your browser.")} />
  );
}

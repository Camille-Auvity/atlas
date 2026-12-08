import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of naive Bayes, to revise from. */
export function BayesMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("On part de ce qu’on croyait avant de regarder (l’a priori), puis chaque indice multiplie la cote d’un côté ou de l’autre. La naïveté : traiter les indices comme s’ils étaient indépendants dans chaque classe.",
        "We start from what we believed before looking (the prior), then each clue multiplies the odds one way or the other. The naivety: treating the clues as independent within each class.")}
      formula={<>{tr("P(c | x) ∝ P(c) × Π P(xⱼ | c)", "P(c | x) ∝ P(c) × Π P(xⱼ | c)")}</>}
      formulaNote={tr("Pour des mots, P(mot | classe) = (n + α) / (N + αV) : le comptage α ajouté à chaque mot évite qu’un mot jamais vu annule tout. Pour des mesures continues, on prend la densité d’une loi normale par classe et par colonne.",
        "For words, P(word | class) = (n + α) / (N + αV): the count α added to each word stops a word never seen from cancelling everything. For continuous measurements, we take the density of a normal distribution per class and per column.")}
      use={[
        tr("Classer des textes (titres, courriels) avec très peu de données : un comptage par mot et par classe suffit.", "Classing texts (headlines, emails) with very little data: one count per word and per class is enough."),
        tr("Un classement de départ rapide, avant un modèle plus fin.", "A quick first ranking, before a finer model."),
      ]}
      pitfalls={[
        { name: tr("Un mot jamais vu", "A word never seen"), text: tr("Sans lissage, un seul comptage nul annule tous les autres mots. Ajoutez α à chaque comptage.", "Without smoothing, a single zero count cancels all the other words. Add α to each count.") },
        { name: tr("Des indices répétés", "Repeated clues"), text: tr("Des indices qui disent la même chose sont comptés comme des preuves séparées : le classement résiste, les probabilités deviennent trop tranchées.", "Clues that say the same thing are counted as separate evidence: the ranking holds up, the probabilities become too extreme.") },
        { name: tr("Un mauvais a priori", "A wrong prior"), text: tr("Un modèle entraîné sur des classes rééquilibrées garde l’a priori de l’échantillon. Remplacez-le par la part réelle de la population.", "A model trained on rebalanced classes keeps the sample’s prior. Replace it with the real share of the population.") },
        { name: tr("Une classe qui en entoure une autre", "A class surrounding another"), text: tr("Une cloche par classe décrit mal une classe qui entoure l’autre : les plus proches voisins y font mieux.", "One bell curve per class describes badly a class that surrounds the other: nearest neighbors do better there.") },
      ]}
      know={[
        tr("L’apprentissage est un simple comptage : une seule passe sur les données, aucun réglage long.", "Learning is a simple count: a single pass over the data, no long tuning."),
        tr("Pour un classement seulement, la naïveté coûte souvent peu ; pour une probabilité, vérifiez qu’elle tient parole.", "For a ranking only, naivety often costs little; for a probability, check that it keeps its word."),
      ]}
      see={[
        { to: "/k-plus-proches-voisins", name: tr("k plus proches voisins", "k-nearest neighbors") },
        { to: "/regression-logistique", name: tr("Régression logistique", "Logistic regression") },
        { to: "/detection-de-regimes", name: tr("Détection de régimes", "Regime detection") },
      ]}
      source={tr("Au-delà des diapositives : Introduction to Machine Learning n’a pas de séance sur Bayes naïf ; la règle de Bayes y sert au filtre des régimes (séance 6). Titres et clients simulés, calculs en JavaScript dans votre navigateur.",
        "Beyond the slides: Introduction to Machine Learning has no session on naive Bayes; Bayes’ rule is used there for the regime filter (session 6). Simulated headlines and clients, computed in JavaScript in your browser.")} />
  );
}

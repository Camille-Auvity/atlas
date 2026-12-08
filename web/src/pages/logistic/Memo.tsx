import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of logistic regression, to revise from. */
export function LogisticMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("La régression logistique modélise la probabilité qu’une cible vaille 1 par une courbe en S, toujours entre 0 et 1 ; ses coefficients maximisent la vraisemblance.",
        "Logistic regression models the probability that a target is 1 with an S-curve, always between 0 and 1; its coefficients maximize the likelihood.")}
      formula={<>P(y = 1 | s) = 1 / (1 + e<sup>−(β₀ + β₁s)</sup>)</>}
      formulaNote={tr("β₀ règle le niveau général de probabilité, β₁ la raideur du S. e^β₁ est le rapport des cotes : de combien la cote p / (1 − p) est multipliée par point d’écart de taux.",
        "β₀ sets the general level of probability, β₁ the steepness of the S. e^β₁ is the odds ratio: by how much the odds p / (1 − p) are multiplied per point of rate spread.")}
      use={[
        tr("Prévoir une issue à deux cas (récession ou non, défaut ou non) et en donner la probabilité, pas seulement le verdict.", "Predict a two-case outcome (recession or not, default or not) and give its probability, not just the verdict."),
        tr("Un point de départ solide : rapide, lisible par ses coefficients, et pénalisable comme ridge.", "A solid starting point: fast, readable through its coefficients, and penalizable like ridge."),
      ]}
      pitfalls={[
        { name: tr("Une droite à la place du S", "A line instead of the S"), text: tr("Une droite sur les 0 et 1 sort de l’intervalle [0 ; 1] : des probabilités négatives n’ont aucun sens.", "A line through the 0s and 1s leaves the interval [0, 1]: negative probabilities make no sense.") },
        { name: tr("La séparation parfaite", "Perfect separation"), text: tr("Si un seuil sépare exactement les deux issues, la vraisemblance monte sans fin : β₁ s’emballe. Une pénalité sur la pente donne une estimation finie.", "If a cut separates the two outcomes exactly, the likelihood climbs without end: β₁ runs away. A penalty on the slope gives a finite estimate.") },
        { name: tr("L’exactitude d’un événement rare", "Accuracy on a rare event"), text: tr("Avec peu de récessions, répondre « jamais » donne déjà une excellente exactitude. Comparez-la à cette réponse, puis choisissez le seuil selon le coût de chaque erreur.", "With few recessions, answering “never” already gives excellent accuracy. Compare it with that answer, then choose the threshold according to the cost of each error.") },
        { name: tr("Croire β₁ additif sur la probabilité", "Reading β₁ as additive on the probability"), text: tr("β₁ s’ajoute à l’échelle logit : c’est la cote que l’on multiplie, pas la probabilité que l’on décale.", "β₁ adds on the logit scale: it is the odds that get multiplied, not the probability that gets shifted.") },
      ]}
      know={[
        tr("Pas de formule exacte : les coefficients se trouvent par itérations (Newton), en quelques pas.", "No exact formula: the coefficients are found by iterations (Newton), in a few steps."),
        tr("Le modèle suppose des observations indépendantes, une relation linéaire sur l’échelle logit et assez d’événements.", "The model assumes independent observations, a linear relationship on the logit scale and enough events."),
      ]}
      see={[
        { to: "/regression-lineaire", name: tr("Régression linéaire", "Linear regression") },
        { to: "/matrice-de-confusion", name: tr("Matrice de confusion", "Confusion matrix") },
        { to: "/courbe-roc", name: tr("Courbe ROC et AUC", "ROC curve and AUC") },
        { to: "/ridge", name: tr("Ridge (L2)", "Ridge (L2)") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 2. Mois simulés à partir des coefficients du cours (β₀ = −1,08, β₁ = −1,05), ce ne sont pas les données NBER. Calculs en JavaScript dans votre navigateur.",
        "Source: Introduction to Machine Learning, session 2. Months simulated from the course coefficients (β₀ = −1.08, β₁ = −1.05); this is not the NBER data. Computed in JavaScript in your browser.")} />
  );
}

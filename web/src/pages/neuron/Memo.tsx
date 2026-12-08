import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of a single neuron, to revise from. */
export function NeuronMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Un neurone calcule une somme pondérée de ses entrées plus un biais, puis lui applique une fonction. C’est la brique dont les réseaux sont faits.",
        "A neuron computes a weighted sum of its inputs plus a bias, then applies a function to it. It is the building block networks are made of.")}
      formula={<>z = b + w · x, a = g(z), ∂ℓ/∂w = ℓ′(a) · g′(z) · x</>}
      formulaNote={tr("Pour le biais, l’entrée est remplacée par 1. La sigmoïde vaut 1 / (1 + e⁻ᶻ), la ReLU max(0, z). La perte est la log-loss derrière une sigmoïde, la perte au carré sinon ; avec la log-loss, ℓ′(a) · g′(z) se réduit à a − y.",
        "For the bias, the input is replaced by 1. The sigmoid is 1 / (1 + e⁻ᶻ), the ReLU is max(0, z). The loss is the log loss behind a sigmoid, the squared loss otherwise; with the log loss, ℓ′(a) · g′(z) reduces to a − y.")}
      use={[
        tr("Comprendre ce que chaque neurone d’un réseau calcule.", "Understanding what each neuron of a network computes."),
        tr("Avec une sigmoïde et la log-loss, retrouver la régression logistique ; sans fonction, la régression linéaire.", "With a sigmoid and the log loss, recovering the logistic regression; with no function, the linear regression."),
      ]}
      pitfalls={[
        { name: tr("Sans biais", "No bias"), text: tr("La frontière est forcée de passer par l’origine : un biais décale la droite jusqu’à la vraie frontière.", "The boundary is forced through the origin: a bias shifts the line over to the true boundary.") },
        { name: tr("Sigmoïde et perte au carré", "Sigmoid and squared loss"), text: tr("Loin de 0, la sigmoïde est plate : un neurone sûr de lui et dans l’erreur n’apprend presque plus. La log-loss compense cette platitude.", "Far from 0, the sigmoid is flat: a neuron that is confident and wrong hardly learns anymore. The log loss cancels out this flatness.") },
        { name: tr("ReLU éteinte", "Dead ReLU"), text: tr("Éteinte sur toutes les observations, elle ne reçoit plus aucune correction : surveillez le biais de départ.", "Off on every observation, it receives no correction anymore: watch the starting bias.") },
        { name: tr("Un pas trop grand", "A step too large"), text: tr("La perte saute par-dessus le creux et peut remonter ; réduisez le pas.", "The loss jumps over the dip and can go back up; reduce the step.") },
      ]}
      know={[
        tr("Un seul neurone ne trace qu’une frontière droite ; en les empilant en couches, on obtient le réseau de neurones.", "A single neuron only draws a straight boundary; stacked in layers, they make the neural network."),
        tr("Le perceptron est le même neurone avec un seuil dur et une règle de correction sans gradient.", "The perceptron is the same neuron with a hard threshold and a correction rule with no gradient."),
      ]}
      see={[
        { to: "/regression-logistique", name: tr("Régression logistique", "Logistic regression") },
        { to: "/perceptron", name: tr("Perceptron", "Perceptron") },
        { to: "/fonctions-activation", name: tr("Fonctions d’activation", "Activation functions") },
        { to: "/reseau-de-neurones", name: tr("Réseau de neurones", "Neural network") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 5, parties D (un neurone) et E (la règle de la chaîne). Les trois défis vont plus loin que les diapositives. Données simulées, calculs en JavaScript dans votre navigateur.",
        "Source: Introduction to Machine Learning, session 5, parts D (a neuron) and E (the chain rule). The three challenges go further than the slides. Simulated data, computed in JavaScript in your browser.")} />
  );
}

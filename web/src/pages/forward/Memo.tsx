import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the forward pass, to revise from. */
export function ForwardMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("La propagation avant calcule la réponse d’un réseau à partir de l’observation, couche après couche : des sommes pondérées, puis une fonction sur chacune. Rien n’est appris pendant ce trajet.",
        "The forward pass computes a network’s answer from the observation, layer after layer: weighted sums, then a function on each. Nothing is learned along the way.")}
      formula={<>h = max(0, W x + b), ŷ = c + v · h</>}
      formulaNote={tr("Chaque ligne de W contient les poids d’un neurone de la couche ; la fonction (ici la ReLU) s’applique à chaque somme séparément. La sortie reste ici une somme pondérée. Sans fonction entre les couches, W₂(W₁x) = (W₂W₁)x : tout se résume à une seule couche.",
        "Each row of W holds the weights of one neuron of the layer; the function (the ReLU here) is applied to each sum separately. The output is left here as a weighted sum. With no function between the layers, W₂(W₁x) = (W₂W₁)x: everything boils down to a single layer.")}
      use={[
        tr("Calculer à la main ce qu’un petit réseau répond à une observation.", "Working out by hand what a small network answers to an observation."),
        tr("Comprendre ce que les couches cachées fabriquent : de nouvelles variables, que la sortie n’a plus qu’à combiner.", "Understanding what the hidden layers build: new features, which the output only has to combine."),
      ]}
      pitfalls={[
        { name: tr("Couches sans fonction", "Layers with no function"), text: tr("Elles se résument à une seule droite : on ajoute des poids, rien à ce que le réseau sait dessiner. Mettez une ReLU entre elles.", "They boil down to a single line: you add weights, nothing to what the network can draw. Put a ReLU between them.") },
        { name: tr("L’échelle oubliée", "The forgotten scale"), text: tr("Les nouvelles observations se mettent à l’échelle avec les nombres de l’entraînement, pas avec les leurs : le réseau n’a de sens que sur des entrées préparées comme celles qu’il a vues.", "New observations are scaled with the numbers from training, not with their own: the network only makes sense on inputs prepared like the ones it has seen.") },
        { name: tr("La sortie écrasée", "The squashed output"), text: tr("La fonction de sortie doit pouvoir prendre toutes les valeurs de la cible : une ReLU y interdit le négatif, une sigmoïde tout ce qui sort de 0 à 1.", "The output function must be able to take every value of the target: a ReLU rules out negatives there, a sigmoid anything outside 0 to 1.") },
      ]}
      know={[
        tr("Avec une ReLU, un réseau est fait de morceaux plats : plus il a de couches, plus il en compte.", "With a ReLU, a network is made of flat pieces: the more layers, the more of them."),
        tr("La passe avant est la moitié du travail : la rétropropagation calcule ensuite comment corriger chaque poids.", "The forward pass is half the job: backpropagation then works out how to correct each weight."),
      ]}
      see={[
        { to: "/neurone", name: tr("Un neurone seul", "A single neuron") },
        { to: "/retropropagation", name: tr("Rétropropagation", "Backpropagation") },
        { to: "/reseau-de-neurones", name: tr("Réseau de neurones", "Neural network") },
        { to: "/fonctions-activation", name: tr("Fonctions d’activation", "Activation functions") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 5, partie D (les couches, la passe avant à la main, le rôle de l’activation). Les trois défis vont plus loin que les diapositives. Données simulées, calculs en JavaScript dans votre navigateur.",
        "Source: Introduction to Machine Learning, session 5, part D (the layers, the forward pass by hand, the role of the activation). The three challenges go further than the slides. Simulated data, computed in JavaScript in your browser.")} />
  );
}

import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the neural network, to revise from. */
export function NeuralNetMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Un réseau de neurones empile des couches : chaque neurone fait une somme pondérée puis la passe dans une fonction. Avec ReLU, chaque neurone ajoute un pli, et le réseau trace des courbes faites de morceaux droits. Il s’entraîne par descente de gradient, avec la rétropropagation pour les pentes.",
        "A neural network stacks layers: each neuron takes a weighted sum and passes it through a function. With ReLU, each neuron adds a bend, and the network draws curves made of straight pieces. It is trained by gradient descent, with backpropagation for the slopes.")}
      formula={<>z = b + w · x, h = max(0, z), ŷ = c + Σ vⱼ hⱼ</>}
      formulaNote={tr("En x = −b / w, le neurone passe de éteint à allumé : c’est son pli. La sortie additionne les plis, pondérés par les poids de sortie vⱼ. Sans la fonction, les couches s’emboîtent en un seul modèle linéaire.",
        "At x = −b / w, the neuron goes from off to on: that is its bend. The output adds up the bends, weighted by the output weights vⱼ. Without the function, the layers collapse into a single linear model.")}
      use={[
        tr("Apprendre une courbe ou une frontière qu’aucune droite ne suit, sur des données assez nombreuses.", "Learning a curve or a boundary no straight line follows, on enough data."),
        tr("Servir de brique à de plus gros réseaux : convolutions, séquences, attention.", "Serving as a building block for bigger networks: convolutions, sequences, attention."),
      ]}
      pitfalls={[
        { name: tr("Oublier l’activation", "Forgetting the activation"), text: tr("Les couches s’emboîtent en une droite : la perte de validation reste au niveau d’un modèle linéaire.", "The layers collapse into a straight line: the validation loss stays at the level of a linear model.") },
        { name: tr("Poids de départ égaux", "Equal starting weights"), text: tr("Les neurones d’une couche reçoivent la même correction et restent identiques : le réseau se comporte comme s’il n’en avait qu’un. Partez de poids au hasard.", "The neurons of a layer get the same correction and stay identical: the network behaves as if it had just one. Start from random weights.") },
        { name: tr("Entrées non standardisées", "Unstandardized inputs"), text: tr("Des entrées à grande échelle écrasent l’entraînement. Standardisez avant d’entrer dans le réseau.", "Inputs on a large scale crush the training. Standardize before they enter the network.") },
        { name: tr("Trop d’époques", "Too many epochs"), text: tr("Sur peu de points bruités, la validation remonte alors que l’entraînement continue de tomber : le réseau apprend le bruit. Arrêtez-vous au plus bas de la validation.", "On few noisy points, the validation loss climbs back while the training loss keeps falling: the network learns the noise. Stop at the lowest validation loss.") },
        { name: tr("Sortir des données", "Going outside the data"), text: tr("Hors de la zone observée, un réseau ReLU continue en ligne droite : il ne devine rien de ce qu’il n’a pas vu.", "Outside the observed zone, a ReLU network carries on in a straight line: it guesses nothing of what it has not seen.") },
        { name: tr("Garder la meilleure graine", "Keeping the best seed"), text: tr("La graine n’est pas un réglage : celle qui gagne la validation ne gagne pas forcément sur du neuf. Moyennez plusieurs réseaux.", "The seed is not a setting: the one that wins on validation does not necessarily win on new data. Average several networks.") },
      ]}
      know={[
        tr("La perte a plusieurs vallées : une autre graine donne un autre réseau.", "The loss has several valleys: another seed gives another network."),
        tr("Sur un tableau bruité de taille moyenne, confrontez toujours un réseau à une forêt et à une régression pénalisée.", "On a noisy table of medium size, always test a network against a forest and a penalized regression."),
      ]}
      see={[
        { to: "/descente-de-gradient", name: tr("Descente de gradient", "Gradient descent") },
        { to: "/propagation-avant", name: tr("Propagation avant", "Forward pass") },
        { to: "/retropropagation", name: tr("Rétropropagation", "Backpropagation") },
        { to: "/fonctions-activation", name: tr("Fonctions d’activation", "Activation functions") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 5. Données simulées, réseaux entraînés en JavaScript dans votre navigateur.",
        "Source: Introduction to Machine Learning, session 5. Simulated data, networks trained in JavaScript in your browser.")} />
  );
}

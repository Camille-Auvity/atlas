import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of backpropagation, to revise from. */
export function BackpropMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("La rétropropagation fait remonter l’erreur de la sortie vers les entrées et donne à chaque poids la pente de la perte : de combien elle changerait s’il bougeait un peu. Elle ne change aucun poids : c’est la descente qui fait ensuite le pas.",
        "Backpropagation sends the error back from the output toward the inputs and gives each weight the slope of the loss: by how much it would change if the weight moved a little. It changes no weight: it is the descent that then takes the step.")}
      formula={tr(<>∂ℓ/∂w = δ × e, avec δ = (ŷ − y) × v × g′(z) à un neurone caché</>, <>∂ℓ/∂w = δ × e, with δ = (ŷ − y) × v × g′(z) at a hidden neuron</>)}
      formulaNote={tr("δ est l’erreur arrivée au neurone du poids, e ce qui est entré par ce poids (1 pour un biais). En sortie, δ est l’erreur ŷ − y. La règle de la chaîne multiplie les pentes rencontrées de la perte jusqu’au poids, en réutilisant les valeurs gardées par le passage avant.",
        "δ is the error that reached the weight’s neuron, e what entered through that weight (1 for a bias). At the output, δ is the error ŷ − y. The chain rule multiplies the slopes met from the loss to the weight, reusing the values kept by the forward pass.")}
      use={[
        tr("Obtenir la pente de tous les poids d’un réseau en un seul retour, pour environ le coût de deux passages avant.", "Getting the slope of every weight of a network in a single backward pass, for about the cost of two forward passes."),
        tr("Vérifier un retour écrit à la main en bougeant chaque poids d’un millionième et en comparant les pentes.", "Checking a hand-written backward pass by nudging each weight by a millionth and comparing the slopes."),
      ]}
      pitfalls={[
        { name: tr("La pente oubliée", "The forgotten slope"), text: tr("Sauter g′(z) laisse l’erreur traverser les neurones éteints : la perte descend quand même, mais finit bien plus haut. Le retour doit multiplier par g′(z).", "Skipping g′(z) lets the error flow through switched-off neurons: the loss still goes down, but ends much higher. The backward pass must multiply by g′(z).") },
        { name: tr("Corrigé trop tôt", "Corrected too early"), text: tr("Faire faire son pas aux poids de sortie avant que l’erreur ne repasse par eux fausse les pentes de la couche d’avant, sans que la perte le montre. Gardez tous les pas pour après le retour.", "Letting the output weights take their step before the error flows back through them distorts the slopes of the previous layer, without the loss showing it. Keep every step for after the backward pass.") },
        { name: tr("Les pentes qui s’accumulent", "The slopes that pile up"), text: tr("Sans remise à zéro à chaque mini-lot (zero_grad en PyTorch), chaque pas ajoute ses pentes à toutes les précédentes.", "Without a reset at every mini-batch (zero_grad in PyTorch), each step adds its slopes to all the previous ones.") },
        { name: tr("Le coude de la ReLU", "The ReLU kink"), text: tr("En 0, la pente de la ReLU n’est pas définie : une vérification en bougeant les poids y semble échouer à tort.", "At 0, the slope of the ReLU is not defined: a check by nudging the weights seems to fail wrongly there.") },
      ]}
      know={[
        tr("Un neurone éteint bloque l’erreur : les poids qui y entrent ne reçoivent rien de cette observation.", "A switched-off neuron blocks the error: the weights entering it receive nothing from this observation."),
        tr("Une perte qui descend ne prouve pas que le retour est juste : seule la comparaison avec les pentes mesurées le prouve.", "A loss that goes down does not prove the backward pass is right: only the comparison with the measured slopes does."),
      ]}
      see={[
        { to: "/propagation-avant", name: tr("Propagation avant", "Forward pass") },
        { to: "/reseau-de-neurones", name: tr("Réseau de neurones", "Neural network") },
        { to: "/descente-de-gradient", name: tr("Descente de gradient", "Gradient descent") },
        { to: "/fonctions-activation", name: tr("Fonctions d’activation", "Activation functions") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 5 : la règle de la chaîne, le passage avant qui garde ses valeurs, l’erreur qui remonte, le neurone éteint qui n’apprend rien et la boucle d’apprentissage. La méthode a été popularisée par l’article de Rumelhart, Hinton et Williams, 1986. La vérification en bougeant les poids, le compte des multiplications, le coude de la ReLU en 0, zero_grad et les trois erreurs vont au-delà des diapositives. Points simulés pour la fiche, réseaux entraînés en JavaScript dans votre navigateur.",
        "Source: Introduction to Machine Learning, session 5: the chain rule, the forward pass that keeps its values, the error that travels back, the switched-off neuron that learns nothing and the training loop. The method was popularized by the article by Rumelhart, Hinton and Williams, 1986. Checking by nudging the weights, the count of multiplications, the kink of the ReLU at 0, zero_grad and the three mistakes go beyond the slides. Simulated points for the entry, networks trained in JavaScript in your browser.")} />
  );
}

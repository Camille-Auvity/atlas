import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the activation functions, to revise from. */
export function ActivationsMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Chaque neurone passe sa somme z dans une fonction g. Sa forme donne au réseau ses courbes ; sa pente g′(z) décide de ce que reçoit chaque couche pendant l’apprentissage.",
        "Each neuron passes its sum z through a function g. Its shape gives the network its curves; its slope g′(z) decides what each layer receives during learning.")}
      formula={<>a = g(z), {tr("l’erreur qui remonte est multipliée par", "the error flowing back is multiplied by")} g′(z)</>}
      formulaNote={tr("Sigmoïde : 1 / (1 + e⁻ᶻ), pente g (1 − g) au plus 0,25. tanh : pente 1 − g² au plus 1. ReLU : max(0, z), pente 1 si z > 0, sinon 0. ReLU à fuite : z si z > 0, sinon 0,01 z, pente 0,01 du côté négatif.",
        "Sigmoid: 1 / (1 + e⁻ᶻ), slope g (1 − g) at most 0.25. Tanh: slope 1 − g² at most 1. ReLU: max(0, z), slope 1 if z > 0, otherwise 0. Leaky ReLU: z if z > 0, otherwise 0.01 z, slope 0.01 on the negative side.")}
      use={[
        tr("Choisir la fonction des couches cachées : la ReLU pour commencer, la fuite si des neurones meurent.", "Choosing the function of the hidden layers: ReLU to begin with, the leaky version if neurons die."),
        tr("En sortie : la sigmoïde pour deux classes, la softmax pour plusieurs, aucune pour prédire un nombre.", "At the output: the sigmoid for two classes, softmax for several, none to predict a number."),
      ]}
      pitfalls={[
        { name: tr("Sigmoïde en profondeur", "Sigmoid in depth"), text: tr("Sa pente ne dépasse jamais 0,25 : couche après couche, le signal s’éteint en remontant et les premières couches n’apprennent pas.", "Its slope never exceeds 0.25: layer after layer, the signal dies out on the way back and the first layers do not learn.") },
        { name: tr("La couche qui meurt", "The layer that dies"), text: tr("Une ReLU négative pour tous les points ne reçoit plus aucune correction ; un mauvais tirage peut éteindre une couche entière. Essayez plusieurs tirages.", "A ReLU that is negative for every point receives no correction anymore; an unlucky draw can switch off a whole layer. Try several draws.") },
        { name: tr("Poids de départ", "Starting weights"), text: tr("Trop petits, le signal rétrécit de couche en couche ; trop grands, les pentes explosent. La taille compte autant que la fonction.", "Too small, the signal shrinks from layer to layer; too large, the slopes explode. The size matters as much as the function.") },
        { name: tr("Un seul tirage", "A single draw"), text: tr("Un réseau profond peut apprendre ou non selon le tirage des poids : ne concluez pas sur un seul essai.", "A deep network may or may not learn depending on the draw of the weights: do not conclude from a single try.") },
      ]}
      know={[
        tr("La tanh est une sigmoïde recentrée sur 0 : sa pente atteint 1, mais s’aplatit aussi loin de 0.", "The tanh is a sigmoid centered on 0: its slope reaches 1, but it flattens far from 0 too."),
        tr("Les initialisations de Glorot et de He choisissent la taille des poids de départ pour garder des pentes comparables d’une couche à l’autre.", "The Glorot and He initializations choose the size of the starting weights to keep slopes comparable from one layer to the next."),
      ]}
      see={[
        { to: "/neurone", name: tr("Un neurone seul", "A single neuron") },
        { to: "/propagation-avant", name: tr("Propagation avant", "Forward pass") },
        { to: "/reseau-de-neurones", name: tr("Réseau de neurones", "Neural network") },
        { to: "/optimiseurs", name: tr("Optimiseurs", "Optimizers") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 5 : le neurone, la sigmoïde et la ReLU, la dérivée de la ReLU, et un neurone éteint qui n’apprend rien. La tanh, la ReLU à fuite (Maas et coll., 2013), la disparition des pentes, la taille des poids de départ (Glorot et Bengio, 2010 ; He et coll., 2015), les comparaisons et les trois défis vont au-delà des diapositives. Points simulés pour la fiche, réseaux entraînés en JavaScript dans votre navigateur.",
        "Source: Introduction to Machine Learning, session 5: the neuron, the sigmoid and ReLU, the derivative of ReLU, and a dead neuron that learns nothing. Tanh, leaky ReLU (Maas et al., 2013), vanishing slopes, the size of the starting weights (Glorot and Bengio, 2010; He et al., 2015), the comparisons and the three challenges go beyond the slides. Points simulated for the entry, networks trained in JavaScript in your browser.")} />
  );
}

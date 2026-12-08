import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of convolution, to revise from. */
export function ConvolutionMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Une convolution fait glisser un petit filtre, une grille de poids, sur une image. À chaque place, elle somme les produits entre les poids et la fenêtre recouverte : la carte obtenue dit où le motif du filtre se trouve. Les mêmes poids servent partout.",
        "A convolution slides a small filter, a grid of weights, across an image. At each place, it sums the products between the weights and the window it covers: the resulting map says where the filter’s pattern is. The same weights are used everywhere.")}
      formula={<>s(i, j) = Σ w · x, {tr("côté", "side")} = ⌊(n + 2p − k) / s⌋ + 1</>}
      formulaNote={tr("n est le côté de l’image, k celui du filtre, p la marge, s le pas. Un filtre a k² + 1 paramètres quelle que soit l’image, là où une couche entièrement reliée en demanderait des centaines de milliers.",
        "n is the side of the image, k that of the filter, p the padding, s the stride. A filter has k² + 1 parameters whatever the image, where a fully connected layer would take hundreds of thousands.")}
      use={[
        tr("Repérer un motif (bord, croix, trait) où qu’il se trouve dans l’image, avec très peu de paramètres.", "Spotting a pattern (edge, cross, stroke) wherever it is in the image, with very few parameters."),
        tr("Servir de première couche aux réseaux convolutifs, dont les filtres sont appris.", "Serving as the first layer of convolutional networks, whose filters are learned."),
      ]}
      pitfalls={[
        { name: tr("La clarté trompeuse", "Misleading brightness"), text: tr("Un filtre aux poids tous positifs répond à une plage claire autant qu’au motif. Des poids de somme nulle répondent aux contrastes.", "A filter whose weights are all positive responds to a bright area as much as to the pattern. Weights that sum to zero respond to contrasts.") },
        { name: tr("Passer à côté", "Missing it"), text: tr("Un pas supérieur à 1 saute des places : le motif peut s’y trouver sans être vu.", "A stride above 1 skips places: the pattern may be in one without being seen.") },
        { name: tr("La forme tournée", "The turned shape"), text: tr("Un filtre ne reconnaît la forme que dans le sens où il est dessiné : il faut un filtre par sens.", "A filter only recognizes the shape in the direction it is drawn: you need one filter per direction.") },
        { name: tr("Les colonnes jamais lues", "Columns never read"), text: tr("Quand le pas ne tombe pas juste, la fin de l’image échappe au filtre.", "When the stride does not fit exactly, the end of the image escapes the filter.") },
      ]}
      know={[
        tr("Ce que les réseaux appellent convolution ne retourne pas le filtre : en mathématiques, c’est une corrélation croisée.", "What networks call convolution does not flip the filter: in mathematics, it is a cross-correlation."),
        tr("Dans un réseau convolutif, les poids des filtres sont appris, pas choisis à la main.", "In a convolutional network, the weights of the filters are learned, not chosen by hand."),
      ]}
      see={[
        { to: "/reseau-de-neurones", name: tr("Réseau de neurones", "Neural network") },
        { to: "/propagation-avant", name: tr("Propagation avant", "Forward pass") },
        { to: "/reseau-convolutif", name: tr("Réseau convolutif", "Convolutional network") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 5, partie F, qui la cite en une phrase parmi les autres types de réseaux. Le reste de la fiche et les trois défis vont plus loin que le cours. Images dessinées à la main, calculs en JavaScript dans votre navigateur.",
        "Source: Introduction to Machine Learning, session 5, part F, which mentions it in one sentence among the other types of networks. The rest of the entry and the three challenges go further than the course. Hand-drawn images, computed in JavaScript in your browser.")} />
  );
}

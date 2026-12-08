import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the convolutional networks, to revise from. */
export function ConvNetMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Un réseau convolutif enchaîne des filtres, une ReLU, un regroupement, puis une couche reliée qui donne les probabilités. Les poids des filtres sont appris comme tous les autres : le même filtre sert à toutes les places, ce qui fait peu de poids et un motif reconnu où qu’il soit.",
        "A convolutional network chains filters, a ReLU, pooling, then a fully connected layer that gives the probabilities. The weights of the filters are learned like all the others: the same filter serves every position, which means few weights and a pattern recognized wherever it is.")}
      formula={<>(k² · c + 1) · f, r ← r + (k − 1) · {tr("saut", "jump")}</>}
      formulaNote={tr("k est le côté du filtre, c le nombre de cartes qui entrent dans la couche, f le nombre de filtres, r le côté vu par une case. Le saut vaut 1 au départ et double à chaque regroupement.",
        "k is the side of the filter, c the number of maps entering the layer, f the number of filters, r the side seen by one cell. The jump is 1 at the start and doubles at each pooling.")}
      use={[
        tr("Reconnaître une forme sur une image, où qu’elle soit, avec peu de poids.", "Recognizing a shape in an image, wherever it is, with few weights."),
        tr("Servir de base aux réseaux qui lisent de vraies images : satellites, documents numérisés, graphiques.", "Serving as the base of networks that read real images: satellites, scanned documents, charts."),
      ]}
      pitfalls={[
        { name: tr("Appris à une seule place", "Learned in one place only"), text: tr("Un réseau relié à chaque pixel n’apprend que les places qu’on lui montre ; des filtres qui glissent valent partout.", "A network connected to every pixel learns only the positions it is shown; sliding filters hold everywhere.") },
        { name: tr("La place effacée", "The position erased"), text: tr("Le maximum d’une carte dit qu’un motif est là, pas où. Si la place compte, il faut la garder, par exemple avec un maximum en haut et un en bas.", "A map’s maximum says that a pattern is there, not where. If the position matters, it has to be kept, for example with one maximum on top and one on the bottom.") },
        { name: tr("Le champ trop étroit", "The field too narrow"), text: tr("Une case ne voit qu’un carré de l’image : deux indices plus éloignés ne sont jamais réunis. Un filtre plus large ou une couche de plus élargit ce carré.", "A cell sees only a square of the image: two clues farther apart are never brought together. A wider filter or one more layer widens that square.") },
      ]}
      know={[
        tr("Les filtres suivent un motif qui se déplace, pas un motif tourné ou agrandi : il faut le leur montrer ainsi.", "Filters follow a pattern that moves, not one that is rotated or enlarged: they have to be shown it that way."),
        tr("Les réseaux de cette fiche sont minuscules ; ceux qui lisent de vraies images comptent des millions de poids.", "The networks in this entry are tiny; those that read real images count millions of weights."),
      ]}
      see={[
        { to: "/convolution", name: tr("Convolution", "Convolution") },
        { to: "/reseau-de-neurones", name: tr("Réseau de neurones", "Neural network") },
        { to: "/chiffre-dessine", name: tr("Reconnaître un chiffre", "Recognizing a digit") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 5, partie F, qui les cite en une phrase parmi les autres types de réseaux. La fiche et les trois défis vont plus loin que le cours. Petites images dessinées par le code, avec du bruit ; réseaux réellement entraînés en JavaScript dans votre navigateur, avec Adam.",
        "Source: Introduction to Machine Learning, session 5, part F, which mentions them in one sentence among the other types of networks. The entry and the three challenges go further than the course. Small images drawn by the code, with noise; networks genuinely trained in JavaScript in your browser, with Adam.")} />
  );
}

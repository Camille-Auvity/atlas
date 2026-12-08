import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the gradient descent, to revise from. */
export function DescentMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("La descente de gradient cherche le minimum d’une perte en répétant un petit pas à l’opposé de la pente.",
        "Gradient descent looks for the minimum of a loss by repeating a small step opposite the slope.")}
      formula={<>b ← b − η × L′(b)</>}
      formulaNote={tr("η : la taille du pas. L′(b) : la pente de la perte en b. Avec plusieurs coefficients, la pente devient le gradient ∇L(β).",
        "η: the step size. L′(b): the slope of the loss at b. With several coefficients, the slope becomes the gradient ∇L(β).")}
      use={[
        tr("Il n’y a pas de formule directe pour le minimum.", "There is no direct formula for the minimum."),
        tr("Il y a beaucoup de paramètres : réseaux de neurones, régressions.", "There are many parameters: neural networks, regressions."),
        tr("Les données sont trop nombreuses pour tout calculer d’un coup : descente par paquets.", "There is too much data to compute it all at once: batch descent."),
      ]}
      pitfalls={[
        { name: tr("Un pas trop petit", "A step too small"), text: tr("Ça converge, mais il faut des milliers de pas.", "It converges, but it takes thousands of steps.") },
        { name: tr("Un pas trop grand", "A step too big"), text: tr("La bille oscille ou diverge. Sur (b − 3)², dès que η dépasse 1.", "The ball oscillates or diverges. On (b − 3)², as soon as η passes 1.") },
        { name: tr("Des variables non standardisées", "Unstandardized features"), text: tr("La vallée devient longue et étroite : la descente zigzague. Standardiser règle le problème.", "The valley becomes long and narrow: the descent zigzags. Standardizing fixes it.") },
        { name: tr("Des paquets non mélangés", "Unshuffled batches"), text: tr("Un paquet trié n’est pas représentatif : la descente tire dans le mauvais sens.", "A sorted batch is not representative: the descent pulls the wrong way.") },
      ]}
      know={[
        tr("Elle s’arrête là où la pente est nulle, pas forcément au creux le plus profond : sur un relief à deux creux, le départ décide.", "It stops where the slope is zero, not necessarily at the deepest hollow: on a terrain with two hollows, the start decides."),
        tr("L’élan (momentum) et Adam lissent la marche : voir la fiche Optimiseurs.", "Momentum and Adam smooth the walk: see the Optimizers entry."),
      ]}
      see={[
        { to: "/optimiseurs", name: tr("Optimiseurs", "Optimizers") },
        { to: "/montagne-du-gradient", name: tr("La montagne du gradient", "The gradient mountain") },
        { to: "/mise-a-l-echelle", name: tr("Mise à l’échelle", "Feature scaling") },
        { to: "/retropropagation", name: tr("Rétropropagation", "Backpropagation") },
        { to: "/gradient-et-neurones", name: tr("Première fiche sur la descente", "First entry on the descent") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 5. Données simulées, calculs en JavaScript dans votre navigateur.",
        "Source: Introduction to Machine Learning, session 5. Simulated data, computed in JavaScript in your browser.")} />
  );
}

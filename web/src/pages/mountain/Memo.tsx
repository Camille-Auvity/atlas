import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the gradient mountain, to revise from. */
export function MountainMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("La perte d’un modèle à deux paramètres est un relief. La descente de gradient est une marche dans le brouillard : elle sent la pente sous ses pieds et fait un pas à l’opposé, sans voir plus loin.",
        "The loss of a model with two parameters is a terrain. Gradient descent is a walk in the fog: it feels the slope under its feet and takes a step the opposite way, seeing no farther.")}
      formula={<>θ ← θ − η ∇L(θ)</>}
      formulaNote={tr("Le gradient ∇L est le vecteur des pentes, une par paramètre ; η est le pas. Là où il s’annule, la descente s’arrête : un creux, mais aussi un col ou un sommet, que seule la courbure (les dérivées secondes) distingue. Pour un creux, η doit rester sous 2 divisé par la courbure.",
        "The gradient ∇L is the vector of the slopes, one per parameter; η is the step. Where it vanishes, the descent stops: a hollow, but also a saddle or a peak, which only the curvature (the second derivatives) tells apart. For a hollow, η must stay under 2 divided by the curvature.")}
      use={[
        tr("Comprendre ce que fait l’entraînement d’un modèle : descendre la perte, un pas à la fois.", "Understanding what training a model does: going down the loss, one step at a time."),
        tr("Choisir le pas η et le point de départ, et savoir ce qu’ils changent.", "Choosing the step η and the starting point, and knowing what they change."),
      ]}
      pitfalls={[
        { name: tr("Croire au creux le plus profond", "Believing in the deepest hollow"), text: tr("La descente trouve le creux qui est en dessous d’elle : le point de départ décide de celui où l’on arrive.", "The descent finds the hollow below it: the starting point decides which one you end up in.") },
        { name: tr("Un pas trop grand", "A step too large"), text: tr("Dans un creux étroit, chaque pas dépasse le fond et s’éloigne. Réduisez η.", "In a narrow hollow, every step overshoots the bottom and drifts away. Reduce η.") },
        { name: tr("Un pas trop petit", "A step too small"), text: tr("Sur une pente douce, la descente va dans le bon sens mais n’arrive pas en un nombre de pas raisonnable.", "On a gentle slope, the descent goes the right way but does not arrive in a reasonable number of steps.") },
        { name: tr("Une pente nulle n’est pas un minimum", "A zero slope is not a minimum"), text: tr("Un col ou un sommet ont aussi un gradient nul.", "A saddle or a peak also has a zero gradient.") },
      ]}
      know={[
        tr("Un réseau a des millions de paramètres : on ne voit plus le relief, mais la descente fait la même chose, et les cols y sont bien plus nombreux que les creux.", "A network has millions of parameters: you can no longer see the terrain, but the descent does the same thing, and saddles there are far more numerous than hollows."),
        tr("L’élan et Adam lissent la marche : voir les optimiseurs.", "Momentum and Adam smooth the walk: see the optimizers."),
      ]}
      see={[
        { to: "/descente-de-gradient", name: tr("Descente de gradient", "Gradient descent") },
        { to: "/optimiseurs", name: tr("Optimiseurs", "Optimizers") },
        { to: "/retropropagation", name: tr("Rétropropagation", "Backpropagation") },
        { to: "/reseau-de-neurones", name: tr("Réseau de neurones", "Neural network") },
      ]}
      source={tr("Introduction to Machine Learning, séance 5 (descente de gradient, pas d’apprentissage, perte non convexe, plusieurs minima locaux). Le relief en cloches, la carte vue de dessus, la boussole de la pente, la distinction sommet, col et creux par la courbure et les trois défis vont au-delà des diapositives. Calculs en JavaScript dans votre navigateur.",
        "Introduction to Machine Learning, session 5 (gradient descent, learning rate, non-convex loss, several local minima). The bell-shaped terrain, the map seen from above, the slope compass, the distinction between peak, saddle and hollow by curvature, and the three challenges go beyond the slides. Computed in JavaScript in your browser.")} />
  );
}

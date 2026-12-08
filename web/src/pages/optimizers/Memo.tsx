import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the optimisers, to revise from. */
export function OptimizersMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Trois façons de descendre la même pente : sans mémoire, avec de l’élan qui garde une part de la vitesse, ou avec une foulée par réglage. Aucune n’est toujours la meilleure.",
        "Three ways of going down the same slope: with no memory, with momentum that keeps a share of the speed, or with a stride per parameter. None is always the best.")}
      formula={<>v ← μ v + g, θ ← θ − η v</>}
      formulaNote={tr("Descente simple : θ ← θ − η g. Momentum : la vitesse v garde une part μ de la précédente ; si la pente ne change pas, v tend vers g / (1 − μ), donc le pas effectif est η / (1 − μ). Adam divise la pente lissée m̂ par la racine de son carré lissé ŝ, réglage par réglage : θ ← θ − η m̂ / (√ŝ + ε).",
        "Plain descent: θ ← θ − η g. Momentum: the velocity v keeps a share μ of the previous one; if the slope does not change, v tends to g / (1 − μ), so the effective step is η / (1 − μ). Adam divides the smoothed slope m̂ by the root of its smoothed square ŝ, parameter by parameter: θ ← θ − η m̂ / (√ŝ + ε).")}
      use={[
        tr("Entraîner un réseau de neurones : Adam est l’usage, avec peu d’essais à faire sur le pas.", "Training a neural network: Adam is the usual choice, with few trials to run on the step."),
        tr("Une vallée longue et étroite, des variables corrélées : le momentum, μ réglé.", "A long, narrow valley, correlated variables: momentum, with μ tuned."),
        tr("Des pentes très inégales d’un réglage à l’autre : Adam, qui donne à chacun sa foulée.", "Very uneven slopes from one parameter to the other: Adam, which gives each its own stride."),
      ]}
      pitfalls={[
        { name: tr("Trop de momentum", "Too much momentum"), text: tr("Au-delà d’un certain μ, le point dépasse le minimum et tourne autour : à μ = 0,99, il n’arrive pas en 500 pas.", "Past a certain μ, the point overshoots the minimum and circles it: at μ = 0.99, it does not arrive in 500 steps.") },
        { name: tr("Du momentum sans toucher au pas", "Momentum without touching the step"), text: tr("Cela multiplie le pas par 1 / (1 − μ) : baissez η, surtout avec des mini-lots.", "It multiplies the step by 1 / (1 − μ): lower η, especially with mini-batches.") },
        { name: tr("Un pas constant avec des mini-lots", "A constant step with mini-batches"), text: tr("Le bruit ne s’éteint pas : le point oscille autour du minimum. Faites décroître le pas, y compris avec Adam.", "The noise does not die out: the point oscillates around the minimum. Make the step shrink, with Adam too.") },
        { name: tr("Comparer avec le même η", "Comparing with the same η"), text: tr("Chaque optimiseur a son propre pas : comparez-les chacun à son meilleur, sur un échantillon de validation, avec plusieurs graines.", "Each optimizer has its own step: compare each at its best, on a validation sample, with several seeds.") },
      ]}
      know={[
        tr("Corriger la vallée vaut mieux que la subir : standardiser les variables d’abord rend la vallée plus ronde.", "Fixing the valley beats putting up with it: standardizing the variables first makes the valley rounder."),
        tr("Sur un réseau, la perte a plusieurs vallées : un optimiseur peut gagner sur une graine et perdre sur une autre.", "On a network, the loss has several valleys: an optimizer can win on one seed and lose on another."),
      ]}
      see={[
        { to: "/descente-de-gradient", name: tr("Descente de gradient", "Gradient descent") },
        { to: "/montagne-du-gradient", name: tr("La montagne du gradient", "The gradient mountain") },
        { to: "/reseau-de-neurones", name: tr("Réseau de neurones", "Neural network") },
        { to: "/fonctions-de-perte", name: tr("Fonctions de perte", "Loss functions") },
      ]}
      source={tr("Introduction to Machine Learning, séance 5 : la descente de gradient, la vallée étroite et le gradient stochastique par mini-lots. Adam y est nommé comme une version de la descente stochastique qui adapte le pas de chaque réglage, avec Kingma et Ba (2015) en référence. Le momentum (Polyak, 1964), les formules d’Adam, les comparaisons et les trois défis vont au-delà des diapositives. Surfaces et données simulées pour la fiche, calculs en JavaScript dans votre navigateur.",
        "Introduction to Machine Learning, session 5: gradient descent, the narrow valley and stochastic gradient with mini-batches. Adam is named there as a version of stochastic descent that adapts the step of each parameter, with Kingma and Ba (2015) as a reference. Momentum (Polyak, 1964), Adam’s formulas, the comparisons and the three challenges go beyond the slides. Surfaces and data simulated for the entry, computed in JavaScript in your browser.")} />
  );
}

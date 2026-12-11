import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the Gaussian process, to revise from. */
export function GaussianMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Un processus gaussien ne choisit pas une courbe : il garde toutes celles qui vont avec les points, pondérées par un noyau. En chaque x, il donne une moyenne (la prédiction) et un écart (à quel point il est sûr), qui tombe sur les points observés et remonte à son niveau de départ loin d’eux.",
        "A Gaussian process does not choose one curve: it keeps all those that go with the points, weighted by a kernel. At each x, it gives a mean (the prediction) and a spread (how sure it is), which falls on the observed points and rises back to its starting level far from them.")}
      formula={<>μ(x) = k(x)ᵀ (K + σ<sub>n</sub>²I)⁻¹ y, σ²(x) = k(x, x) − k(x)ᵀ (K + σ<sub>n</sub>²I)⁻¹ k(x)</>}
      formulaNote={tr("K est la matrice du noyau entre les points observés, k(x) le noyau entre x et chacun d’eux, σₙ le bruit supposé. Le noyau gaussien, σ² exp(−(a − b)² / 2ℓ²), a deux réglages : l’amplitude σ et la portée ℓ. On les choisit en maximisant la vraisemblance des points, log p(y) = −½ yᵀ(K + σₙ²I)⁻¹y − ½ log |K + σₙ²I| − n/2 log 2π.",
        "K is the kernel matrix between the observed points, k(x) the kernel between x and each of them, σₙ the noise assumed. The Gaussian kernel, σ² exp(−(a − b)² / 2ℓ²), has two settings: the amplitude σ and the reach ℓ. They are chosen by maximising the evidence of the points, log p(y) = −½ yᵀ(K + σₙ²I)⁻¹y − ½ log |K + σₙ²I| − n/2 log 2π.")}
      use={[
        tr("Peu de points, chers à obtenir (une expérience, une simulation, un essai en laboratoire), où l’on veut une prédiction et son incertitude : l’optimisation bayésienne repose dessus.", "Few points, costly to obtain (an experiment, a simulation, a lab trial), where you want a prediction and its uncertainty: Bayesian optimisation is built on it."),
        tr("Quand la forme de la relation est inconnue mais lisse : le noyau dit à quel point, et les données disent le reste.", "When the shape of the relation is unknown but smooth: the kernel says how smooth, and the data say the rest."),
      ]}
      pitfalls={[
        { name: tr("Une portée trop courte", "A reach too short"), text: tr("Deux points voisins ne se renseignent plus : la courbe retombe à sa moyenne entre eux et la bande s’ouvre partout.", "Two neighbouring points no longer inform each other: the curve falls back to its mean between them and the band opens everywhere.") },
        { name: tr("Un bruit supposé nul", "A noise assumed null"), text: tr("Le modèle croit chaque point exact : sa courbe les suit un à un, sa bande est trop fine, et peu de nouveaux points y tombent.", "The model believes each point exact: its curve follows them one by one, its band is too thin, and few new points fall in it.") },
        { name: tr("Une amplitude trop faible", "An amplitude too weak"), text: tr("Le modèle juge d’avance que la courbe reste près de zéro : il tire les points vers elle. Centrez les sorties avant, ou réglez l’amplitude sur la vraisemblance.", "The model judges beforehand that the curve stays close to zero: it pulls the points towards it. Centre the outputs first, or set the amplitude on the evidence.") },
        { name: tr("Croire la bande hors des données", "Trusting the band outside the data"), text: tr("Au-delà des points, la courbe revient à sa moyenne et la bande à son niveau de départ : le modèle le dit, mais ne prolonge aucune tendance.", "Beyond the points, the curve returns to its mean and the band to its starting level: the model says so, but extends no trend.") },
      ]}
      know={[
        tr("Le calcul demande de factoriser une matrice n × n : un temps de l’ordre de n³. Au-delà de quelques milliers de points, il faut des approximations.", "The computation requires factoring an n × n matrix: a time of the order of n³. Beyond a few thousand points, approximations are needed."),
        tr("La moyenne d’un processus gaussien est une somme de noyaux centrés sur les points, comme la frontière d’une machine à vecteurs de support à noyau : c’est la régression à noyau avec, en plus, une incertitude.", "The mean of a Gaussian process is a sum of kernels centred on the points, like the boundary of a kernel support vector machine: it is kernel regression with, on top, an uncertainty."),
        tr("D’autres noyaux donnent d’autres courbes : périodiques, moins lisses (Matérn), ou une droite (le noyau linéaire).", "Other kernels give other curves: periodic ones, less smooth ones (Matern), or a line (the linear kernel)."),
      ]}
      see={[
        { to: "/svm-noyau", name: tr("SVM à noyau", "Kernel SVM") },
        { to: "/regression-lineaire", name: tr("Régression linéaire", "Linear regression") },
        { to: "/regression-quantile", name: tr("Régression quantile", "Quantile regression") },
        { to: "/biais-variance", name: tr("Biais et variance", "Bias and variance") },
      ]}
      source={tr("Source : Rasmussen et Williams, « Gaussian Processes for Machine Learning », MIT Press, 2006 (libre d’accès). Points simulés, calculs en JavaScript dans votre navigateur.",
        "Source: Rasmussen and Williams, “Gaussian Processes for Machine Learning”, MIT Press, 2006 (free to read). Simulated points, computed in JavaScript in your browser.")} />
  );
}

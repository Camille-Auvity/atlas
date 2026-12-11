import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of kernels, to revise from. */
export function KernelsMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Un noyau k(a, b) mesure la ressemblance de deux points, et la machine à vecteurs de support n’utilise rien d’autre. Changer de noyau change la forme de la frontière : une droite pour le noyau linéaire, une courbe pour un noyau polynomial ou gaussien, sans écrire les colonnes que ces noyaux supposent.",
        "A kernel k(a, b) measures how alike two points are, and the support vector machine uses nothing else. Changing the kernel changes the shape of the boundary: a line for the linear kernel, a curve for a polynomial or Gaussian kernel, without writing the columns these kernels assume.")}
      formula={<>f(x) = Σ α<sub>i</sub> y<sub>i</sub> k(x<sub>i</sub>, x) + b, k(a, b) = exp(−γ‖a − b‖²) ou (1 + a·b)<sup>d</sup></>}
      formulaNote={tr("La somme ne porte que sur les vecteurs de support, de poids αᵢ. γ est la portée du noyau gaussien : grand, chaque point n’en influence que quelques voisins ; petit, tout le monde ressemble à tout le monde. d est le degré du noyau polynomial.",
        "The sum only runs over the support vectors, with weights αᵢ. γ is the reach of the Gaussian kernel: large, each point only influences a few neighbours; small, everyone looks like everyone. d is the degree of the polynomial kernel.")}
      use={[
        tr("Des classes qu’une droite sépare mal, avec quelques centaines à quelques milliers de points : un noyau gaussien est le premier choix.", "Classes that a line separates poorly, with a few hundred to a few thousand points: a Gaussian kernel is the first choice."),
        tr("Quand on sait comparer deux objets sans les mettre en colonnes (textes, séquences, graphes) : on écrit un noyau pour eux, et la machine reste la même.", "When you can compare two objects without putting them in columns (texts, sequences, graphs): you write a kernel for them, and the machine stays the same."),
      ]}
      pitfalls={[
        { name: tr("Un noyau trop large", "A kernel too wide"), text: tr("Un γ trop petit fait ressembler tous les points : la frontière reste presque droite, même avec un noyau gaussien.", "A γ too small makes all points look alike: the boundary stays almost straight, even with a Gaussian kernel.") },
        { name: tr("Un noyau trop étroit", "A kernel too narrow"), text: tr("Un γ trop grand fait une île par point : l’erreur d’entraînement tombe à 0 et celle sur de nouveaux points monte.", "A γ too large makes an island per point: the training error falls to 0 and the error on new points rises.") },
        { name: tr("Colonnes à des échelles différentes", "Columns on different scales"), text: tr("Un noyau gaussien ne mesure que des distances : une colonne en grandes unités écrase les autres. Standardisez-les avant.", "A Gaussian kernel only measures distances: a column in big units crushes the others. Standardise them first.") },
        { name: tr("Choisir sans validation", "Choosing without validation"), text: tr("γ et C se compensent : un grand γ avec un petit C peut valoir un petit γ avec un grand C. Cherchez le couple sur des points de validation, puis jugez sur de nouveaux points.", "γ and C make up for each other: a large γ with a small C can be worth a small γ with a large C. Search for the pair on validation points, then judge on new points.") },
      ]}
      know={[
        tr("Le calcul du noyau entre tous les points coûte un temps de l’ordre du carré du nombre de points : la méthode s’essouffle au-delà de quelques dizaines de milliers.", "Computing the kernel between all the points takes a time of the order of the square of the number of points: the method runs out of breath beyond a few tens of thousands."),
        tr("Un noyau doit être une vraie ressemblance (une matrice de Gram symétrique et semi-définie positive) pour valoir un produit scalaire quelque part.", "A kernel must be a real similarity (a symmetric, positive semi-definite Gram matrix) to equal a dot product somewhere."),
        tr("Les mêmes noyaux servent à la régression à noyau et au processus gaussien, qui est la fiche suivante de ce thème.", "The same kernels serve kernel regression and the Gaussian process, which is the next fiche of this theme."),
      ]}
      see={[
        { to: "/svm", name: tr("Vecteurs de support (SVM)", "Support vector machines (SVM)") },
        { to: "/mise-a-l-echelle", name: tr("Mise à l’échelle des variables", "Feature scaling") },
        { to: "/ridge", name: tr("Ridge (L2)", "Ridge (L2)") },
        { to: "/k-plus-proches-voisins", name: tr("k plus proches voisins", "k-nearest neighbors") },
      ]}
      source={tr("Source : Boser, Guyon et Vapnik (1992) pour l’astuce du noyau ; Cortes et Vapnik (1995) pour la marge souple. Points simulés, calculs en JavaScript dans votre navigateur.",
        "Source: Boser, Guyon and Vapnik (1992) for the kernel trick; Cortes and Vapnik (1995) for the soft margin. Simulated points, computed in JavaScript in your browser.")} />
  );
}

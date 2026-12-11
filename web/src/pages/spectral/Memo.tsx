import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of spectral clustering, to revise from. */
export function SpectralMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Le clustering spectral ne mesure pas la distance au centre d’un groupe : il relie chaque point à ses plus proches voisins, puis coupe le graphe là où il tient le moins. Il retrouve ainsi des groupes de forme quelconque, croissants ou anneaux, que k-means coupe en deux.",
        "Spectral clustering does not measure the distance to the centre of a group: it links each point to its nearest neighbours, then cuts the graph where it holds the least. It thus finds groups of any shape, crescents or rings, that k-means cuts in two.")}
      formula={<>L = I − D<sup>−1/2</sup> W D<sup>−1/2</sup></>}
      formulaNote={tr("W est la matrice des poids des liens entre voisins, D la matrice diagonale de leurs sommes (les degrés). Les k plus petites valeurs propres de L comptent les morceaux presque séparés du graphe ; on place chaque point selon ses coordonnées sur les k premiers vecteurs propres, on ramène chaque ligne à une longueur 1, puis on lance k-means sur ces lignes.",
        "W is the matrix of the weights of the links between neighbours, D the diagonal matrix of their sums (the degrees). The k smallest eigenvalues of L count the nearly separate pieces of the graph; each point is placed by its coordinates on the first k eigenvectors, each row is brought to length 1, then k-means is run on these rows.")}
      use={[
        tr("Des groupes dont la forme n’est pas celle d’une boule (croissants, anneaux, spirales), mais que l’on voit tenir par leurs voisins.", "Groups whose shape is not a ball (crescents, rings, spirals), but that you can see hold together through their neighbours."),
        tr("Quand l’on a déjà un graphe : un réseau d’amis, de citations, de pages, dont on cherche les communautés.", "When you already have a graph: a network of friends, citations, pages, whose communities you are looking for."),
      ]}
      pitfalls={[
        { name: tr("Trop peu de voisins", "Too few neighbours"), text: tr("Le graphe se défait en îlots sans lien : les valeurs propres comptent ces îlots, pas les groupes, et k-means sépare des miettes.", "The graph falls apart into islands with no link: the eigenvalues count these islands, not the groups, and k-means separates crumbs.") },
        { name: tr("Trop de voisins", "Too many neighbours"), text: tr("Des liens traversent d’un groupe à l’autre : le graphe n’a plus de coupe nette, et les groupes se mêlent.", "Links cross from one group to the other: the graph no longer has a clean cut, and the groups mingle.") },
        { name: tr("Un mauvais nombre de groupes", "A wrong number of groups"), text: tr("Il se choisit, comme pour k-means. Le saut des valeurs propres aide quand les groupes sont bien séparés, pas quand ils sont minces et allongés.", "It is chosen, as for k-means. The jump of the eigenvalues helps when the groups are well separated, not when they are thin and long.") },
        { name: tr("Un coût cubique", "A cubic cost"), text: tr("Chercher les vecteurs propres d’une matrice n × n prend un temps de l’ordre de n³ : on s’arrête vite vers quelques milliers de points, sauf à n’en calculer que les premiers.", "Finding the eigenvectors of an n × n matrix takes a time of the order of n³: you soon stop at a few thousand points, unless you compute only the first ones.") },
      ]}
      know={[
        tr("Le graphe est ici celui de UMAP, pondéré à l’échelle de chaque point ; on peut aussi prendre un graphe à seuil de distance ou un noyau gaussien.", "The graph here is UMAP's, weighted on each point's own scale; a distance threshold graph or a Gaussian kernel can also be used."),
        tr("Couper un graphe en deux en minimisant le poids coupé, rapporté au poids de chaque morceau (la coupe normalisée), est un problème difficile ; les vecteurs propres en donnent une relaxation que l’on sait résoudre.", "Cutting a graph in two while minimising the weight cut, relative to the weight of each piece (the normalised cut), is a hard problem; the eigenvectors give a relaxation that can be solved."),
        tr("Sur des groupes en boules bien séparées, k-means fait aussi bien pour bien moins cher.", "On well separated balls, k-means does as well for far less."),
      ]}
      see={[
        { to: "/k-means", name: "k-means" },
        { to: "/umap", name: "UMAP" },
        { to: "/dbscan", name: "DBSCAN" },
        { to: "/classification-hierarchique", name: tr("Classification hiérarchique", "Hierarchical clustering") },
      ]}
      source={tr("Sources : Shi et Malik, « Normalized Cuts and Image Segmentation », 2000 ; Ng, Jordan et Weiss, « On Spectral Clustering », 2001 ; von Luxburg, « A Tutorial on Spectral Clustering », 2007. Points simulés, calculs en JavaScript dans votre navigateur.",
        "Sources: Shi and Malik, “Normalized Cuts and Image Segmentation”, 2000; Ng, Jordan and Weiss, “On Spectral Clustering”, 2001; von Luxburg, “A Tutorial on Spectral Clustering”, 2007. Simulated points, computed in JavaScript in your browser.")} />
  );
}

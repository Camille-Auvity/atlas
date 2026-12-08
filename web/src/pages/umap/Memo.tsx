import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of UMAP, to revise from. */
export function UmapMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("UMAP relie chaque observation à ses voisines, d’un lien d’autant plus faible qu’elles sont loin, puis cherche sur une feuille des positions où les points liés se retrouvent proches et les autres à l’écart.",
        "UMAP links each observation to its neighbors, with a link that is weaker the farther they are, then looks for positions on a sheet where linked points end up close and the others apart.")}
      formula={<>w<sub>j|i</sub> = exp(−max(0, d<sub>ij</sub> − ρ<sub>i</sub>) / σ<sub>i</sub>)</>}
      formulaNote={tr("Le poids donné à un voisin j : le plus proche (à la distance ρ) compte toujours pour 1, les suivants de moins en moins, selon la largeur σ propre à chaque point. Les deux sens d’un lien sont réunis en un seul.", "The weight given to a neighbor j: the nearest (at distance ρ) always counts for 1, the next ones less and less, following the width σ of each point. The two directions of a link are joined into one.")}
      use={[
        tr("On veut un dessin des observations à beaucoup de variables, plus rapide à calculer que t-SNE sur de grands jeux.", "You want a picture of observations with many features, faster to compute than t-SNE on big datasets."),
        tr("On explore des groupes, avec un graphe de voisins qu’on peut regarder.", "You explore groups, with a neighbor graph you can look at."),
        tr("On veut régler l’écart des paquets sur la carte (distance minimale).", "You want to set the spacing of the clumps on the map (minimum distance)."),
      ]}
      pitfalls={[
        { name: tr("Trop peu de voisins", "Too few neighbors"), text: tr("Le graphe tombe en morceaux : la carte montre des paquets qui n’existent pas.", "The graph falls into pieces: the map shows clumps that do not exist.") },
        { name: tr("Une distance minimale à zéro", "A minimum distance of zero"), text: tr("Les points se tassent en paquets serrés, où l’on ne distingue plus rien : la distance minimale règle le dessin.", "The points pack into tight clumps where nothing can be told apart: the minimum distance sets the look of the drawing.") },
        { name: tr("Croire que l’ordre des groupes est gardé", "Believing the order of the groups is kept"), text: tr("Avec peu de voisins, une chaîne de groupes perd son ordre, et il change d’un tirage à l’autre ; on ne lit pas l’espace entre les paquets.", "With few neighbors, a chain of groups loses its order, and it changes from one draw to the next; you do not read the space between clumps.") },
        { name: tr("Lire la taille des paquets", "Reading the size of the clumps"), text: tr("Elle dépend de la distance minimale et du voisinage, pas de la taille réelle du groupe.", "It depends on the minimum distance and the neighborhood, not on the real size of the group.") },
      ]}
      know={[
        tr("On lit souvent qu’UMAP garde mieux que t-SNE la disposition d’ensemble : sur ces données, ce n’est pas acquis.", "You often read that UMAP keeps the overall layout better than t-SNE: on these data, that is not a given."),
        tr("La carte dépend du nombre de voisins, du départ et du tirage : essayez plusieurs réglages.", "The map depends on the number of neighbors, the start and the draw: try several settings."),
      ]}
      see={[
        { to: "/t-sne", name: "t-SNE" },
        { to: "/acp", name: tr("Analyse en composantes (PCA)", "Principal component analysis (PCA)") },
        { to: "/dbscan", name: "DBSCAN" },
        { to: "/k-means", name: "k-means" },
      ]}
      source={tr("Au-delà des diapositives : la séance 6 d’Introduction to Machine Learning traite la PCA et les autoencodeurs, pas UMAP. Données simulées ; le calcul, réécrit en JavaScript pour votre navigateur, reprend les règles de la bibliothèque umap-learn.",
        "Beyond the slides: session 6 of Introduction to Machine Learning covers PCA and autoencoders, not UMAP. Simulated data; the computation, rewritten in JavaScript for your browser, follows the rules of the umap-learn library.")} />
  );
}

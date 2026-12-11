import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the local outlier factor, to revise from. */
export function LofMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Le facteur local d’anomalie note chaque point par sa densité comparée à celle de ses k plus proches voisins : environ 1 pour un point comme ses voisins, bien au-dessus pour un point dans un endroit plus clairsemé qu’eux. Il juge chaque point contre son voisinage, pas contre tout le monde.",
        "The local outlier factor rates each point by its density compared with that of its k nearest neighbours: about 1 for a point like its neighbours, well above for a point in a sparser place than they are. It judges each point against its neighbourhood, not against everyone.")}
      formula={<>LOF<sub>k</sub>(a) = mean<sub>b ∈ N<sub>k</sub>(a)</sub> lrd(b) / lrd(a), lrd(a) = 1 / mean<sub>b</sub> max(d<sub>k</sub>(b), d(a, b))</>}
      formulaNote={tr("N_k(a) : les k plus proches voisins de a ; d_k(b) : la distance de b à son k-ième voisin ; lrd : la densité locale d’atteinte. Un k de quelques dizaines est un bon départ, au moins plus grand que le plus petit groupe d’anomalies que l’on craint.",
        "N_k(a): the k nearest neighbours of a; d_k(b): the distance from b to its k-th neighbour; lrd: the local reachability density. A k of a few dozen is a good start, at least larger than the smallest group of anomalies you fear.")}
      use={[
        tr("Repérer des points inhabituels dans des données dont la densité change d’une zone à l’autre (clients de villes et de campagnes, capteurs de régimes différents).", "Spot unusual points in data whose density changes from one area to another (clients from cities and the countryside, sensors in different regimes)."),
        tr("Examiner les points les plus suspects d’un jeu de données avant de l’utiliser, sans étiquette.", "Examine the most suspicious points of a data set before using it, without labels."),
        tr("Servir de point de comparaison à la forêt d’isolement : les deux se complètent, l’une par la densité, l’autre par les coupes.", "Serve as a point of comparison for the isolation forest: the two complement each other, one by density, the other by cuts."),
      ]}
      pitfalls={[
        { name: tr("Seuil à 1", "Threshold at 1"), text: tr("1 est le facteur d’un point comme ses voisins : le hasard met la moitié des points ordinaires au-dessus. Choisissez la part à signaler, ou un seuil bien au-dessus de 1, selon ce que vous pouvez examiner.", "1 is the factor of a point like its neighbours: chance puts half the ordinary points above it. Choose the share to flag, or a threshold well above 1, according to what you can examine.") },
        { name: tr("k plus petit que le groupe d’anomalies", "k smaller than the group of anomalies"), text: tr("Un petit groupe serré d’anomalies, de taille inférieure à k, se juge lui-même : ses points sont voisins les uns des autres et se ressemblent. Prenez k plus grand que la taille du groupe que vous craignez.", "A small tight group of anomalies, of size below k, judges itself: its points are neighbours of one another and are alike. Take k larger than the size of the group you fear.") },
        { name: tr("Des variables à échelles différentes", "Variables on different scales"), text: tr("Tout repose sur des distances : une colonne en grandes unités écrase les autres. Mettez les variables à l’échelle avant de calculer le facteur.", "Everything rests on distances: a column in large units crushes the others. Scale the variables before computing the factor.") },
      ]}
      know={[
        tr("En grande dimension, les distances se ressemblent toutes : le facteur perd son pouvoir de repérage. Réduisez les colonnes avant (par exemple avec une PCA).", "In high dimension, the distances all look alike: the factor loses its power to spot. Reduce the columns first (for example with a PCA)."),
        tr("Deux points identiques donnent une distance nulle, donc une densité infinie : retirez les doublons, ou ajoutez un peu de bruit.", "Two identical points give a zero distance, hence an infinite density: remove the duplicates, or add a little noise."),
      ]}
      see={[
        { to: "/isolation-forest", name: tr("Isolation forest", "Isolation forest") },
        { to: "/dbscan", name: tr("DBSCAN", "DBSCAN") },
        { to: "/k-plus-proches-voisins", name: tr("k plus proches voisins", "k nearest neighbours") },
        { to: "/mise-a-l-echelle", name: tr("Mise à l’échelle des variables", "Scaling variables") },
      ]}
      source={tr("Source : Breunig, Kriegel, Ng et Sander, « LOF: Identifying Density-Based Local Outliers », ACM SIGMOD, 2000. Données simulées, calculs en JavaScript dans votre navigateur.",
        "Source: Breunig, Kriegel, Ng and Sander, “LOF: Identifying Density-Based Local Outliers”, ACM SIGMOD, 2000. Simulated data, computed in JavaScript in your browser.")} />
  );
}

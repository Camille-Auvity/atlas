import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of the isolation forest, to revise from. */
export function IsolationMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Une forêt d’isolement repère les anomalies sans étiquette : chaque arbre coupe au hasard un petit échantillon jusqu’à isoler les points, et un point isolé en peu de coupes, en moyenne sur beaucoup d’arbres, a un score élevé.",
        "An isolation forest spots anomalies without labels: each tree cuts a small sample at random until the points are isolated, and a point isolated in few cuts, on average over many trees, has a high score.")}
      formula={<>s(x) = 2<sup>−E[h(x)] / c(ψ)</sup>, c(ψ) = 2(ln(ψ − 1) + {tr("0,5772", "0.5772")}) − 2(ψ − 1)/ψ</>}
      formulaNote={tr("h(x) : coupes pour isoler x, plus c(n) pour les n points restés dans sa feuille ; ψ : points par arbre (256 par défaut) ; 100 arbres suffisent en général. s ≈ 0,5 pour un point moyen, vers 1 pour une anomalie, sous 0,5 pour un point enfoui.",
        "h(x): cuts to isolate x, plus c(n) for the n points left in its leaf; ψ: points per tree (256 by default); 100 trees are usually enough. s ≈ 0.5 for an average point, towards 1 for an anomaly, below 0.5 for a buried point.")}
      use={[
        tr("Repérer des transactions, des capteurs ou des clients inhabituels, quand on n’a pas ou presque pas d’exemples d’anomalies étiquetés.", "Spot unusual transactions, sensors or clients, when there are few or no labelled examples of anomalies."),
        tr("Nettoyer des données avant un modèle : écarter ou examiner les points au score le plus haut.", "Clean data before a model: set aside or inspect the points with the highest score."),
        tr("Traiter de grands tableaux : les arbres sont petits, et il n’y a ni distances ni densités à calculer.", "Handle large tables: the trees are small, and there are no distances or densities to compute."),
      ]}
      pitfalls={[
        { name: tr("Seuil à 0,5", "Threshold at 0.5"), text: tr("Le score n’est pas une probabilité : 0,5 est le score d’un point moyen, et souvent bien plus de points le dépassent que d’anomalies. Choisissez la part à signaler (le paramètre « contamination ») ou un seuil, selon ce que vous pouvez examiner.", "The score is not a probability: 0.5 is the score of an average point, and often far more points exceed it than there are anomalies. Choose the share to flag (the “contamination” parameter) or a threshold, according to what you can examine.") },
        { name: tr("Un groupe d’anomalies qui se cache", "A group of anomalies that hides"), text: tr("Avec beaucoup de points par arbre, un groupe serré d’anomalies s’entoure lui-même et s’isole mal. Un échantillon plus petit le fait ressortir, mais trop petit, l’arbre ne voit plus la forme des données : essayez plusieurs tailles.", "With many points per tree, a tight group of anomalies surrounds itself and is hard to isolate. A smaller sample brings it out, but too small, the tree no longer sees the shape of the data: try several sizes.") },
        { name: tr("Trop peu d’arbres", "Too few trees"), text: tr("Un arbre ne voit que quelques points et tire ses coupes au hasard : le classement bouge d’un tirage à l’autre. Prenez au moins une centaine d’arbres et vérifiez que le classement ne bouge plus quand on change la graine.", "A tree sees only a few points and draws its cuts at random: the ranking moves from one draw to the next. Take at least a hundred trees and check that the ranking no longer moves when the seed changes.") },
      ]}
      know={[
        tr("Les coupes sont parallèles aux axes : autour d’un nuage en diagonale, des bandes de score élevé suivent les axes. Pivoter les données, ou ajouter des combinaisons de colonnes, peut aider.", "The cuts are parallel to the axes: around a diagonal cloud, bands of high score follow the axes. Rotating the data, or adding combinations of columns, can help."),
        tr("Les colonnes inutiles dilueront le score : une coupe sur une colonne qui ne dit rien isole des points au hasard.", "Useless columns dilute the score: a cut on a column that says nothing isolates points at random."),
      ]}
      see={[
        { to: "/extra-trees", name: tr("Extra-trees", "Extra-trees") },
        { to: "/foret-aleatoire", name: tr("Forêt aléatoire", "Random forest") },
        { to: "/dbscan", name: tr("DBSCAN", "DBSCAN") },
      ]}
      source={tr("Source : Liu, Ting et Zhou, « Isolation Forest », IEEE ICDM, 2008. Données simulées, calculs en JavaScript dans votre navigateur.",
        "Source: Liu, Ting and Zhou, “Isolation Forest”, IEEE ICDM, 2008. Simulated data, computed in JavaScript in your browser.")} />
  );
}

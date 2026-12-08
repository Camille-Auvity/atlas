import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of t-SNE, to revise from. */
export function TsneMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("t-SNE dessine sur une feuille des observations à beaucoup de variables, en gardant chacune auprès de ses voisines : on mesure qui est proche de qui au départ, puis on déplace des points jusqu’à ce que la carte lui ressemble.",
        "t-SNE draws observations with many features on a sheet, keeping each next to its neighbors: you measure who is close to whom at the start, then move points around until the map looks like it.")}
      formula={<>KL = Σ p<sub>ij</sub> log(p<sub>ij</sub> / q<sub>ij</sub>)</>}
      formulaNote={tr("L’écart entre les poids de voisinage au départ (p, des cloches de largeur σ) et ceux lus sur la carte (q, une courbe de Student) : la carte se déplace pour le réduire.", "The gap between the neighborhood weights at the start (p, bells of width σ) and those read on the map (q, a Student curve): the map moves to reduce it.")}
      use={[
        tr("On veut voir si des observations à beaucoup de variables forment des groupes.", "You want to see whether observations with many features form groups."),
        tr("On explore : un dessin pour se faire une idée, avant un vrai modèle.", "You are exploring: a picture to get an idea, before a real model."),
        tr("Les voisinages comptent plus que les grandes distances.", "Neighborhoods matter more than large distances."),
      ]}
      pitfalls={[
        { name: tr("Une perplexité trop faible", "A perplexity too low"), text: tr("Chaque point n’écoute que quelques voisins : les groupes se brisent en petits paquets. Essayez plusieurs valeurs.", "Each point listens to only a few neighbors: the groups break into small clumps. Try several values.") },
        { name: tr("Une descente arrêtée trop tôt", "A descent stopped too early"), text: tr("Les groupes ne se déplient qu’une fois l’exagération levée : laissez la descente aller jusqu’au bout.", "The groups only unfold once the exaggeration is lifted: let the descent run to the end.") },
        { name: tr("Lire l’espace entre les groupes", "Reading the space between groups"), text: tr("La carte ne garde pas l’ordre ni les distances entre paquets : l’espace vide ne dit pas à quel point ils diffèrent.", "The map keeps neither the order nor the distances between clumps: the empty space does not say how different they are.") },
        { name: tr("Lire la taille des groupes", "Reading the size of groups"), text: tr("Chaque cloche s’adapte à son entourage : un groupe serré et un groupe étalé peuvent occuper la même place.", "Each bell adapts to its surroundings: a tight group and a spread-out group can take up the same room.") },
        { name: tr("Un seul tirage", "A single draw"), text: tr("Le départ est au hasard : essayez plusieurs tirages avant de croire un dessin.", "The start is random: try several draws before trusting a picture.") },
      ]}
      know={[
        tr("t-SNE ne fournit pas de formule : une nouvelle observation oblige à recalculer la carte.", "t-SNE provides no formula: a new observation means recomputing the map."),
        tr("Face à la PCA, t-SNE garde plus de voisins ; la PCA garde mieux les grandes directions et l’ordre des groupes.", "Against PCA, t-SNE keeps more neighbors; PCA better keeps the large directions and the order of the groups."),
      ]}
      see={[
        { to: "/acp", name: tr("Analyse en composantes (PCA)", "Principal component analysis (PCA)") },
        { to: "/umap", name: "UMAP" },
        { to: "/k-means", name: "k-means" },
        { to: "/autoencodeur", name: tr("Autoencodeur", "Autoencoder") },
      ]}
      source={tr("Au-delà des diapositives : la séance 6 d’Introduction to Machine Learning traite la PCA et les autoencodeurs, pas t-SNE. Données simulées, calculs en JavaScript dans votre navigateur.", "Beyond the slides: session 6 of Introduction to Machine Learning covers PCA and autoencoders, not t-SNE. Simulated data, computed in JavaScript in your browser.")} />
  );
}

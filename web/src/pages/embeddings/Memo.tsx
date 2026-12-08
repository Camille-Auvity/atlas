import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of word embeddings, to revise from. */
export function EmbeddingsMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Un plongement représente chaque mot par une liste de nombres, un vecteur : deux mots employés avec les mêmes voisins reçoivent des vecteurs proches. Les coordonnées s’obtiennent en comptant les voisins puis en pondérant les comptes, ou s’apprennent en devinant les voisins de chaque mot.",
        "An embedding represents each word by a list of numbers, a vector: two words used with the same neighbors get close vectors. The coordinates are obtained by counting the neighbors and weighting the counts, or learned by guessing the neighbors of each word.")}
      formula={tr(<>PPMI = max(0, log₂(observé / attendu)) ; cos(u, v) = u · v / (‖u‖ ‖v‖)</>, <>PPMI = max(0, log₂(observed / expected)); cos(u, v) = u · v / (‖u‖ ‖v‖)</>)}
      formulaNote={tr("« attendu » est le compte que donnerait le hasard : le total du mot, fois le total du voisin, divisé par le nombre de paires. Le cosinus vaut 1 pour deux vecteurs de même direction et 0 pour deux vecteurs à angle droit.",
        "“expected” is the count chance would give: the total of the word, times the total of the neighbor, divided by the number of pairs. The cosine is 1 for two vectors in the same direction and 0 for two vectors at a right angle.")}
      use={[
        tr("Donner une représentation numérique à des mots, pour qu’un modèle puisse les lire : le sens se lit dans les voisins.", "Giving words a numerical representation so that a model can read them: the meaning is read in the neighbors."),
        tr("Chercher les mots les plus proches d’un mot, ou calculer avec eux : roi − homme + femme.", "Looking for the words closest to a word, or computing with them: king − man + woman."),
        tr("Beaucoup de texte : les vecteurs appris ne valent que par la quantité de phrases qu’ils ont vues.", "A lot of text: learned vectors are only as good as the number of sentences they have seen."),
      ]}
      pitfalls={[
        { name: tr("La fenêtre", "The window"), text: tr("Elle décide de ce qui compte comme voisin : trop large, elle ramasse les phrases voisines, qui parlent d’autre chose. Les comptes bruts sont dominés par les mots de tout le monde (« un », « une ») ; la PPMI les ramène à ce qui est plus fréquent que le hasard.", "It decides what counts as a neighbor: too wide, and it picks up the neighboring sentences, which talk about something else. Raw counts are dominated by everyone’s words (“a”); PPMI brings them back to what is more frequent than chance.") },
        { name: tr("La distance trompe", "Distance misleads"), text: tr("Un mot rare a de petits comptes : par la distance, il se rapproche de tout ce qui est petit, quel qu’en soit le sens. Comparez par l’angle (le cosinus).", "A rare word has small counts: by distance, it moves close to anything small, whatever its meaning. Compare by the angle (the cosine).") },
        { name: tr("Trop peu de coordonnées", "Too few coordinates"), text: tr("Avec deux nombres par mot, on ne peut pas ranger séparément la couronne, le sexe, l’âge et la famille : les analogies se trompent de mot.", "With two numbers per word, you cannot store royalty, gender, age and family separately: the analogies land on the wrong word.") },
        { name: tr("Un mot, un vecteur", "One word, one vector"), text: tr("Quel que soit son sens, un mot n’a qu’un vecteur : « avocat » le fruit et « avocat » le juriste sont confondus. L’attention des transformers répond à ce problème.", "Whatever its sense, a word has only one vector: “bank” the riverside and “bank” the lender are mixed up. The attention of transformers answers this problem.") },
        { name: tr("Ce que disent les textes", "What the texts say"), text: tr("Les vecteurs reproduisent les textes, préjugés compris. Ici le texte est minuscule et écrit pour la leçon ; les vrais plongements sont appris sur des milliards de mots, et leurs analogies sont moins nettes.", "Vectors reproduce the texts, biases included. Here the text is tiny and written for the lesson; real embeddings are learned on billions of words, and their analogies are less neat.") },
      ]}
      know={[
        tr("Le cosinus compare des directions : il ne tient pas compte de la fréquence d’un mot.", "The cosine compares directions: it ignores how frequent a word is."),
        tr("Les familles de mots se forment sans qu’on dise au programme quelles familles existent.", "The families of words form without the program being told which families exist."),
      ]}
      see={[
        { to: "/attention", name: tr("Attention et transformers", "Attention and transformers") },
        { to: "/acp", name: tr("Analyse en composantes principales", "Principal component analysis") },
        { to: "/reseaux-convolutifs", name: tr("Réseaux convolutifs", "Convolutional networks") },
      ]}
      source={tr("Introduction to Machine Learning annonce les plongements pour la séance 7 (« Embeddings: words and sentences as vectors »). Cette fiche a été écrite avant ses diapositives et va au-delà de ce que le cours en a dit jusque-là. Petit texte écrit par le code ; comptages et apprentissage (skip-gram avec exemples négatifs) en JavaScript dans votre navigateur.",
        "Introduction to Machine Learning announces embeddings for session 7 (“Embeddings: words and sentences as vectors”). This entry was written before its slides and goes beyond what the course has said about them so far. Short text written by the code, in French (the page glosses its words in English); counting and learning (skip-gram with negative examples) in JavaScript in your browser.")} />
  );
}

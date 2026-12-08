import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of attention, to revise from. */
export function AttentionMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("L’attention laisse chaque mot regarder les autres et décider lesquels comptent pour lui : sa question est comparée à la clé de chaque mot, le softmax change ces scores en poids, et le mot reçoit le mélange des valeurs selon ces poids. Un transformer répète ce calcul avec plusieurs têtes, sur des dizaines de couches.",
        "Attention lets each word look at the others and decide which ones matter to it: its query is compared with the key of every word, the softmax turns these scores into weights, and the word receives the mix of the values according to these weights. A transformer repeats this calculation with several heads, over dozens of layers.")}
      formula={tr(<>score = q · k / √d ; poids = softmax(scores) ; sortie = Σ poids × valeur</>, <>score = q · k / √d; weights = softmax(scores); output = Σ weight × value</>)}
      formulaNote={tr("q est la question du mot, k la clé de chaque mot, d le nombre de coordonnées des clés. Question, clé et valeur se calculent à partir du vecteur de chaque mot par trois tableaux de poids que l’apprentissage règle.",
        "q is the word’s query, k the key of each word, d the number of coordinates of the keys. Query, key and value are computed from each word’s vector through three tables of weights that learning sets.")}
      use={[
        tr("Un mot qui change de sens selon la phrase : un plongement lui donne un seul vecteur, l’attention le précise avec son contexte.", "A word that changes sense with the sentence: an embedding gives it one vector, attention refines it with its context."),
        tr("Lire une phrase où le mot utile est loin de celui qu’on traite : chaque mot peut regarder n’importe quel autre.", "Reading a sentence where the useful word is far from the one being processed: each word can look at any other."),
        tr("Peu de mots : chaque mot en regarde tous les autres, doubler la longueur du texte quadruple ce travail.", "Few words: each word looks at all the others, doubling the length of the text quadruples this work."),
      ]}
      pitfalls={[
        { name: tr("L’ordre perdu", "The lost order"), text: tr("Sans la place des mots, l’attention voit un sac : « un roi appelle une princesse » et « une princesse appelle un roi » se confondent. Il faut ajouter la place de chaque mot à son vecteur.", "Without the place of the words, attention sees a bag: “a king calls a princess” and “a princess calls a king” are confused. The place of each word has to be added to its vector.") },
        { name: tr("Lire l’avenir", "Reading the future"), text: tr("Pour apprendre à écrire, un mot ne doit pas voir ceux qui le suivent : sans masque, la perte d’entraînement est flatteuse, et le modèle laissé seul écrit presque tout de travers.", "To learn to write, a word must not see those that follow it: without a mask, the training loss is flattering, and the model left alone writes almost everything wrong.") },
        { name: tr("Un seul mot rafle tout", "One word takes all"), text: tr("Sans la division par √d, les scores s’étalent quand les vecteurs grandissent : le softmax donne presque tout à un seul mot et n’a plus de pente pour apprendre.", "Without the division by √d, the scores spread out as the vectors grow: the softmax gives almost everything to a single word and has no slope left to learn from.") },
        { name: tr("Les poids ne sont pas des raisons", "Weights are not reasons"), text: tr("Un poids d’attention dit où le modèle prend de l’information, pas pourquoi il répond ainsi.", "An attention weight says where the model takes information from, not why it answers as it does.") },
        { name: tr("Le regard vers l’avenir du test", "The glance at the future in the test"), text: tr("Un modèle de langue entraîné sur des textes récents « sait » déjà ce qui a suivi un vieux titre de presse : un test sur le passé en devient trop beau.", "A language model trained on recent texts already “knows” what followed an old news headline: a test on the past becomes too good to be true.") },
      ]}
      know={[
        tr("Un transformer fait tourner plusieurs têtes à la fois, ajoute leur résultat au vecteur du mot, le passe dans un petit réseau dense et recommence sur des dizaines de couches.", "A transformer runs several heads at once, adds their result to the word’s vector, passes it through a small dense network and starts again over dozens of layers."),
        tr("Les grands modèles de langue sont cette recette, à très grande échelle.", "Large language models are this recipe, at a very large scale."),
      ]}
      see={[
        { to: "/plongements-de-mots", name: tr("Plongements de mots", "Word embeddings") },
        { to: "/softmax", name: "Softmax" },
        { to: "/reseau-de-neurones", name: tr("Réseau de neurones", "Neural network") },
      ]}
      source={tr("Introduction to Machine Learning présente les transformers en quelques lignes à la séance 5 (« Each word looks at all the others ») et annonce l’attention pour la séance 7. Cette fiche a été écrite avant ses diapositives et va au-delà de ce que le cours en a dit jusque-là. Phrases fabriquées par le code ; deux petites têtes d’attention entraînées en JavaScript dans votre navigateur.",
        "Introduction to Machine Learning presents transformers in a few lines in session 5 (“Each word looks at all the others”) and announces attention for session 7. This entry was written before its slides and goes beyond what the course has said so far. Sentences made by the code; two small attention heads trained in JavaScript in your browser.")} />
  );
}

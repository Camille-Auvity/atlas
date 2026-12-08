import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, SKY } from "../../components/lab/view";
import { OPENING, senseRun } from "../../lib/challenges/attention";
import { shown } from "../../lib/demos/attention";
import { fixed } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { BY_HAND, HAND, two } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the formula live, an attention by hand, the transformer and the pitfalls. */
export function Deeper(): JSX.Element {
  const opening = senseRun(OPENING.sense, OPENING.insist);
  const clue = opening.words.indexOf(opening.top!);
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Un plongement donne à « avocat » un seul vecteur, pour le fruit comme pour le juriste. C’est la phrase qui tranche.",
          "An embedding gives “avocat” (French for both the fruit and the lawyer) a single vector, whichever it means. The sentence settles it.")}</p>
        <p>{tr("L’attention laisse le mot aller chercher ailleurs dans la phrase ce qui lui manque. Il pose une question ; les mots dont la clé y répond bien lui transmettent leur valeur.",
          "Attention lets the word go and fetch, elsewhere in the sentence, what it lacks. It asks a question; the words whose key answers it well pass it their value.")}</p>
        <p>{tr("Question, clé et valeur se calculent à partir du vecteur de chaque mot, par trois tableaux de poids que l’apprentissage règle.",
          "Question, key and value are computed from each word’s vector, through three tables of weights that learning sets.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>score = q · k / √d</>} name={tr(`de « avocat » pour « ${opening.top} »`, `of “avocat” for “${shown(opening.top!)}”`)} value={two(opening.scores[clue])} color={SKY} />
          <span>,</span>
          <Term expr={<>poids = softmax(scores)</>} name={tr(`celui de « ${opening.top} »`, `that of “${shown(opening.top!)}”`)} value={two(opening.weights[clue])} color={AMBER} />
          <span>,</span>
          <Term expr={<>sortie = Σ poids × valeur</>} name={tr("part « justice » de la sortie", "“justice” part of the output")} value={two(opening.mix[0])} color={CORAL} />
        </div>
        <p>{tr("d est le nombre de coordonnées des clés. Sans la division par √d, les scores s’étalent quand d grandit, le softmax donne presque tout à un seul mot et n’a plus de pente pour apprendre.",
          "d is the number of coordinates of the keys. Without the division by √d, the scores spread out as d grows, the softmax gives almost everything to a single word and has no slope left to learn from.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr("Une question de quatre nombres, (1 ; 1 ; 1 ; 1), face à trois mots dont les clés donnent des produits de 4, 2 et 0. On divise par √4.", "A question of four numbers, (1, 1, 1, 1), facing three words whose keys give products of 4, 2 and 0. We divide by √4.")}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Une attention à la main", "Attention worked by hand")}>
            <thead><tr><th scope="col">{tr("mot", "word")}</th><th scope="col">score</th><th scope="col">e<sup>score</sup></th><th scope="col">{tr("poids", "weight")}</th><th scope="col">{tr("valeur", "value")}</th></tr></thead>
            <tbody>{HAND.map(([name, ...cells]) => <tr key={name}><th scope="row">{name}</th>{cells.map((cell, i) => <td key={i} className="whole">{cell}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <p>{tr(<>Chaque poids est son exponentielle divisée par leur somme, 11,11. La sortie vaut {fixed(BY_HAND.output[0], 1)} : la somme des poids fois les valeurs, calculée avant d’arrondir.</>,
          <>Each weight is its exponential divided by their sum, 11.11. The output is {fixed(BY_HAND.output[0], 1)}: the sum of the weights times the values, computed before rounding.</>)}</p>
      </section>
      <section>
        <h2>{tr("D’une tête à un transformer", "From one head to a transformer")}</h2>
        <p>{tr("Un transformer fait tourner plusieurs têtes à la fois, chacune avec ses questions. Il ajoute leur résultat au vecteur du mot, le fait passer dans un petit réseau dense, le remet à l’échelle, et recommence sur des dizaines de couches.", "A transformer runs several heads at once, each with its own questions. It adds their result to the word’s vector, passes it through a small dense network, rescales it, and starts again over dozens of layers.")}</p>
        <p>{tr("La place de chaque mot est ajoutée à son vecteur. Pour apprendre à écrire, le modèle devine le mot suivant, ceux d’après étant cachés par un masque. Les grands modèles de langue sont cette recette, à très grande échelle.", "The place of each word is added to its vector. To learn to write, the model guesses the next word, the ones after it being hidden by a mask. Large language models are this recipe, at a very large scale.")}</p>
        <p>{tr("Ici, il n’y a qu’une tête, sans réseau dense, huit nombres par mot, et des phrases d’un seul moule.", "Here there is only one head, no dense network, eight numbers per word, and sentences all cast in the same mold.")}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "Pitfalls")}</h2>
        <p>{tr("Sans la place des mots, l’attention voit un sac : « le chat suit le chien » et « le chien suit le chat » se confondent.", "Without the place of the words, attention sees a bag: “the cat follows the dog” and “the dog follows the cat” are confused.")}</p>
        <p>{tr("Le cours prévient d’un autre regard vers l’avenir : un modèle de langue entraîné sur des textes récents « sait » déjà ce qui a suivi un vieux titre de presse. Un test sur le passé en devient trop beau.", "The course warns of another glance at the future: a language model trained on recent texts already “knows” what followed an old news headline. A test on the past becomes too good to be true.")}</p>
        <p>{tr("Un poids d’attention dit où le modèle prend de l’information, pas pourquoi il répond ainsi.", "An attention weight says where the model takes information from, not why it answers as it does.")}</p>
        <p>{tr("Le résultat dépend des nombres de départ : avec d’autres tirages, le modèle masqué de cette fiche n’apprend pas toujours à répondre en trente passages.", "The result depends on the starting numbers: with other draws, the masked model of this entry does not always learn to answer in thirty passes.")}</p>
        <p>{tr("Chaque mot en regarde tous les autres : doubler la longueur d’un texte quadruple ce travail.", "Each word looks at all the others: doubling the length of a text quadruples this work.")}</p>
      </section>
    </div>
  );
}

import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, SKY } from "../../components/lab/view";
import { countRun, OPENING } from "../../lib/challenges/embeddings";
import { shown } from "../../lib/demos/embeddings";
import { tr } from "../../lib/i18n";
import { HAND, two } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the PPMI and the cosine live, a PPMI by hand and the pitfalls. */
export function Deeper(): JSX.Element {
  const first = countRun(OPENING.word, OPENING.window, "ppmi");
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Un ordinateur ne calcule qu’avec des nombres. On pourrait numéroter les mots, mais le numéro ne dirait rien de leur sens.", "A computer only computes with numbers. You could number the words, but the number would say nothing about their meaning.")}</p>
        <p>{tr("On connaît un mot par ses fréquentations : « reine » et « princesse » se disent près des mêmes mots. Il suffit de décrire chaque mot par ces fréquentations.", "You know a word by the company it keeps: “queen” and “princess” are said near the same words. All it takes is to describe each word by that company.")}</p>
        <p>{tr("Le cours prévoit d’aller des mots aux nombres par étapes : dictionnaires de mots positifs et négatifs en finance, sac de mots, plongements, puis transformers.", "The course plans to go from words to numbers in steps: dictionaries of positive and negative words in finance, bag of words, embeddings, then transformers.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={tr(<>PPMI = max(0, log₂(observé / attendu))</>, <>PPMI = max(0, log₂(observed / expected))</>)} name={tr(`pour « ${OPENING.word} » et « ${first.contexts[0].word} »`, `for “${shown(OPENING.word)}” and “${shown(first.contexts[0].word)}”`)} value={two(first.contexts[0].value)} color={SKY} />
          <span>,</span>
          <Term expr={<>cos = u · v / (‖u‖ ‖v‖)</>} name={tr(`entre « ${OPENING.word} » et « ${first.nearest[0].word} »`, `between “${shown(OPENING.word)}” and “${shown(first.nearest[0].word)}”`)} value={two(first.nearest[0].score)} color={AMBER} />
        </div>
        <p>{tr("« attendu » est le compte que donnerait le hasard : le total du mot, fois le total du voisin, divisé par le nombre de paires. Le cosinus vaut 1 pour deux vecteurs de même direction et 0 pour deux vecteurs à angle droit.", "“expected” is the count chance would give: the total of the word, times the total of the neighbor, divided by the number of pairs. The cosine is 1 for two vectors in the same direction and 0 for two vectors at a right angle.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr("Prenons des comptes ronds. Sur 1 000 paires de voisins, « reine » en occupe 40 ; « une » en occupe 200, « règne » 25 et « dort » 100.", "Let’s take round counts. Out of 1,000 pairs of neighbors, “queen” is in 40; “a” is in 200, “reigns” 25 and “sleeps” 100.")}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Une PPMI à la main", "A PPMI by hand")}>
            <thead><tr><th scope="col">{tr("voisin", "neighbor")}</th><th scope="col">{tr("attendu au hasard", "expected by chance")}</th><th scope="col">{tr("observé", "observed")}</th><th scope="col">PPMI</th></tr></thead>
            <tbody>{HAND.map(([name, expected, seen, value]) => <tr key={name}><th scope="row">{shown(name)}</th><td>{expected}</td><td className="whole">{seen}</td><td>{value}</td></tr>)}</tbody>
          </table>
        </div>
        <p>{tr("« règne » est plus rare que « une », mais bien plus parlant : on le trouve huit fois plus que ne le voudrait le hasard.", "“reigns” is rarer than “a”, but far more telling: it is found eight times more often than chance would have it.")}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "Pitfalls")}</h2>
        <p>{tr("La fenêtre décide de ce qui compte comme voisin. Trop large, elle ramasse des phrases qui parlent d’autre chose.", "The window decides what counts as a neighbor. Too wide, and it picks up sentences that talk about something else.")}</p>
        <p>{tr("La distance entre deux vecteurs dépend de leur longueur, donc de la fréquence des mots. L’angle s’en affranchit.", "The distance between two vectors depends on their length, hence on the frequency of the words. The angle gets around that.")}</p>
        <p>{tr("Un mot n’a qu’un vecteur, quel que soit son sens : « avocat » le fruit et « avocat » le juriste sont confondus. L’attention des transformers répond à ce problème.", "A word has only one vector, whatever its meaning: “bank” the riverside and “bank” the lender are mixed up. The attention of transformers answers this problem.")}</p>
        <p>{tr("Les vecteurs reproduisent ce que disent les textes, préjugés compris. Ici, le texte est minuscule et écrit pour la leçon ; les vrais plongements sont appris sur des milliards de mots, avec des centaines de coordonnées, et leurs analogies sont moins nettes.", "Vectors reproduce what texts say, biases included. Here, the text is tiny and written for the lesson; real embeddings are learned on billions of words, with hundreds of coordinates, and their analogies are less neat.")}</p>
      </section>
    </div>
  );
}

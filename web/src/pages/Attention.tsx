import { useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { AttentionMap, SensePlane } from "../components/lab/attentionCharts";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { WordBars } from "../components/lab/embeddingCharts";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, SKY } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  answerRun, ANSWER_EPOCHS, ATTENTION_CHALLENGES, DIM, HAND_SENTENCES, LEXICON, OPENING, PHRASES, READINGS, rootShape, SENSE_NAMES, senseRun, trialRun, UNSEEN, wordsRun,
  type AttentionChallenge, type AttentionKnobs, type FutureFix, type OrderFix, type RootFix,
} from "../lib/challenges/attention";
import { attend, QUESTIONS, said, SENTENCES, shown, type Question } from "../lib/demos/attention";
import { fixed, percentOf } from "../lib/format";
import { tr } from "../lib/i18n";
import { followReading, replyReading, senseReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "hand", name: tr("Question, clé, valeur", "Question, key, value") },
  { id: "learn", name: tr("Des poids appris", "Learned weights") },
  { id: "next", name: tr("Mot après mot", "Word by word") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  hand: tr("« Avocat » a deux sens. Pour trancher, il pose une question aux autres mots : chacun a une clé, qui dit quel indice il offre, et une valeur, qui dit vers quel sens il tire. Ici, ces nombres sont réglés à la main.",
    "In French, “avocat” means both a lawyer and an avocado. To decide, it asks the other words a question: each has a key, which says what clue it offers, and a value, which says which sense it pulls toward. Here, these numbers are set by hand."),
  learn: tr("Ici, plus rien n’est réglé à la main. Un petit modèle a appris à répondre à une question posée après une phrase : regardez où va son attention, passage après passage.",
    "Here, nothing is set by hand anymore. A small model has learned to answer a question asked after a sentence: watch where its attention goes, pass after pass."),
  next: tr("Le même calcul à chaque mot : chacun ne regarde que les mots déjà lus, et le modèle attend le suivant. C’est ainsi qu’un modèle de langue apprend à écrire.",
    "The same calculation at each word: each one looks only at the words already read, and the model expects the next. This is how a language model learns to write."),
};

/** A sentence as it is written: the article elided before « avocat » takes no space. */
const joined = (words: string[]) => words.map(shown).join(" ").replace("’ ", "’");
const SENSES: [number, string][] = HAND_SENTENCES.map((s, i) => [i, joined(s)]);
const ASKED_PHRASES: [number, string][] = PHRASES.map((p, i) => [i, said(...p, "agit").slice(0, 5).map(shown).join(" ")]);
const ASKED: [Question, string][] = [["agit", tr("Qui agit ?", "Who acts?")], ["subit", tr("Envers qui ?", "To whom?")]];
const READ_PHRASES: [number, string][] = READINGS.map((r, i) => [i, said(...r).slice(0, 5).map(shown).join(" ")]);
const ORDER_OPTIONS: [OrderFix, string][] = [
  ["none", tr("Rien", "Nothing")], ["wider", tr("Seize nombres par mot", "Sixteen numbers per word")],
  ["longer", tr("Trois fois plus de passages", "Three times as many passes")], ["positions", tr("Donner la place de chaque mot", "Give the place of each word")],
];
const FUTURE_OPTIONS: [FutureFix, string][] = [
  ["none", tr("Rien", "Nothing")], ["more", tr("Deux fois plus de phrases", "Twice as many sentences")],
  ["longer", tr("Deux fois plus de passages", "Twice as many passes")], ["mask", tr("Cacher les mots qui suivent", "Hide the words that follow")],
];
const ROOT_OPTIONS: [RootFix, string][] = [
  ["none", tr("Rien", "Nothing")], ["words", tr("Trente-deux mots à regarder", "Thirty-two words to look at")],
  ["shorter", tr("Des vecteurs de 32 nombres", "Vectors of 32 numbers")], ["root", tr("Diviser par √64", "Divide by √64")],
];

const SENTENCE = tr("Quelle phrase ?", "Which sentence?");
const INSIST = tr("Avec quelle insistance chercher des indices ?", "How hard to look for clues?");
const QUESTION = tr("Quelle question poser ?", "Which question to ask?");
const READ_SENTENCE = tr("Quelle phrase lire ?", "Which sentence to read?");
const READ = tr("Combien de mots ont été lus ?", "How many words have been read?");
const ORDER = tr("Que donner de plus au modèle ?", "What more to give the model?");
const FUTURE = tr("Que changer à l’entraînement ?", "What to change in training?");
const ROOT = tr("Que changer au calcul ?", "What to change in the calculation?");

const two = (v: number) => fixed(v, 2);
const ASKING: string[] = Object.values(QUESTIONS);
/** The names of the words in a chart's margin, too narrow for a whole question. */
const marked = (words: string[]) => words.map((w) => (ASKING.includes(w) ? "question" : shown(w)));
const percent = (v: number) => percentOf(v);

/** The example of the sheet: one question, three keys of four numbers, and a number for each value. */
const BY_HAND = attend([1, 1, 1, 1], [[1, 1, 1, 1], [1, 1, 0, 0], [0, 0, 0, 0]], [[10], [4], [0]]);
const HAND = ["A", "B", "C"].map((name, i) => [name, String(BY_HAND.scores[i]), two(Math.exp(BY_HAND.scores[i])), two(BY_HAND.weights[i]), ["10", "4", "0"][i]]);

function Stage({ challenge, knobs }: { challenge: AttentionChallenge; knobs: AttentionKnobs }): JSX.Element {
  const trial = trialRun(challenge.id, knobs);
  if (challenge.id === "root") {
    const shape = rootShape(knobs.root);
    return (
      <>
        <p className="muted small-text">{tr(`Deux questions tirées au hasard devant ${shape.words} mots : les huit poids les plus lourds.`, `Two questions drawn at random in front of ${shape.words} words: the eight heaviest weights.`)}</p>
        {trial.examples.map((weights, n) => (
          <WordBars key={n} most={1} colour={n === 0 ? SKY : AMBER} label={tr(`Les poids d’une question au hasard, essai ${n + 1}`, `The weights of a random question, trial ${n + 1}`)}
            bars={weights.map((value, i) => ({ word: `${tr("mot", "word")} ${i + 1}`, value })).sort((a, b) => b.value - a.value).slice(0, 8)} />
        ))}
      </>
    );
  }
  const writing = challenge.id === "future";
  return (
    <>
      <p className="muted small-text">{writing ? tr(`Dix des ${trial.total} phrases que le modèle écrit seul :`, `Ten of the ${trial.total} sentences the model writes on its own:`) : tr("Des phrases jamais vues, deux par deux, et la réponse du modèle :", "Sentences never seen, two by two, and the model’s answer:")}</p>
      <ul className="word-answers long" aria-label={writing ? tr("Les phrases écrites", "The sentences written") : tr("Les réponses", "The answers")}>
        {trial.rows.map((row, i) => (
          <li key={i} className={row.right ? "right" : "wrong"}>
            <span>{row.asked}{!writing && <> <span aria-hidden="true">→</span> <strong>{row.found}</strong></>}</span>
            <span>{row.right ? "✓" : "✗"}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function Attention(): JSX.Element {
  useDocumentTitle(tr("Atlas — Attention et transformers", "Atlas — Attention and transformers"));

  const [part, setPart] = useState<Part>("hand");
  const [sense, setSense] = useState(OPENING.sense);
  const [insist, setInsist] = useState(OPENING.insist);
  const [phrase, setPhrase] = useState(OPENING.phrase);
  const [question, setQuestion] = useState(OPENING.question);
  const [written, setWritten] = useState(OPENING.written);
  const [read, setRead] = useState(OPENING.read);
  const [broken, setBroken] = useState(() => untouched(ATTENTION_CHALLENGES));
  // Step 1 is the head before any pass.
  const player = useStepper(OPENING.epoch + 1, ANSWER_EPOCHS + 1, 350);
  const epoch = player.step - 1;

  const result = () => {
    if (part === "hand") {
      const run = senseRun(sense, insist);
      return (
        <ResultCard wide headline={[tr("Sens retenu", "Sense kept"), SENSE_NAMES[run.sense]]} reading={senseReading({ sense: run.sense === "indécis" ? run.sense : SENSE_NAMES[run.sense], top: run.top === null ? null : shown(run.top) })}
          figures={[[tr("Mot le plus regardé", "Most-attended word"), run.top === null ? tr("aucun", "none") : shown(run.top)], [tr("Son poids", "Its weight"), percent(run.most)]]} />
      );
    }
    if (part === "learn") {
      const run = answerRun(phrase, question, epoch);
      const looked = shown(run.words[run.looked]);
      return (
        <ResultCard wide headline={[tr("Réponse", "Answer"), shown(run.answer)]} reading={replyReading({ epoch, answer: shown(run.answer), expected: shown(run.expected), looked })}
          figures={[[tr("Mot le plus regardé", "Most-attended word"), looked], [tr("Phrases jamais vues réussies", "Unseen sentences solved"), tr(`${run.solved} sur ${UNSEEN}`, `${run.solved} out of ${UNSEEN}`)]]} />
      );
    }
    const run = wordsRun(written, read);
    const next = run.next[0];
    return (
      <ResultCard wide headline={[tr("Mot attendu", "Expected word"), shown(next.word)]} reading={followReading({ word: shown(next.word), p: next.p })}
        figures={[[tr("Probabilité", "Probability"), percent(next.p)], [tr("Mots lus", "Words read"), tr(`${read} sur 6`, `${read} out of 6`)]]} />
    );
  };

  const chart = () => {
    if (part === "hand") {
      const run = senseRun(sense, insist);
      const pulling = run.words.filter((w) => w !== "avocat" && LEXICON[w].value.some((v) => v > 0));
      return (
        <>
          <figure>
            <figcaption>{tr(<>Le poids que «&nbsp;avocat&nbsp;» donne à chaque mot de «&nbsp;{joined(run.words)}&nbsp;»</>, <>The weight “avocat” gives to each word of “{joined(run.words)}”</>)}</figcaption>
            <WordBars bars={run.words.map((w, i) => ({ word: shown(w), value: run.weights[i] }))} most={1} best={run.top === null ? undefined : shown(run.top)} label={tr("Les poids donnés à chaque mot", "The weights given to each word")} />
          </figure>
          <figure>
            <figcaption>{tr("Les valeurs des mots, et « avocat » après en avoir pris le mélange pondéré", "The values of the words, and “avocat” after taking their weighted mix")}</figcaption>
            <SensePlane values={pulling.map((w) => ({ word: shown(w), at: LEXICON[w].value }))} alone={LEXICON.avocat.value} mix={run.mix}
              label={tr("Les deux sens d’« avocat » : justice et cuisine", "The two senses of “avocat”: justice and cooking")} />
          </figure>
          <p className="muted small-text">{tr(`Question d’« avocat » : (${insist} ; 0). Clé : (force de l’indice ; mot-outil). Le score est leur produit divisé par √2, le softmax en fait des poids.`,
            `Question of “avocat”: (${insist}, 0). Key: (strength of the clue, function word). The score is their product divided by √2, and the softmax turns the scores into weights.`)}</p>
        </>
      );
    }
    if (part === "learn") {
      const run = answerRun(phrase, question, epoch);
      return (
        <>
          <figure>
            <figcaption>{tr(<>« {run.words.slice(0, 5).map(shown).join(" ")} » — <strong>{shown(QUESTIONS[question])}</strong> Le poids que la question donne à chaque mot :</>,
              <>“{run.words.slice(0, 5).map(shown).join(" ")}” — <strong>{shown(QUESTIONS[question])}</strong> The weight the question gives to each word:</>)}</figcaption>
            <WordBars bars={marked(run.words).map((w, i) => ({ word: w, value: run.weights[i] }))} most={1} best={shown(run.words[run.looked])} label={tr("Où regarde la question", "Where the question looks")} />
          </figure>
          <figure>
            <figcaption>{tr("Les réponses les plus probables", "The most likely answers")}</figcaption>
            <WordBars bars={run.ranked.map((r) => ({ word: shown(r.word), value: r.p }))} most={1} colour={AMBER} best={shown(run.expected)} label={tr("Les réponses les plus probables", "The most likely answers")} />
          </figure>
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={tr(`Passages : ${epoch} sur ${ANSWER_EPOCHS}`, `Passes: ${epoch} of ${ANSWER_EPOCHS}`)} />
          <p className="muted small-text">{tr(`Une seule tête d’attention, ${DIM} nombres par mot et par place, entraînée sur ${SENTENCES.length - UNSEEN} phrases ; chaque question compte pour un seul mot.`,
            `A single attention head, ${DIM} numbers per word and per place, trained on ${SENTENCES.length - UNSEEN} sentences; each question counts as a single word.`)}</p>
        </>
      );
    }
    const run = wordsRun(written, read);
    return (
      <>
        <figure>
          <figcaption>{tr("Chaque ligne : un mot lu, et le poids qu’il donne aux mots jusqu’à lui. Les points marquent ce qui lui est caché.", "Each row: a word read, and the weight it gives to the words up to itself. The dots mark what is hidden from it.")}</figcaption>
          <AttentionMap words={marked(run.words)} matrix={run.matrix} label={tr("La carte de qui regarde quoi", "The map of who looks at what")} />
        </figure>
        <figure>
          <figcaption>{tr(<>Après « {run.words.map(shown).join(" ")} », les mots les plus attendus</>, <>After “{run.words.map(shown).join(" ")}”, the most expected words</>)}</figcaption>
          <WordBars bars={run.next.map((n) => ({ word: shown(n.word), value: n.p }))} most={1} colour={MINT} label={tr("Les mots les plus attendus ensuite", "The most expected words next")} />
        </figure>
      </>
    );
  };

  const controls = () => {
    if (part === "hand") {
      return (
        <>
          <Choice question={SENTENCE} value={sense} options={SENSES} onChange={setSense} />
          <Slider question={INSIST} value={insist} min={0} max={4} ends={[tr("aucune", "none"), tr("très forte", "very strong")]} onChange={setInsist} />
        </>
      );
    }
    if (part === "learn") {
      return (
        <>
          <Choice question={SENTENCE} value={phrase} options={ASKED_PHRASES} onChange={setPhrase} />
          <Choice question={QUESTION} value={question} options={ASKED} onChange={setQuestion} />
        </>
      );
    }
    return (
      <>
        <Choice question={READ_SENTENCE} value={written} options={READ_PHRASES} onChange={setWritten} />
        <Slider question={READ} value={read} min={1} max={6} ends={[tr("un", "one"), tr("six", "six")]} onChange={setRead} />
      </>
    );
  };

  const opening = senseRun(OPENING.sense, OPENING.insist);
  const clue = opening.words.indexOf(opening.top!);

  return (
    <ThreeMoments to="/attention" title={tr("Attention et transformers", "Attention and transformers")}
      lead={tr("Laisser chaque mot regarder les autres, et choisir ceux qui comptent pour comprendre ou deviner la suite.",
        "Let each word look at the others, and pick the ones that matter to understand it or to guess what comes next.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={ATTENTION_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Stage challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("order") && <Choice question={ORDER} value={knobs.order} options={ORDER_OPTIONS} onChange={(order) => set({ order })} />}
              {challenge.offers.includes("future") && <Choice question={FUTURE} value={knobs.future} options={FUTURE_OPTIONS} onChange={(future) => set({ future })} />}
              {challenge.offers.includes("root") && <Choice question={ROOT} value={knobs.root} options={ROOT_OPTIONS} onChange={(root) => set({ root })} />}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "L’attention laisse chaque mot regarder les autres et décider lesquels comptent pour lui.",
            "La question d’un mot est comparée à la clé de chacun ; le softmax change ces scores en poids.",
            "Le mot reçoit le mélange des valeurs, selon ces poids.",
            "La place des mots doit être donnée, et un modèle qui apprend à écrire ne doit pas voir la suite.",
          ], [
            "Attention lets each word look at the others and decide which ones matter to it.",
            "A word’s question is compared with every word’s key; the softmax turns these scores into weights.",
            "The word receives the mix of the values, according to these weights.",
            "The place of the words must be supplied, and a model learning to write must not see what comes next.",
          ])}
          source={tr(<>Source : Introduction to Machine Learning. La séance 5 présente les transformers en quelques lignes (« Each word looks at all the others ») et annonce l’attention pour la séance 7. Cette fiche a été écrite avant ses diapositives et va au-delà de ce que le cours en a dit jusque-là. Phrases fabriquées par le code ; deux petites têtes d’attention entraînées en JavaScript dans votre navigateur.{" "}
            <Link to="/plongements-de-mots">Voir aussi les plongements de mots</Link> · <Link to="/softmax">le softmax</Link></>,
          <>Source: Introduction to Machine Learning. Session 5 presents transformers in a few lines (“Each word looks at all the others”) and announces attention for session 7. This entry was written before its slides and goes beyond what the course has said so far. Sentences made by the code; two small attention heads trained in JavaScript in your browser.{" "}
            <Link to="/plongements-de-mots">See also word embeddings</Link> · <Link to="/softmax">the softmax</Link></>)}>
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
        </CourseSheet>
      )} />
  );
}

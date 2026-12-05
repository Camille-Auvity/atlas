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
  answerRun, ANSWER_EPOCHS, ATTENTION_CHALLENGES, DIM, HAND_SENTENCES, LEXICON, OPENING, PHRASES, READINGS, rootShape, senseRun, trialRun, UNSEEN, wordsRun,
  type AttentionChallenge, type AttentionKnobs, type FutureFix, type OrderFix, type RootFix,
} from "../lib/challenges/attention";
import { attend, QUESTIONS, said, SENTENCES, type Question } from "../lib/demos/attention";
import { followReading, replyReading, senseReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "hand", name: "Question, clé, valeur" }, { id: "learn", name: "Des poids appris" }, { id: "next", name: "Mot après mot" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  hand: "« Avocat » a deux sens. Pour trancher, il pose une question aux autres mots : chacun a une clé, qui dit quel indice il offre, et une valeur, qui dit vers quel sens il tire. Ici, ces nombres sont réglés à la main.",
  learn: "Ici, plus rien n’est réglé à la main. Un petit modèle a appris à répondre à une question posée après une phrase : regardez où va son attention, passage après passage.",
  next: "Le même calcul à chaque mot : chacun ne regarde que les mots déjà lus, et le modèle attend le suivant. C’est ainsi qu’un modèle de langue apprend à écrire.",
};

/** A sentence as it is written: the article elided before « avocat » takes no space. */
const joined = (words: string[]) => words.join(" ").replace("’ ", "’");
const SENSES: [number, string][] = HAND_SENTENCES.map((s, i) => [i, joined(s)]);
const ASKED_PHRASES: [number, string][] = PHRASES.map((p, i) => [i, said(...p, "agit").slice(0, 5).join(" ")]);
const ASKED: [Question, string][] = [["agit", "Qui agit ?"], ["subit", "Envers qui ?"]];
const READ_PHRASES: [number, string][] = READINGS.map((r, i) => [i, said(...r).slice(0, 5).join(" ")]);
const ORDER_OPTIONS: [OrderFix, string][] = [["none", "Rien"], ["wider", "Seize nombres par mot"], ["longer", "Trois fois plus de passages"], ["positions", "Donner la place de chaque mot"]];
const FUTURE_OPTIONS: [FutureFix, string][] = [["none", "Rien"], ["more", "Deux fois plus de phrases"], ["longer", "Deux fois plus de passages"], ["mask", "Cacher les mots qui suivent"]];
const ROOT_OPTIONS: [RootFix, string][] = [["none", "Rien"], ["words", "Trente-deux mots à regarder"], ["shorter", "Des vecteurs de 32 nombres"], ["root", "Diviser par √64"]];

const SENTENCE = "Quelle phrase ?";
const INSIST = "Avec quelle insistance chercher des indices ?";
const QUESTION = "Quelle question poser ?";
const READ_SENTENCE = "Quelle phrase lire ?";
const READ = "Combien de mots ont été lus ?";
const ORDER = "Que donner de plus au modèle ?";
const FUTURE = "Que changer à l’entraînement ?";
const ROOT = "Que changer au calcul ?";

const two = (v: number) => v.toFixed(2).replace(".", ",").replace("-", "−");
const ASKING: string[] = Object.values(QUESTIONS);
/** The names of the words in a chart's margin, too narrow for a whole question. */
const marked = (words: string[]) => words.map((w) => (ASKING.includes(w) ? "question" : w));
const percent = (v: number) => `${Math.round(v * 100)} %`;

/** The example of the sheet: one question, three keys of four numbers, and a number for each value. */
const BY_HAND = attend([1, 1, 1, 1], [[1, 1, 1, 1], [1, 1, 0, 0], [0, 0, 0, 0]], [[10], [4], [0]]);
const HAND = ["A", "B", "C"].map((name, i) => [name, String(BY_HAND.scores[i]), two(Math.exp(BY_HAND.scores[i])), two(BY_HAND.weights[i]), ["10", "4", "0"][i]]);

function Stage({ challenge, knobs }: { challenge: AttentionChallenge; knobs: AttentionKnobs }): JSX.Element {
  const trial = trialRun(challenge.id, knobs);
  if (challenge.id === "root") {
    const shape = rootShape(knobs.root);
    return (
      <>
        <p className="muted small-text">Deux questions tirées au hasard devant {shape.words} mots : les huit poids les plus lourds.</p>
        {trial.examples.map((weights, n) => (
          <WordBars key={n} most={1} colour={n === 0 ? SKY : AMBER} label={`Les poids d’une question au hasard, essai ${n + 1}`}
            bars={weights.map((value, i) => ({ word: `mot ${i + 1}`, value })).sort((a, b) => b.value - a.value).slice(0, 8)} />
        ))}
      </>
    );
  }
  const writing = challenge.id === "future";
  return (
    <>
      <p className="muted small-text">{writing ? `Dix des ${trial.total} phrases que le modèle écrit seul :` : "Des phrases jamais vues, deux par deux, et la réponse du modèle :"}</p>
      <ul className="word-answers long" aria-label={writing ? "Les phrases écrites" : "Les réponses"}>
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
  useDocumentTitle("Atlas — Attention et transformers");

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
        <ResultCard wide headline={["Sens retenu", run.sense]} reading={senseReading(run)}
          figures={[["Mot le plus regardé", run.top ?? "aucun"], ["Son poids", percent(run.most)]]} />
      );
    }
    if (part === "learn") {
      const run = answerRun(phrase, question, epoch);
      const looked = run.words[run.looked];
      return (
        <ResultCard wide headline={["Réponse", run.answer]} reading={replyReading({ epoch, answer: run.answer, expected: run.expected, looked })}
          figures={[["Mot le plus regardé", looked], ["Phrases jamais vues réussies", `${run.solved} sur ${UNSEEN}`]]} />
      );
    }
    const run = wordsRun(written, read);
    const next = run.next[0];
    return (
      <ResultCard wide headline={["Mot attendu", next.word]} reading={followReading(next)}
        figures={[["Probabilité", percent(next.p)], ["Mots lus", `${read} sur 6`]]} />
    );
  };

  const chart = () => {
    if (part === "hand") {
      const run = senseRun(sense, insist);
      const pulling = run.words.filter((w) => w !== "avocat" && LEXICON[w].value.some((v) => v > 0));
      return (
        <>
          <figure>
            <figcaption>Le poids que «&nbsp;avocat&nbsp;» donne à chaque mot de «&nbsp;{joined(run.words)}&nbsp;»</figcaption>
            <WordBars bars={run.words.map((w, i) => ({ word: w, value: run.weights[i] }))} most={1} best={run.top ?? undefined} label="Les poids donnés à chaque mot" />
          </figure>
          <figure>
            <figcaption>Les valeurs des mots, et « avocat » après en avoir pris le mélange pondéré</figcaption>
            <SensePlane values={pulling.map((w) => ({ word: w, at: LEXICON[w].value }))} alone={LEXICON.avocat.value} mix={run.mix}
              label="Les deux sens d’« avocat » : justice et cuisine" />
          </figure>
          <p className="muted small-text">Question d’« avocat » : ({insist} ; 0). Clé : (force de l’indice ; mot-outil). Le score est leur produit divisé par √2, le softmax en fait des poids.</p>
        </>
      );
    }
    if (part === "learn") {
      const run = answerRun(phrase, question, epoch);
      return (
        <>
          <figure>
            <figcaption>« {run.words.slice(0, 5).join(" ")} » — <strong>{QUESTIONS[question]}</strong> Le poids que la question donne à chaque mot :</figcaption>
            <WordBars bars={marked(run.words).map((w, i) => ({ word: w, value: run.weights[i] }))} most={1} best={run.words[run.looked]} label="Où regarde la question" />
          </figure>
          <figure>
            <figcaption>Les réponses les plus probables</figcaption>
            <WordBars bars={run.ranked.map((r) => ({ word: r.word, value: r.p }))} most={1} colour={AMBER} best={run.expected} label="Les réponses les plus probables" />
          </figure>
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={`Passages : ${epoch} sur ${ANSWER_EPOCHS}`} />
          <p className="muted small-text">Une seule tête d’attention, {DIM} nombres par mot et par place, entraînée sur {SENTENCES.length - UNSEEN} phrases ; chaque question compte pour un seul mot.</p>
        </>
      );
    }
    const run = wordsRun(written, read);
    return (
      <>
        <figure>
          <figcaption>Chaque ligne : un mot lu, et le poids qu’il donne aux mots jusqu’à lui. Les points marquent ce qui lui est caché.</figcaption>
          <AttentionMap words={marked(run.words)} matrix={run.matrix} label="La carte de qui regarde quoi" />
        </figure>
        <figure>
          <figcaption>Après « {run.words.join(" ")} », les mots les plus attendus</figcaption>
          <WordBars bars={run.next.map((n) => ({ word: n.word, value: n.p }))} most={1} colour={MINT} label="Les mots les plus attendus ensuite" />
        </figure>
      </>
    );
  };

  const controls = () => {
    if (part === "hand") {
      return (
        <>
          <Choice question={SENTENCE} value={sense} options={SENSES} onChange={setSense} />
          <Slider question={INSIST} value={insist} min={0} max={4} ends={["aucune", "très forte"]} onChange={setInsist} />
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
        <Slider question={READ} value={read} min={1} max={6} ends={["un", "six"]} onChange={setRead} />
      </>
    );
  };

  const opening = senseRun(OPENING.sense, OPENING.insist);
  const clue = opening.words.indexOf(opening.top!);

  return (
    <ThreeMoments to="/attention" title="Attention et transformers"
      lead="Laisser chaque mot regarder les autres, et choisir ceux qui comptent pour comprendre ou deviner la suite."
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
          retain={[
            "L’attention laisse chaque mot regarder les autres et décider lesquels comptent pour lui.",
            "La question d’un mot est comparée à la clé de chacun ; le softmax change ces scores en poids.",
            "Le mot reçoit le mélange des valeurs, selon ces poids.",
            "La place des mots doit être donnée, et un modèle qui apprend à écrire ne doit pas voir la suite.",
          ]}
          source={<>Source : Introduction to Machine Learning. La séance 5 présente les transformers en quelques lignes (« Each word looks at all the others ») et annonce l’attention pour la séance 7. Cette fiche a été écrite avant ses diapositives et va au-delà de ce que le cours en a dit jusque-là. Phrases fabriquées par le code ; deux petites têtes d’attention entraînées en JavaScript dans votre navigateur.{" "}
            <Link to="/plongements-de-mots">Voir aussi les plongements de mots</Link> · <Link to="/softmax">le softmax</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Un plongement donne à « avocat » un seul vecteur, pour le fruit comme pour le juriste. C’est la phrase qui tranche.</p>
            <p>L’attention laisse le mot aller chercher ailleurs dans la phrase ce qui lui manque. Il pose une question ; les mots dont la clé y répond bien lui transmettent leur valeur.</p>
            <p>Question, clé et valeur se calculent à partir du vecteur de chaque mot, par trois tableaux de poids que l’apprentissage règle.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>score = q · k / √d</>} name={`de « avocat » pour « ${opening.top} »`} value={two(opening.scores[clue])} color={SKY} />
              <span>,</span>
              <Term expr={<>poids = softmax(scores)</>} name={`celui de « ${opening.top} »`} value={two(opening.weights[clue])} color={AMBER} />
              <span>,</span>
              <Term expr={<>sortie = Σ poids × valeur</>} name="part « justice » de la sortie" value={two(opening.mix[0])} color={CORAL} />
            </div>
            <p>d est le nombre de coordonnées des clés. Sans la division par √d, les scores s’étalent quand d grandit, le softmax donne presque tout à un seul mot et n’a plus de pente pour apprendre.</p>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Une question de quatre nombres, (1 ; 1 ; 1 ; 1), face à trois mots dont les clés donnent des produits de 4, 2 et 0. On divise par √4.</p>
            <div className="panel hand">
              <table className="fit" aria-label="Une attention à la main">
                <thead><tr><th scope="col">mot</th><th scope="col">score</th><th scope="col">e<sup>score</sup></th><th scope="col">poids</th><th scope="col">valeur</th></tr></thead>
                <tbody>{HAND.map(([name, ...cells]) => <tr key={name}><th scope="row">{name}</th>{cells.map((cell, i) => <td key={i} className="whole">{cell}</td>)}</tr>)}</tbody>
              </table>
            </div>
            <p>Chaque poids est son exponentielle divisée par leur somme, 11,11. La sortie vaut {BY_HAND.output[0].toFixed(1).replace(".", ",")} : la somme des poids fois les valeurs, calculée avant d’arrondir.</p>
          </section>
          <section>
            <h2>D’une tête à un transformer</h2>
            <p>Un transformer fait tourner plusieurs têtes à la fois, chacune avec ses questions. Il ajoute leur résultat au vecteur du mot, le fait passer dans un petit réseau dense, le remet à l’échelle, et recommence sur des dizaines de couches.</p>
            <p>La place de chaque mot est ajoutée à son vecteur. Pour apprendre à écrire, le modèle devine le mot suivant, ceux d’après étant cachés par un masque. Les grands modèles de langue sont cette recette, à très grande échelle.</p>
            <p>Ici, il n’y a qu’une tête, sans réseau dense, huit nombres par mot, et des phrases d’un seul moule.</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>Sans la place des mots, l’attention voit un sac : « le chat suit le chien » et « le chien suit le chat » se confondent.</p>
            <p>Le cours prévient d’un autre regard vers l’avenir : un modèle de langue entraîné sur des textes récents « sait » déjà ce qui a suivi un vieux titre de presse. Un test sur le passé en devient trop beau.</p>
            <p>Un poids d’attention dit où le modèle prend de l’information, pas pourquoi il répond ainsi.</p>
            <p>Le résultat dépend des nombres de départ : avec d’autres tirages, le modèle masqué de cette fiche n’apprend pas toujours à répondre en trente passages.</p>
            <p>Chaque mot en regarde tous les autres : doubler la longueur d’un texte quadruple ce travail.</p>
          </section>
        </CourseSheet>
      )} />
  );
}

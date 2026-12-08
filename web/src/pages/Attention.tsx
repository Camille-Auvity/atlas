import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { answerRun, ANSWER_EPOCHS, ATTENTION_CHALLENGES, OPENING, SENSE_NAMES, senseRun, UNSEEN, wordsRun } from "../lib/challenges/attention";
import { shown } from "../lib/demos/attention";
import { tr } from "../lib/i18n";
import { followReading, replyReading, senseReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { AttentionLesson } from "./attention/Lesson";
import { AttentionMemo } from "./attention/Memo";
import {
  ASKED, ASKED_PHRASES, FUTURE, FUTURE_OPTIONS, INSIST, learnNote, ORDER, ORDER_OPTIONS, percent, QUESTION, READ, READ_PHRASES, READ_SENTENCE, ROOT, ROOT_OPTIONS, SENSES, SENTENCE,
} from "./attention/settings";
import { AttentionStage, HandChart, LearnChart, WordsChart } from "./attention/views";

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
    if (part === "hand") return <HandChart sense={sense} insist={insist} />;
    if (part === "learn") {
      return (
        <>
          <LearnChart phrase={phrase} question={question} epoch={epoch} />
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={tr(`Passages : ${epoch} sur ${ANSWER_EPOCHS}`, `Passes: ${epoch} of ${ANSWER_EPOCHS}`)} />
          <p className="muted small-text">{learnNote}</p>
        </>
      );
    }
    return <WordsChart written={written} read={read} />;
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

  return (
    <FicheLayers to="/attention" title={tr("Attention et transformers", "Attention and transformers")} minutes={30}
      lead={tr("Laisser chaque mot regarder les autres, et choisir ceux qui comptent pour comprendre ou deviner la suite.",
        "Let each word look at the others, and pick the ones that matter to understand it or to guess what comes next.")}
      goals={[
        tr("décrire l’attention : une question, des clés, des valeurs, des poids tirés d’un softmax ;", "describe attention: a query, keys, values, and weights drawn from a softmax;"),
        tr("dire comment les poids s’apprennent, et comment un modèle de langue lit mot après mot sans voir la suite ;", "say how the weights are learned, and how a language model reads word by word without seeing what comes next;"),
        tr("reconnaître ce qui casse une tête d’attention : l’ordre perdu, l’avenir lu, des scores trop étalés.", "recognize what breaks an attention head: the lost order, the future read, scores too spread out."),
      ]}
      needs={[{ to: "/plongements-de-mots", name: tr("Plongements de mots", "Word embeddings") }, { to: "/softmax", name: tr("Softmax", "Softmax") }]}
      lesson={(go) => <AttentionLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={ATTENTION_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <AttentionStage id={challenge.id} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("order") && <Choice question={ORDER} value={knobs.order} options={ORDER_OPTIONS} onChange={(order) => set({ order })} />}
              {challenge.offers.includes("future") && <Choice question={FUTURE} value={knobs.future} options={FUTURE_OPTIONS} onChange={(future) => set({ future })} />}
              {challenge.offers.includes("root") && <Choice question={ROOT} value={knobs.root} options={ROOT_OPTIONS} onChange={(root) => set({ root })} />}
            </>
          )} />
      )}
      memo={() => <AttentionMemo />} />
  );
}

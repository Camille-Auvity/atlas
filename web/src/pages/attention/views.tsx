import type { JSX } from "react";
import { AttentionMap, SensePlane } from "../../components/lab/attentionCharts";
import { WordBars } from "../../components/lab/embeddingCharts";
import { AMBER, MINT, SKY } from "../../components/lab/view";
import { answerRun, LEXICON, rootShape, senseRun, trialRun, wordsRun, type AttentionId, type AttentionKnobs } from "../../lib/challenges/attention";
import { QUESTIONS, shown, type Question } from "../../lib/demos/attention";
import { tr } from "../../lib/i18n";
import { joined, marked } from "./settings";

/** What « avocat » gives to each word, and the mix of the values it takes in. */
export function HandChart({ sense, insist }: { sense: number; insist: number }): JSX.Element {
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

/** Where the question of a learned head looks, and the answers it finds likely. */
export function LearnChart({ phrase, question, epoch }: { phrase: number; question: Question; epoch: number }): JSX.Element {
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
    </>
  );
}

/** The map of who looks at what, and the words the model expects next. */
export function WordsChart({ written, read }: { written: number; read: number }): JSX.Element {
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
}

/** What a broken head answers or writes, or how the random questions spread their weights. */
export function AttentionStage({ id, knobs }: { id: AttentionId; knobs: AttentionKnobs }): JSX.Element {
  const trial = trialRun(id, knobs);
  if (id === "root") {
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
  const writing = id === "future";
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

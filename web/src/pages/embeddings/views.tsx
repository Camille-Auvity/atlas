import type { JSX } from "react";
import { VectorRows, WordBars, WordPlane } from "../../components/lab/embeddingCharts";
import { AMBER, FAMILY_COLORS } from "../../components/lab/view";
import { analogyRun, trialRun, viewRun, type countRun, type EmbeddingChallenge, type EmbeddingKnobs, type Weight, written } from "../../lib/challenges/embeddings";
import { FAMILY_NAMES, shown } from "../../lib/demos/embeddings";
import { tr } from "../../lib/i18n";
import { examples } from "./settings";

/** The words that stand near a word, and the three words whose counts point the same way. */
export function CountChart({ word, weight, counted }: { word: string; weight: Weight; counted: ReturnType<typeof countRun> }): JSX.Element {
  const nearest = counted.nearest[0];
  return (
    <>
      <ul className="sentences" aria-label={tr("Quelques phrases du corpus", "A few sentences from the corpus")}>
        {examples(word).map((s) => <li key={s}>{s}</li>)}
      </ul>
      <figure>
        <figcaption>{weight === "raw" ? tr("Combien de fois chaque mot se trouve", "How many times each word is found") : tr("PPMI de chaque mot trouvé", "PPMI of each word found")} {tr(`près de « ${word} »`, `near “${shown(word)}”`)}</figcaption>
        <WordBars bars={counted.contexts.map((c) => ({ ...c, word: shown(c.word) }))} label={tr(`Les mots qui se tiennent près de « ${word} »`, `The words that stand near “${shown(word)}”`)} />
      </figure>
      <figure>
        <figcaption>{tr("Les trois mots dont les comptes pointent le plus dans la même direction (cosinus)", "The three words whose counts point most in the same direction (cosine)")}</figcaption>
        <WordBars bars={counted.nearest.map((n) => ({ word: shown(n.word), value: n.score }))} most={1} colour={AMBER} best={shown(nearest.word)} label={tr("Les trois mots les plus proches", "The three nearest words")} />
      </figure>
    </>
  );
}

/** The key of the colors of the three families. */
export function FamilyKey(): JSX.Element {
  return (
    <ul className="family-key">
      {Object.entries(FAMILY_COLORS).map(([family, colour]) => <li key={family}><span style={{ background: colour }} aria-hidden="true" />{FAMILY_NAMES[family as keyof typeof FAMILY_NAMES]}</li>)}
    </ul>
  );
}

/** The sixteen words in a plane, as the vectors stand after some passes. */
export function LearnChart({ epoch }: { epoch: number }): JSX.Element {
  const view = viewRun(epoch);
  return (
    <>
      <WordPlane points={view.points.map((p) => ({ ...p, word: shown(p.word) }))} label={tr("Les seize mots placés d’après leurs vecteurs", "The sixteen words placed by their vectors")} />
      <FamilyKey />
    </>
  );
}

/** The vectors of a calculation, and the words nearest its result. */
export function AnalogyChart({ asked, dim }: { asked: number; dim: number }): JSX.Element {
  const run = analogyRun(asked, dim);
  return (
    <>
      <figure>
        <figcaption>{written(run.asked)}{tr(", coordonnée par coordonnée (vecteurs ramenés à la longueur 1)", ", coordinate by coordinate (vectors scaled to length 1)")}</figcaption>
        <VectorRows rows={run.rows} label={tr("Les vecteurs du calcul", "The vectors of the calculation")} />
      </figure>
      <figure>
        <figcaption>{tr("Les mots les plus proches du résultat, les trois mots du calcul mis à part", "The words nearest the result, the three words of the calculation set aside")}</figcaption>
        <WordBars bars={run.top.map((t) => ({ word: shown(t.word), value: t.score }))} most={1} colour={AMBER} best={shown(run.asked.answer)} label={tr("Les mots les plus proches du résultat", "The words nearest the result")} />
      </figure>
    </>
  );
}

/** What a broken set of vectors answers, word after word. */
export function Answers({ challenge, knobs }: { challenge: EmbeddingChallenge; knobs: EmbeddingKnobs }): JSX.Element {
  return <AnswerList id={challenge.id} knobs={knobs} />;
}

export function AnswerList({ id, knobs }: { id: EmbeddingChallenge["id"]; knobs: EmbeddingKnobs }): JSX.Element {
  const trial = trialRun(id, knobs);
  return (
    <>
      <p className="muted small-text">{id === "room" ? tr("Chaque calcul, et le mot sur lequel il tombe :", "Each calculation, and the word it lands on:") : tr("Chaque mot, et son plus proche voisin :", "Each word, and its nearest neighbor:")}</p>
      <ul className="word-answers" aria-label={tr("Les réponses", "The answers")}>
        {trial.rows.map((row) => (
          <li key={row.asked} className={row.right ? "right" : "wrong"}>
            <span>{shown(row.asked)}</span>
            <span aria-hidden="true">→</span>
            <strong>{shown(row.found)}</strong>
            <span>{row.right ? "✓" : "✗"}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

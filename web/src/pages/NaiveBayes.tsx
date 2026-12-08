import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Slider } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { BAYES_CHALLENGES, COLUMNS, FRESH, repeated, TRAINING, wordName } from "../lib/challenges/bayes";
import { badness, density, fitWords, gaussianProbability, VOCABULARY, wordError } from "../lib/demos/bayes";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { bellsReading, repeatReading, wordsReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { BayesLesson } from "./bayes/Lesson";
import { BayesMemo } from "./bayes/Memo";
import {
  ALPHA_ENDS, ALPHA_Q, ASK, BELLS, BELLS_ERROR, FIRST_CLIENT, FIRST_WORDS, KEEP_RATIOS_Q, NEIGHBOURS, NEIGHBOURS_ERROR, PARTS, percent, PRIOR_ENDS, PRIOR_Q, RATIOS_Q, WORDS_GROUP, WORDS_Q,
  X1_Q, X2_Q, type Part,
} from "./bayes/settings";
import { Bells, Challenged, Reliability, Words } from "./bayes/views";

export default function NaiveBayes(): JSX.Element {
  useDocumentTitle(tr("Atlas — Bayes naïf", "Atlas — Naive Bayes"));

  const [part, setPart] = useState<Part>("words");
  const [words, setWords] = useState(FIRST_WORDS);
  const [alpha, setAlpha] = useState(1);
  const [client, setClient] = useState<[number, number]>(FIRST_CLIENT);
  const [columns, setColumns] = useState(1);
  const [broken, setBroken] = useState(() => untouched(BAYES_CHALLENGES));

  const model = fitWords(TRAINING, alpha);
  const verdict = badness(model, words);
  const missed = wordError(model, FRESH);
  const toggle = (w: number) => setWords((chosen) => (chosen.includes(w) ? chosen.filter((v) => v !== w) : [...chosen, w]));

  const share = gaussianProbability(BELLS, client);
  const ratio = (j: number) => density(BELLS.classes[1][j], client[j]) / density(BELLS.classes[0][j], client[j]);

  const askAlpha = (value: number, onChange: (next: number) => void, max: number) => (
    <Slider question={ALPHA_Q} value={value} output={num(value, 1)} min={0} max={max} step={0.5} ends={ALPHA_ENDS} onChange={onChange} />
  );

  const result = () => {
    if (part === "words") {
      return (
        <ResultCard wide headline={[tr("Probabilité de mauvaise nouvelle", "Probability of bad news"), percent(verdict.p, 0)]} reading={wordsReading({ words: words.length, p: verdict.p })}
          figures={[
            [tr("A priori", "Prior"), percent(model.prior, 0)],
            [tr("Mots lus", "Words read"), String(words.length)],
            [tr("Titres de test mal classés", "Test headlines misclassified"), percent(missed)],
          ]} />
      );
    }
    if (part === "bells") {
      return (
        <ResultCard wide headline={[tr("Probabilité de défaut estimée", "Estimated probability of default"), percent(share, 0)]} reading={bellsReading({ p: share })}
          figures={[
            [tr("A priori", "Prior"), percent(BELLS.prior, 0)],
            [tr("Facteur apporté par x₁", "Factor brought by x₁"), `× ${num(ratio(0), 2)}`],
            [tr("Facteur apporté par x₂", "Factor brought by x₂"), `× ${num(ratio(1), 2)}`],
            [tr("Erreur sur de nouveaux clients", "Error on new clients"), percent(BELLS_ERROR)],
            [tr(`Avec les ${NEIGHBOURS} plus proches voisins`, `With the ${NEIGHBOURS} nearest neighbors`), percent(NEIGHBOURS_ERROR)],
          ]} />
      );
    }
    const run = repeated(columns);
    return (
      <ResultCard wide headline={[tr("Écart annoncé / observé", "Gap announced / observed"), `${num(run.gap * 100, 1)} points`]} reading={repeatReading({ columns, gap: run.gap })}
        figures={[
          [tr("Nouveaux clients mal classés", "New clients misclassified"), percent(run.error)],
          [tr("Annoncés à plus de 99 % ou moins de 1 %", "Announced above 99% or below 1%"), percent(run.sure, 0)],
        ]} />
    );
  };

  return (
    <FicheLayers to="/bayes-naif" title={tr("Bayes naïf", "Naive Bayes")} minutes={17}
      lead={tr("Partir de ce qu’on croyait avant de regarder, puis laisser chaque indice peser à son tour. La naïveté : traiter les indices comme s’ils ne se disaient jamais la même chose.", "Start from what you believed before looking, then let each clue weigh in turn. The naivety: treating the clues as if they never said the same thing.")}
      goals={[
        tr("partir d’un a priori et laisser chaque mot de la phrase faire pencher la balance ;", "start from a prior and let each word of the headline tip the scale;"),
        tr("éviter qu’un comptage nul annule tout, et savoir ce que coûtent des indices répétés ;", "stop a zero count from cancelling everything, and know what repeated clues cost;"),
        tr("remplacer l’a priori de l’échantillon par celui de la population.", "replace the sample’s prior with that of the population."),
      ]}
      needs={[{ to: "/regression-logistique", name: tr("Régression logistique", "Logistic regression") }, { to: "/k-plus-proches-voisins", name: tr("k plus proches voisins", "k-nearest neighbors") }]}
      lesson={(go) => <BayesLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()}
          controls={part === "words" ? (
            <>
              <div className="control-block">
                <span className="slider-label">{WORDS_Q}</span>
                <div className="chips" role="group" aria-label={WORDS_GROUP}>
                  {VOCABULARY.map((word, w) => <button key={word} type="button" aria-pressed={words.includes(w)} onClick={() => toggle(w)}>{wordName(w)}</button>)}
                </div>
              </div>
              {askAlpha(alpha, setAlpha, 5)}
            </>
          ) : part === "bells" ? (
            <>
              <Slider question={X1_Q} value={client[0]} output={num(client[0], 2)} min={0} max={1} step={0.01} onChange={(next) => setClient([next, client[1]])} />
              <Slider question={X2_Q} value={client[1]} output={num(client[1], 2)} min={0} max={1} step={0.01} onChange={(next) => setClient([client[0], next])} />
            </>
          ) : (
            <Slider question={RATIOS_Q} value={columns} output={String(columns)} min={1} max={COLUMNS} ends={[tr("un seul", "just one"), String(COLUMNS)]} onChange={setColumns} />
          )}>
          {part === "words" ? <Words words={words} verdict={verdict} /> : part === "bells" ? <Bells client={client} onSelect={setClient} /> : (
            <>
              <Reliability bins={repeated(columns).bins} />
              <p className="muted small-text">{tr("4000 clients simulés pour apprendre, 4000 autres pour juger. Chaque ratio est la même fragilité, plus un petit bruit qui lui est propre.", "4000 simulated clients to learn from, 4000 others to judge. Each ratio is the same weakness, plus a little noise of its own.")}</p>
            </>
          )}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={BAYES_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("alpha") && askAlpha(knobs.alpha, (next) => set({ alpha: next }), 50)}
              {challenge.offers.includes("columns") && (
                <Slider question={KEEP_RATIOS_Q} value={knobs.columns} output={String(knobs.columns)} min={1} max={COLUMNS} ends={[tr("un seul", "just one"), String(COLUMNS)]} onChange={(next) => set({ columns: next })} />
              )}
              {challenge.offers.includes("prior") && (
                <Slider question={PRIOR_Q} value={knobs.prior} output={percent(knobs.prior, 0)} min={0.01} max={0.5} step={0.01} ends={PRIOR_ENDS} onChange={(next) => set({ prior: next })} />
              )}
            </>
          )} />
      )}
      memo={() => <BayesMemo />} />
  );
}

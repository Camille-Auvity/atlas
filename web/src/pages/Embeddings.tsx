import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { analogyRun, ANALOGIES, countRun, DIM, EMBEDDING_CHALLENGES, EPOCHS, OPENING, PHRASES, viewRun, type Weight } from "../lib/challenges/embeddings";
import { familyOf, shown, WORDS } from "../lib/demos/embeddings";
import { percentOf } from "../lib/format";
import { tr } from "../lib/i18n";
import { analogyReading, nearWordReading, passesReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { EmbeddingsLesson } from "./embeddings/Lesson";
import { EmbeddingsMemo } from "./embeddings/Memo";
import {
  CALCULATION, CALCULATIONS, COORDINATES, COUNT, DIMENSIONS, LENGTH, LENGTH_OPTIONS, NEAR, PICKED, ROOM, ROOM_OPTIONS, two, WEIGHTS, WINDOW, WINDOW_OPTIONS, WORD,
} from "./embeddings/settings";
import { Answers, AnalogyChart, CountChart, LearnChart } from "./embeddings/views";

const PARTS = [
  { id: "count", name: tr("Compter les voisins", "Counting neighbors") },
  { id: "learn", name: tr("Des coordonnées apprises", "Learned coordinates") },
  { id: "compute", name: tr("Calculer avec des mots", "Computing with words") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  count: tr(
    `Un petit texte de ${PHRASES} phrases. Choisissez un mot : on compte ce qui se dit près de lui, et on cherche le mot dont les comptes ressemblent le plus aux siens.`,
    `A short text of ${PHRASES} sentences. Pick a word: we count what is said near it, and look for the word whose counts look most like its own.`,
  ),
  learn: tr(
    `Cette fois, chaque mot reçoit ${DIM} nombres, d’abord au hasard. Le programme les corrige pour deviner les voisins de chaque mot : faites défiler les passages.`,
    `This time, each word gets ${DIM} numbers, at random at first. The program corrects them to guess the neighbors of each word: step through the passes.`,
  ),
  compute: tr(
    "Les mots sont devenus des nombres : on peut les soustraire et les additionner. Choisissez un calcul et voyez sur quel mot il tombe.",
    "Words have become numbers: you can subtract and add them. Pick a calculation and see which word it lands on.",
  ),
};

export default function Embeddings(): JSX.Element {
  useDocumentTitle(tr("Atlas — Plongements de mots", "Atlas — Word embeddings"));

  const [part, setPart] = useState<Part>("count");
  const [word, setWord] = useState(OPENING.word);
  const [near, setNear] = useState(OPENING.window);
  const [weight, setWeight] = useState<Weight>(OPENING.weight);
  const [asked, setAsked] = useState(OPENING.analogy);
  const [dim, setDim] = useState(OPENING.dim);
  const [broken, setBroken] = useState(() => untouched(EMBEDDING_CHALLENGES));
  // Step 1 is the vectors before any pass.
  const player = useStepper(OPENING.epoch + 1, EPOCHS + 1, 350);
  const epoch = player.step - 1;

  const counted = countRun(word, near, weight);
  const nearest = counted.nearest[0];

  const result = () => {
    if (part === "count") {
      return (
        <ResultCard wide headline={[tr("Mot le plus proche", "Nearest word"), shown(nearest.word)]} reading={nearWordReading({ word: shown(word), nearest: shown(nearest.word), same: familyOf(nearest.word) === familyOf(word) })}
          figures={[[tr("Cosinus de l’angle", "Cosine of the angle"), two(nearest.score)], [tr(`Phrases avec « ${word} »`, `Sentences with “${shown(word)}”`), String(counted.times)]]} />
      );
    }
    if (part === "learn") {
      const view = viewRun(epoch);
      return (
        <ResultCard wide headline={[tr("Mots près de leur famille", "Words near their family"), tr(`${view.mates} sur ${WORDS.length}`, `${view.mates} of ${WORDS.length}`)]} reading={passesReading({ epoch, mates: view.mates, total: WORDS.length })}
          figures={[[tr("Perte moyenne", "Average loss"), two(view.loss)], [tr("Coordonnées par mot", "Coordinates per word"), String(DIM)]]} />
      );
    }
    const run = analogyRun(asked, dim);
    return (
      <ResultCard wide headline={[tr("Mot trouvé", "Word found"), shown(run.found)]} reading={analogyReading({ a: shown(run.asked.a), b: shown(run.asked.b), c: shown(run.asked.c), answer: shown(run.asked.answer), found: shown(run.found) })}
        figures={[[tr("Cosinus avec le calcul", "Cosine with the calculation"), two(run.top[0].score)], [tr("Analogies justes", "Correct analogies"), tr(`${run.solved} sur ${ANALOGIES.length}`, `${run.solved} of ${ANALOGIES.length}`)]]} />
    );
  };

  const chart = () => {
    if (part === "count") return <CountChart word={word} weight={weight} counted={counted} />;
    if (part === "learn") {
      const view = viewRun(epoch);
      return (
        <>
          <LearnChart epoch={epoch} />
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={tr(`Passages : ${epoch} sur ${EPOCHS}`, `Passes: ${epoch} of ${EPOCHS}`)} />
          <p className="muted small-text">{tr(`Les ${DIM} coordonnées vues dans un plan, le même à chaque passage : les deux premières composantes principales des vecteurs finaux, qui portent ${Math.round(view.shares * 100)} % de leur variance. Les familles sont coloriées pour le lecteur ; le programme ne les connaît pas.`, `The ${DIM} coordinates seen in a plane, the same at every pass: the first two principal components of the final vectors, which carry ${percentOf(view.shares)} of their variance. The families are colored for the reader; the program does not know them.`)}</p>
        </>
      );
    }
    return (
      <>
        <AnalogyChart asked={asked} dim={dim} />
        <p className="muted small-text">{tr("La dernière ligne des cases est le mot attendu : plus elle ressemble à la ligne « le calcul », mieux c’est.", "The last row of the boxes is the expected word: the more it looks like the “calculation” row, the better.")}</p>
      </>
    );
  };

  const controls = () => {
    if (part === "count") {
      return (
        <>
          <Choice question={WORD} value={word} options={PICKED} onChange={setWord} />
          <Slider question={NEAR} value={near} min={1} max={4} ends={[tr("un seul", "just one"), tr("quatre", "four")]} onChange={setNear} />
          <Choice question={COUNT} value={weight} options={WEIGHTS} onChange={setWeight} />
        </>
      );
    }
    if (part === "learn") return undefined;
    return (
      <>
        <Choice question={CALCULATION} value={asked} options={CALCULATIONS} onChange={setAsked} />
        <Choice question={COORDINATES} value={dim} options={DIMENSIONS} onChange={setDim} />
      </>
    );
  };

  return (
    <FicheLayers to="/plongements-de-mots" title={tr("Plongements de mots", "Word embeddings")} minutes={26}
      lead={tr("Changer les mots en nombres, de sorte que des mots employés de la même façon se retrouvent côte à côte.", "Turning words into numbers, so that words used in the same way end up side by side.")}
      goals={[
        tr("décrire un mot par ses voisins, en comptant puis en pondérant (PPMI), et comparer deux mots par l’angle de leurs vecteurs ;", "describe a word by its neighbors, by counting and then weighting (PPMI), and compare two words by the angle of their vectors;"),
        tr("dire comment des coordonnées s’apprennent en devinant les voisins, et calculer avec des mots ;", "say how coordinates are learned by guessing the neighbors, and compute with words;"),
        tr("reconnaître ce qui casse des vecteurs : une fenêtre trop large, des mots rares, trop peu de coordonnées.", "recognize what breaks vectors: a window too wide, rare words, too few coordinates."),
      ]}
      needs={[{ to: "/acp", name: tr("PCA", "PCA") }]}
      lesson={(go) => <EmbeddingsLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={EMBEDDING_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Answers challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("window") && <Choice question={WINDOW} value={knobs.window} options={WINDOW_OPTIONS} onChange={(window) => set({ window })} />}
              {challenge.offers.includes("length") && <Choice question={LENGTH} value={knobs.length} options={LENGTH_OPTIONS} onChange={(length) => set({ length })} />}
              {challenge.offers.includes("room") && <Choice question={ROOM} value={knobs.room} options={ROOM_OPTIONS} onChange={(room) => set({ room })} />}
            </>
          )} />
      )}
      memo={() => <EmbeddingsMemo />} />
  );
}

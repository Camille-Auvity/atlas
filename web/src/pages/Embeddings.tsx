import { useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { VectorRows, WordBars, WordPlane } from "../components/lab/embeddingCharts";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, FAMILY_COLORS, SKY } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  analogyRun, ANALOGIES, countRun, DIM, EMBEDDING_CHALLENGES, EPOCHS, OPENING, PHRASES, SENTENCES, trialRun, viewRun, written,
  type EmbeddingChallenge, type EmbeddingKnobs, type LengthFix, type RoomFix, type Weight, type WindowFix,
} from "../lib/challenges/embeddings";
import { FAMILY_NAMES, familyOf, shown, WORDS } from "../lib/demos/embeddings";
import { fixed, percentOf } from "../lib/format";
import { tr } from "../lib/i18n";
import { analogyReading, nearWordReading, passesReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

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
const PICKED: [string, string][] = ["reine", "roi", "fille", "chat", "vache", "pomme"].map((w) => [w, shown(w)]);
const WEIGHTS: [Weight, string][] = [["raw", tr("Comptes bruts", "Raw counts")], ["ppmi", "PPMI"]];
const CALCULATIONS: [number, string][] = [0, 1, 4, 6].map((i) => [i, written(ANALOGIES[i])]);
const DIMENSIONS: [number, string][] = [[2, "2"], [4, "4"], [DIM, String(DIM)]];
const NOTHING = tr("Rien", "Nothing");
const WINDOW_OPTIONS: [WindowFix, string][] = [
  ["none", NOTHING], ["wider", tr("Une fenêtre de 50 mots", "A 50-word window")], ["more", tr("Deux fois plus de phrases", "Twice as many sentences")],
  ["ppmi", tr("Pondérer par PPMI", "Weight by PPMI")], ["narrow", tr("Une fenêtre de 2 mots", "A 2-word window")],
];
const LENGTH_OPTIONS: [LengthFix, string][] = [
  ["none", NOTHING], ["more", tr("Cinq fois plus de phrases", "Five times as many sentences")], ["window", tr("Une fenêtre de 5 mots", "A 5-word window")],
  ["cosine", tr("Comparer les angles", "Compare the angles")],
];
const ROOM_OPTIONS: [RoomFix, string][] = [
  ["none", NOTHING], ["more", tr("Dix fois plus de phrases", "Ten times as many sentences")], ["longer", tr("Dix fois plus de passages", "Ten times as many passes")],
  ["eight", tr("Huit coordonnées", "Eight coordinates")],
];

const WORD = tr("Quel mot regarder ?", "Which word to look at?");
const NEAR = tr("Combien de mots de chaque côté ?", "How many words on each side?");
const COUNT = tr("Comment compter ?", "How to count?");
const CALCULATION = tr("Quel calcul faire ?", "Which calculation to do?");
const COORDINATES = tr("Combien de coordonnées par mot ?", "How many coordinates per word?");
const WINDOW = tr("Que changer au comptage ?", "What to change in the counting?");
const LENGTH = tr("Que changer à la comparaison ?", "What to change in the comparison?");
const ROOM = tr("Que changer à l’apprentissage ?", "What to change in the learning?");

const two = (v: number) => fixed(v, 2);
/** Four sentences of the text that hold the word, each said differently. */
const examples = (word: string) => [...new Set(SENTENCES.filter((s) => s.includes(word)).map((s) => s.map(shown).join(" ")))].slice(0, 4);

/** The pairs of the sheet, with round counts: the word « reine » among a thousand pairs. */
const HAND = [
  ["une", tr("40 × 200 / 1 000 = 8", "40 × 200 / 1,000 = 8"), "32", "log₂(32 / 8) = 2"],
  ["règne", tr("40 × 25 / 1 000 = 1", "40 × 25 / 1,000 = 1"), "8", "log₂(8 / 1) = 3"],
  ["dort", tr("40 × 100 / 1 000 = 4", "40 × 100 / 1,000 = 4"), "2", tr("moins que le hasard\u00a0: 0", "less than chance: 0")],
];

function Answers({ challenge, knobs }: { challenge: EmbeddingChallenge; knobs: EmbeddingKnobs }): JSX.Element {
  const trial = trialRun(challenge.id, knobs);
  return (
    <>
      <p className="muted small-text">{challenge.id === "room" ? tr("Chaque calcul, et le mot sur lequel il tombe :", "Each calculation, and the word it lands on:") : tr("Chaque mot, et son plus proche voisin :", "Each word, and its nearest neighbor:")}</p>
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
    if (part === "count") {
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
    if (part === "learn") {
      const view = viewRun(epoch);
      return (
        <>
          <WordPlane points={view.points.map((p) => ({ ...p, word: shown(p.word) }))} label={tr("Les seize mots placés d’après leurs vecteurs", "The sixteen words placed by their vectors")} />
          <ul className="family-key">
            {Object.entries(FAMILY_COLORS).map(([family, colour]) => <li key={family}><span style={{ background: colour }} aria-hidden="true" />{FAMILY_NAMES[family as keyof typeof FAMILY_NAMES]}</li>)}
          </ul>
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={tr(`Passages : ${epoch} sur ${EPOCHS}`, `Passes: ${epoch} of ${EPOCHS}`)} />
          <p className="muted small-text">{tr(`Les ${DIM} coordonnées vues dans un plan, le même à chaque passage : les deux premières composantes principales des vecteurs finaux, qui portent ${Math.round(view.shares * 100)} % de leur variance. Les familles sont coloriées pour le lecteur ; le programme ne les connaît pas.`, `The ${DIM} coordinates seen in a plane, the same at every pass: the first two principal components of the final vectors, which carry ${percentOf(view.shares)} of their variance. The families are colored for the reader; the program does not know them.`)}</p>
        </>
      );
    }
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

  const first = countRun(OPENING.word, OPENING.window, "ppmi");

  return (
    <ThreeMoments to="/plongements-de-mots" title={tr("Plongements de mots", "Word embeddings")}
      lead={tr("Changer les mots en nombres, de sorte que des mots employés de la même façon se retrouvent côte à côte.", "Turning words into numbers, so that words used in the same way end up side by side.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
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
      course={() => (
        <CourseSheet
          retain={tr([
            "Un plongement représente chaque mot par une liste de nombres, un vecteur.",
            "Des mots employés avec les mêmes voisins reçoivent des vecteurs proches.",
            "On compare les vecteurs par l’angle qu’ils font, avec le cosinus.",
            "Les coordonnées s’obtiennent en comptant puis en pondérant, ou s’apprennent en devinant les voisins.",
          ], [
            "An embedding represents each word by a list of numbers, a vector.",
            "Words used with the same neighbors get vectors that are close.",
            "Vectors are compared by the angle they make, using the cosine.",
            "The coordinates are obtained by counting and then weighting, or learned by guessing the neighbors.",
          ])}
          source={tr(<>Source : Introduction to Machine Learning, qui annonce les plongements pour la séance 7 (« Embeddings: words and sentences as vectors »). Cette fiche a été écrite avant ses diapositives et va au-delà de ce que le cours en a dit jusque-là. Petit texte écrit par le code ; comptages et apprentissage (skip-gram avec exemples négatifs) en JavaScript dans votre navigateur.{" "}
            <Link to="/reseaux-convolutifs">Voir aussi les réseaux convolutifs</Link> · <Link to="/acp">l’analyse en composantes principales</Link></>,
          <>Source: Introduction to Machine Learning, which announces embeddings for session 7 (“Embeddings: words and sentences as vectors”). This entry was written before its slides and goes beyond what the course has said about them so far. Short text written by the code, in French (the page glosses its words in English); counting and learning (skip-gram with negative examples) in JavaScript in your browser.{" "}
            <Link to="/reseaux-convolutifs">See also convolutional networks</Link> · <Link to="/acp">principal component analysis</Link></>)}>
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
        </CourseSheet>
      )} />
  );
}

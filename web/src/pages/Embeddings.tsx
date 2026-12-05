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
import { familyOf, WORDS } from "../lib/demos/embeddings";
import { analogyReading, nearWordReading, passesReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "count", name: "Compter les voisins" }, { id: "learn", name: "Des coordonnées apprises" }, { id: "compute", name: "Calculer avec des mots" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  count: `Un petit texte de ${PHRASES} phrases. Choisissez un mot : on compte ce qui se dit près de lui, et on cherche le mot dont les comptes ressemblent le plus aux siens.`,
  learn: `Cette fois, chaque mot reçoit ${DIM} nombres, d’abord au hasard. Le programme les corrige pour deviner les voisins de chaque mot : faites défiler les passages.`,
  compute: "Les mots sont devenus des nombres : on peut les soustraire et les additionner. Choisissez un calcul et voyez sur quel mot il tombe.",
};
const PICKED: [string, string][] = ["reine", "roi", "fille", "chat", "vache", "pomme"].map((w) => [w, w]);
const WEIGHTS: [Weight, string][] = [["raw", "Comptes bruts"], ["ppmi", "PPMI"]];
const CALCULATIONS: [number, string][] = [0, 1, 4, 6].map((i) => [i, written(ANALOGIES[i])]);
const DIMENSIONS: [number, string][] = [[2, "2"], [4, "4"], [DIM, String(DIM)]];
const WINDOW_OPTIONS: [WindowFix, string][] = [["none", "Rien"], ["wider", "Une fenêtre de 50 mots"], ["more", "Deux fois plus de phrases"], ["ppmi", "Pondérer par PPMI"], ["narrow", "Une fenêtre de 2 mots"]];
const LENGTH_OPTIONS: [LengthFix, string][] = [["none", "Rien"], ["more", "Cinq fois plus de phrases"], ["window", "Une fenêtre de 5 mots"], ["cosine", "Comparer les angles"]];
const ROOM_OPTIONS: [RoomFix, string][] = [["none", "Rien"], ["more", "Dix fois plus de phrases"], ["longer", "Dix fois plus de passages"], ["eight", "Huit coordonnées"]];

const WORD = "Quel mot regarder ?";
const NEAR = "Combien de mots de chaque côté ?";
const COUNT = "Comment compter ?";
const CALCULATION = "Quel calcul faire ?";
const COORDINATES = "Combien de coordonnées par mot ?";
const WINDOW = "Que changer au comptage ?";
const LENGTH = "Que changer à la comparaison ?";
const ROOM = "Que changer à l’apprentissage ?";

const two = (v: number) => v.toFixed(2).replace(".", ",").replace("-", "−");
/** Four sentences of the text that hold the word, each said differently. */
const examples = (word: string) => [...new Set(SENTENCES.filter((s) => s.includes(word)).map((s) => s.join(" ")))].slice(0, 4);

/** The pairs of the sheet, with round counts: the word « reine » among a thousand pairs. */
const HAND = [
  ["une", "40 × 200 / 1 000 = 8", "32", "log₂(32 / 8) = 2"],
  ["règne", "40 × 25 / 1 000 = 1", "8", "log₂(8 / 1) = 3"],
  ["dort", "40 × 100 / 1 000 = 4", "2", "moins que le hasard\u00a0: 0"],
];

function Answers({ challenge, knobs }: { challenge: EmbeddingChallenge; knobs: EmbeddingKnobs }): JSX.Element {
  const trial = trialRun(challenge.id, knobs);
  return (
    <>
      <p className="muted small-text">{challenge.id === "room" ? "Chaque calcul, et le mot sur lequel il tombe :" : "Chaque mot, et son plus proche voisin :"}</p>
      <ul className="word-answers" aria-label="Les réponses">
        {trial.rows.map((row) => (
          <li key={row.asked} className={row.right ? "right" : "wrong"}>
            <span>{row.asked}</span>
            <span aria-hidden="true">→</span>
            <strong>{row.found}</strong>
            <span>{row.right ? "✓" : "✗"}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function Embeddings(): JSX.Element {
  useDocumentTitle("Atlas — Plongements de mots");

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
        <ResultCard wide headline={["Mot le plus proche", nearest.word]} reading={nearWordReading({ word, nearest: nearest.word, same: familyOf(nearest.word) === familyOf(word) })}
          figures={[["Cosinus de l’angle", two(nearest.score)], [`Phrases avec « ${word} »`, String(counted.times)]]} />
      );
    }
    if (part === "learn") {
      const view = viewRun(epoch);
      return (
        <ResultCard wide headline={["Mots près de leur famille", `${view.mates} sur ${WORDS.length}`]} reading={passesReading({ epoch, mates: view.mates, total: WORDS.length })}
          figures={[["Perte moyenne", two(view.loss)], ["Coordonnées par mot", String(DIM)]]} />
      );
    }
    const run = analogyRun(asked, dim);
    return (
      <ResultCard wide headline={["Mot trouvé", run.found]} reading={analogyReading({ ...run.asked, found: run.found })}
        figures={[["Cosinus avec le calcul", two(run.top[0].score)], ["Analogies justes", `${run.solved} sur ${ANALOGIES.length}`]]} />
    );
  };

  const chart = () => {
    if (part === "count") {
      return (
        <>
          <ul className="sentences" aria-label="Quelques phrases du corpus">
            {examples(word).map((s) => <li key={s}>{s}</li>)}
          </ul>
          <figure>
            <figcaption>{weight === "raw" ? "Combien de fois chaque mot se trouve" : "PPMI de chaque mot trouvé"} près de « {word} »</figcaption>
            <WordBars bars={counted.contexts} label={`Les mots qui se tiennent près de « ${word} »`} />
          </figure>
          <figure>
            <figcaption>Les trois mots dont les comptes pointent le plus dans la même direction (cosinus)</figcaption>
            <WordBars bars={counted.nearest.map((n) => ({ word: n.word, value: n.score }))} most={1} colour={AMBER} best={nearest.word} label="Les trois mots les plus proches" />
          </figure>
        </>
      );
    }
    if (part === "learn") {
      const view = viewRun(epoch);
      return (
        <>
          <WordPlane points={view.points} label="Les seize mots placés d’après leurs vecteurs" />
          <ul className="family-key">
            {Object.entries(FAMILY_COLORS).map(([family, colour]) => <li key={family}><span style={{ background: colour }} aria-hidden="true" />{family}</li>)}
          </ul>
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={`Passages : ${epoch} sur ${EPOCHS}`} />
          <p className="muted small-text">Les {DIM} coordonnées vues dans un plan, le même à chaque passage : les deux premières composantes principales des vecteurs finaux, qui portent {Math.round(view.shares * 100)} % de leur variance. Les familles sont coloriées pour le lecteur ; le programme ne les connaît pas.</p>
        </>
      );
    }
    const run = analogyRun(asked, dim);
    return (
      <>
        <figure>
          <figcaption>{written(run.asked)}, coordonnée par coordonnée (vecteurs ramenés à la longueur 1)</figcaption>
          <VectorRows rows={run.rows} label="Les vecteurs du calcul" />
        </figure>
        <figure>
          <figcaption>Les mots les plus proches du résultat, les trois mots du calcul mis à part</figcaption>
          <WordBars bars={run.top.map((t) => ({ word: t.word, value: t.score }))} most={1} colour={AMBER} best={run.asked.answer} label="Les mots les plus proches du résultat" />
        </figure>
        <p className="muted small-text">La dernière ligne des cases est le mot attendu : plus elle ressemble à la ligne « le calcul », mieux c’est.</p>
      </>
    );
  };

  const controls = () => {
    if (part === "count") {
      return (
        <>
          <Choice question={WORD} value={word} options={PICKED} onChange={setWord} />
          <Slider question={NEAR} value={near} min={1} max={4} ends={["un seul", "quatre"]} onChange={setNear} />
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
    <ThreeMoments to="/plongements-de-mots" title="Plongements de mots"
      lead="Changer les mots en nombres, de sorte que des mots employés de la même façon se retrouvent côte à côte."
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
          retain={[
            "Un plongement représente chaque mot par une liste de nombres, un vecteur.",
            "Des mots employés avec les mêmes voisins reçoivent des vecteurs proches.",
            "On compare les vecteurs par l’angle qu’ils font, avec le cosinus.",
            "Les coordonnées s’obtiennent en comptant puis en pondérant, ou s’apprennent en devinant les voisins.",
          ]}
          source={<>Source : Introduction to Machine Learning, qui annonce les plongements pour la séance 7 (« Embeddings: words and sentences as vectors »). Cette fiche a été écrite avant ses diapositives et va au-delà de ce que le cours en a dit jusque-là. Petit texte écrit par le code ; comptages et apprentissage (skip-gram avec exemples négatifs) en JavaScript dans votre navigateur.{" "}
            <Link to="/reseaux-convolutifs">Voir aussi les réseaux convolutifs</Link> · <Link to="/acp">l’analyse en composantes principales</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Un ordinateur ne calcule qu’avec des nombres. On pourrait numéroter les mots, mais le numéro ne dirait rien de leur sens.</p>
            <p>On connaît un mot par ses fréquentations : « reine » et « princesse » se disent près des mêmes mots. Il suffit de décrire chaque mot par ces fréquentations.</p>
            <p>Le cours prévoit d’aller des mots aux nombres par étapes : dictionnaires de mots positifs et négatifs en finance, sac de mots, plongements, puis transformers.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>PPMI = max(0, log₂(observé / attendu))</>} name={`pour « ${OPENING.word} » et « ${first.contexts[0].word} »`} value={two(first.contexts[0].value)} color={SKY} />
              <span>,</span>
              <Term expr={<>cos = u · v / (‖u‖ ‖v‖)</>} name={`entre « ${OPENING.word} » et « ${first.nearest[0].word} »`} value={two(first.nearest[0].score)} color={AMBER} />
            </div>
            <p>« attendu » est le compte que donnerait le hasard : le total du mot, fois le total du voisin, divisé par le nombre de paires. Le cosinus vaut 1 pour deux vecteurs de même direction et 0 pour deux vecteurs à angle droit.</p>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Prenons des comptes ronds. Sur 1 000 paires de voisins, « reine » en occupe 40 ; « une » en occupe 200, « règne » 25 et « dort » 100.</p>
            <div className="panel hand">
              <table className="fit" aria-label="Une PPMI à la main">
                <thead><tr><th scope="col">voisin</th><th scope="col">attendu au hasard</th><th scope="col">observé</th><th scope="col">PPMI</th></tr></thead>
                <tbody>{HAND.map(([name, expected, seen, value]) => <tr key={name}><th scope="row">{name}</th><td>{expected}</td><td className="whole">{seen}</td><td>{value}</td></tr>)}</tbody>
              </table>
            </div>
            <p>« règne » est plus rare que « une », mais bien plus parlant : on le trouve huit fois plus que ne le voudrait le hasard.</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>La fenêtre décide de ce qui compte comme voisin. Trop large, elle ramasse des phrases qui parlent d’autre chose.</p>
            <p>La distance entre deux vecteurs dépend de leur longueur, donc de la fréquence des mots. L’angle s’en affranchit.</p>
            <p>Un mot n’a qu’un vecteur, quel que soit son sens : « avocat » le fruit et « avocat » le juriste sont confondus. L’attention des transformers répond à ce problème.</p>
            <p>Les vecteurs reproduisent ce que disent les textes, préjugés compris. Ici, le texte est minuscule et écrit pour la leçon ; les vrais plongements sont appris sur des milliards de mots, avec des centaines de coordonnées, et leurs analogies sont moins nettes.</p>
          </section>
        </CourseSheet>
      )} />
  );
}

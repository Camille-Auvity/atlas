import { useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { HiddenPlane, NetDiagram, PiecesPlane, VeePlot } from "../components/lab/forwardCharts";
import { ClassPlane } from "../components/lab/perceptronCharts";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, MINT, SKY } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  CORNERS, FORWARD_CHALLENGES, OPENING, piecesRun, thresholdRun, trialRun, VEE,
  type FlatFix, type ForwardChallenge, type ForwardKnobs, type UnitsFix,
} from "../lib/challenges/forward";
import { courseSteps, hiddenOf, type Final } from "../lib/demos/forward";
import { COURSE_NET, COURSE_SAMPLE, forward, type Activation, type Sample } from "../lib/demos/net";
import type { Labelled } from "../lib/demos/perceptron";
import { hiddenReading, passReading, piecesReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

/** The width of the viewBox of each of the two planes of the corners, drawn side by side. */
const TWIN = 360;

const PARTS = [{ id: "pass", name: "La passe, neurone après neurone" }, { id: "hidden", name: "Ce que la couche cachée fabrique" }, { id: "pieces", name: "Compter les morceaux" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  pass: "Le petit réseau calculé à la main dans le cours. Choisissez l’observation, puis suivez le calcul de gauche à droite.",
  hidden: "Un autre réseau de deux neurones cachés, réglé à la main. Voyez les observations telles qu’elles arrivent, puis telles que la sortie les voit.",
  pieces: "Des réseaux aux poids tirés au hasard, quatre neurones par couche. Aucun n’a appris : on regarde seulement ce qu’ils peuvent dessiner.",
};
const FUNCTIONS: [Activation, string][] = [["relu", "Oui"], ["none", "Non"]];
const FLAT_OPTIONS: [FlatFix, string][] = [["none", "Rien"], ["deeper", "Une couche de plus"], ["wider", "Quatre fois plus de neurones"], ["relu", "Une ReLU entre les couches"]];
const UNITS_OPTIONS: [UnitsFix, string][] = [["raw", "Les donner telles quelles"], ["own", "Les centrer et réduire entre elles"], ["train", "Reprendre les nombres de l’entraînement"]];
const FINAL_OPTIONS: [Final, string][] = [["relu", "ReLU"], ["sigmoid", "Sigmoïde"], ["none", "Aucune"]];

const FIRST = "Que vaut la première entrée ?";
const SECOND = "Que vaut la seconde entrée ?";
const CUT = "Où couper dans le nouveau plan ?";
const LAYERS = "Combien de couches cachées ?";
const RELU = "Une ReLU après chaque somme ?";
const FLAT = "Que changer au réseau ?";
const UNITS = "Que faire des nouvelles observations ?";
const FINAL = "Quelle fonction à la sortie ?";

const short = (v: number) => String(Math.round(v * 1000) / 1000).replace(".", ",").replace("-", "−");

/** The pass of the slide, for its observation (1, 2). */
const BY_HAND = courseSteps(COURSE_SAMPLE.x);
const HAND_ROWS = [
  ["Neurone 1", "max(0 ; 1 + 0,5×1 − 1×2)", short(BY_HAND.hidden[0].h)],
  ["Neurone 2", "max(0 ; −1 + 1×1 + 0,5×2)", short(BY_HAND.hidden[1].h)],
  ["Sortie", "0,5 + 1×0 + 2×1", short(BY_HAND.output)],
  ["Perte", "½ (2,5 − 2)²", short(BY_HAND.loss)],
];

/** Observations marked one and nothing, drawn as the two classes of the plane. */
const drawn = (data: Sample[]): Labelled => ({ points: data.map((d) => d.x), labels: data.map((d) => (d.y === 1 ? 1 : -1)) });
const CLASSES = drawn(CORNERS);

function Shapes(): JSX.Element {
  return <p className="muted small-text">Ronds bleus : classe 1. Carrés corail : classe 0.</p>;
}

/** The picture of a broken pass. */
function Challenged({ challenge, knobs }: { challenge: ForwardChallenge; knobs: ForwardKnobs }): JSX.Element {
  const run = trialRun(challenge.id, knobs);
  if (challenge.id === "final") {
    return (
      <>
        <VeePlot data={VEE} answer={run.answer} label="Les observations et la réponse du réseau avec cette sortie" />
        <p className="muted small-text">En vert, la réponse du réseau ; les poids sont les mêmes quel que soit votre choix.</p>
      </>
    );
  }
  return (
    <>
      <ClassPlane data={drawn(run.data)} sides={run.answer} ringed={run.wrong} label="Les observations et la classe que le réseau répond partout dans le plan" />
      <Shapes />
      <p className="muted small-text">Les teintes montrent la classe répondue ; les observations mal classées sont cerclées.</p>
      {challenge.id === "units" && <p className="muted small-text">Chaque observation reste dessinée à sa place sur l’échelle de l’entraînement, quoi que reçoive le réseau.</p>}
    </>
  );
}

export default function Forward(): JSX.Element {
  useDocumentTitle("Atlas — Propagation avant");

  const [part, setPart] = useState<Part>("pass");
  const [x1, setX1] = useState(OPENING.x1);
  const [x2, setX2] = useState(OPENING.x2);
  const [threshold, setThreshold] = useState(OPENING.threshold);
  const [layers, setLayers] = useState(OPENING.layers);
  const [activation, setActivation] = useState<Activation>(OPENING.activation);
  const [broken, setBroken] = useState(() => untouched(FORWARD_CHALLENGES));
  // Step 1 shows the inputs alone; then the two hidden neurons, then the output.
  const player = useStepper(4, 4, 900);

  const step = player.step - 1;
  const here = courseSteps([x1, x2]);
  const neuron = (j: number) => (step > j ? `z = ${short(here.hidden[j].z)}, h = ${short(here.hidden[j].h)}` : "pas encore");
  const cut = thresholdRun(threshold);
  const pieces = piecesRun(layers, activation);

  const result = () => {
    if (part === "pass") {
      return (
        <ResultCard wide headline={["Sortie ŷ", step > 2 ? short(here.output) : "pas encore"]} reading={passReading({ step, hidden: here.hidden.map((n) => n.h) })}
          figures={[["Neurone 1", neuron(0)], ["Neurone 2", neuron(1)]]} />
      );
    }
    if (part === "hidden") {
      return (
        <ResultCard wide headline={["Observations mal classées", `${cut.wrong.length} sur ${CORNERS.length}`]} reading={hiddenReading({ errors: cut.wrong.length, threshold })}
          figures={[["Sortie", `h₁ + h₂ − ${short(threshold)}`], ["Neurones cachés", "2"]]} />
      );
    }
    return (
      <ResultCard wide headline={["Morceaux plats du plan", String(pieces.count)]} reading={piecesReading({ activation, count: pieces.count, layers })}
        figures={[["Couches cachées", String(layers)], ["Poids et biais", String(pieces.weights)]]} />
    );
  };

  const chart = () => {
    if (part === "pass") {
      return (
        <>
          <NetDiagram x={[x1, x2]} hidden={here.hidden} output={here.output} step={step}
            weights={COURSE_NET.map((l) => l.w)} biases={COURSE_NET.map((l) => l.b)} label="Le réseau et les valeurs calculées jusqu’ici" />
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={`Neurones calculés : ${step} sur 3`} />
          <p className="muted small-text">Sur chaque lien, son poids. En pointillé, un neurone pas encore calculé ou éteint.</p>
        </>
      );
    }
    if (part === "hidden") {
      return (
        <>
          <div className="duo">
            <figure>
              <figcaption>À l’entrée : x₁ et x₂</figcaption>
              <ClassPlane width={TWIN} data={CLASSES} sides={(p) => { const [a, b] = hiddenOf(cut.net, p); return a + b - threshold; }} ringed={cut.wrong}
                label="Les observations à l’entrée et le partage du plan par le réseau" />
            </figure>
            <figure>
              <figcaption>Après la couche cachée : h₁ et h₂</figcaption>
              <HiddenPlane width={TWIN} points={CORNERS.map((d) => hiddenOf(cut.net, d.x))} classes={CORNERS.map((d) => d.y)} threshold={threshold} ringed={cut.wrong}
                label="Les observations après la couche cachée et la droite de la sortie" />
            </figure>
          </div>
          <Shapes />
          <p className="muted small-text">h₁ = max(0, x₁ + x₂) et h₂ = max(0, −x₁ − x₂). La droite tracée après la couche cachée dessine, à l’entrée, deux frontières.</p>
        </>
      );
    }
    return (
      <>
        <PiecesPlane value={pieces.value} piece={pieces.piece} label="La réponse du réseau sur le plan et les bords de ses morceaux plats" />
        <p className="muted small-text">En bleu, plus la teinte est dense, plus la réponse est grande. En ambre, les bords entre deux morceaux, là où un neurone s’allume ou s’éteint.</p>
      </>
    );
  };

  const controls = () => {
    if (part === "pass") {
      return (
        <>
          <Slider question={FIRST} value={x1} output={short(x1)} min={-3} max={3} step={0.5} ends={["négative", "positive"]} onChange={setX1} />
          <Slider question={SECOND} value={x2} output={short(x2)} min={-3} max={3} step={0.5} ends={["négative", "positive"]} onChange={setX2} />
        </>
      );
    }
    if (part === "hidden") {
      return <Slider question={CUT} value={threshold} output={short(threshold)} min={0} max={1.6} step={0.05} ends={["près de l’origine", "loin"]} onChange={(v) => setThreshold(Math.round(v * 100) / 100)} />;
    }
    return (
      <>
        <Slider question={LAYERS} value={layers} min={1} max={4} ends={["une", "quatre"]} onChange={setLayers} />
        <Choice question={RELU} value={activation} options={FUNCTIONS} onChange={setActivation} />
      </>
    );
  };

  return (
    <ThreeMoments to="/propagation-avant" title="Propagation avant"
      lead="De l’observation à la réponse, une couche après l’autre : ce que calcule un réseau quand il répond."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={FORWARD_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("flat") && <Choice question={FLAT} value={knobs.flat} options={FLAT_OPTIONS} onChange={(flat) => set({ flat })} />}
              {challenge.offers.includes("units") && <Choice question={UNITS} value={knobs.units} options={UNITS_OPTIONS} onChange={(units) => set({ units })} />}
              {challenge.offers.includes("final") && <Choice question={FINAL} value={knobs.final} options={FINAL_OPTIONS} onChange={(final) => set({ final })} />}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "La propagation avant calcule la réponse à partir de l’observation, couche après couche.",
            "Une couche fait des sommes pondérées, puis applique une fonction à chacune.",
            "Les couches cachées fabriquent de nouvelles variables ; la sortie n’a plus qu’à les combiner.",
            "Sans fonction entre elles, toutes les couches se résument à une seule droite.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 5, partie D (les couches, la passe avant à la main, le rôle de l’activation). Les trois défis vont plus loin que les diapositives. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/neurone">Voir aussi un neurone seul</Link> · <Link to="/reseau-de-neurones">le réseau de neurones</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Une chaîne d’ateliers : chacun reçoit ce que le précédent a fabriqué, le transforme un peu et le passe au suivant. Au bout, la réponse.</p>
            <p>Rien n’est appris pendant ce trajet : les poids sont fixés, on ne fait que calculer.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>h = max(0,&nbsp;W x + b)</>} name="la couche cachée" value={`(${here.hidden.map((n) => short(n.h)).join(" ; ")})`} color={SKY} />
              <span>,</span>
              <Term expr={<>ŷ = c + v · h</>} name="la sortie" value={short(here.output)} color={MINT} />
              <span>,</span>
              <Term expr={<>W₂(W₁x) = (W₂W₁)x</>} name="sans la ReLU, deux couches n’en font qu’une" value={`ŷ = ${short(forward(COURSE_NET, [x1, x2], "none").output)} ici`} color={AMBER} />
            </div>
            <p>Chaque ligne de W contient les poids d’un neurone de la couche ; la fonction s’applique à chaque somme séparément.</p>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>La passe avant de la séance 5, pour l’observation (1 ; 2) et la cible 2.</p>
            <div className="panel hand">
              <table className="fit" aria-label="La passe à la main">
                <thead><tr><th scope="col">étape</th><th scope="col">calcul</th><th scope="col">résultat</th></tr></thead>
                <tbody>
                  {HAND_ROWS.map(([name, work, found]) => <tr key={name}><th scope="row">{name}</th><td>{work}</td><td className="whole">{found}</td></tr>)}
                </tbody>
              </table>
            </div>
            <p>Le premier neurone est éteint pour cette observation : sa somme vaut −0,5, il n’ajoute rien à la sortie.</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>Les nouvelles observations doivent être mises à l’échelle avec les mêmes nombres qu’à l’entraînement, pas avec les leurs.</p>
            <p>La sortie doit pouvoir prendre toutes les valeurs de la cible : une ReLU y interdit le négatif, une sigmoïde tout ce qui sort de 0 à 1.</p>
            <p>Empiler des couches sans fonction ajoute des poids, mais rien à ce que le réseau sait dessiner.</p>
          </section>
        </CourseSheet>
      )} />
  );
}

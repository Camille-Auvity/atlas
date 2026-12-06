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
import { LANG, tr } from "../lib/i18n";
import { hiddenReading, passReading, piecesReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

/** The width of the viewBox of each of the two planes of the corners, drawn side by side. */
const TWIN = 360;

const PARTS = [
  { id: "pass", name: tr("La passe, neurone après neurone", "The pass, neuron by neuron") },
  { id: "hidden", name: tr("Ce que la couche cachée fabrique", "What the hidden layer builds") },
  { id: "pieces", name: tr("Compter les morceaux", "Counting the pieces") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  pass: tr("Le petit réseau calculé à la main dans le cours. Choisissez l’observation, puis suivez le calcul de gauche à droite.",
    "The small network worked out by hand in the course. Pick the observation, then follow the calculation from left to right."),
  hidden: tr("Un autre réseau de deux neurones cachés, réglé à la main. Voyez les observations telles qu’elles arrivent, puis telles que la sortie les voit.",
    "Another network with two hidden neurons, set by hand. See the observations as they arrive, then as the output sees them."),
  pieces: tr("Des réseaux aux poids tirés au hasard, quatre neurones par couche. Aucun n’a appris : on regarde seulement ce qu’ils peuvent dessiner.",
    "Networks with randomly drawn weights, four neurons per layer. None has learned: we only look at what they can draw."),
};
const FUNCTIONS: [Activation, string][] = [["relu", tr("Oui", "Yes")], ["none", tr("Non", "No")]];
const FLAT_OPTIONS: [FlatFix, string][] = [
  ["none", tr("Rien", "Nothing")],
  ["deeper", tr("Une couche de plus", "One more layer")],
  ["wider", tr("Quatre fois plus de neurones", "Four times as many neurons")],
  ["relu", tr("Une ReLU entre les couches", "A ReLU between the layers")],
];
const UNITS_OPTIONS: [UnitsFix, string][] = [
  ["raw", tr("Les donner telles quelles", "Feed them as they are")],
  ["own", tr("Les centrer et réduire entre elles", "Center and scale them among themselves")],
  ["train", tr("Reprendre les nombres de l’entraînement", "Reuse the numbers from training")],
];
const FINAL_OPTIONS: [Final, string][] = [["relu", "ReLU"], ["sigmoid", tr("Sigmoïde", "Sigmoid")], ["none", tr("Aucune", "None")]];

const FIRST = tr("Que vaut la première entrée ?", "What is the first input?");
const SECOND = tr("Que vaut la seconde entrée ?", "What is the second input?");
const CUT = tr("Où couper dans le nouveau plan ?", "Where to cut in the new plane?");
const LAYERS = tr("Combien de couches cachées ?", "How many hidden layers?");
const RELU = tr("Une ReLU après chaque somme ?", "A ReLU after each sum?");
const FLAT = tr("Que changer au réseau ?", "What to change in the network?");
const UNITS = tr("Que faire des nouvelles observations ?", "What to do with the new observations?");
const FINAL = tr("Quelle fonction à la sortie ?", "Which function at the output?");

const short = (v: number) => {
  const text = String(Math.round(v * 1000) / 1000);
  return (LANG === "en" ? text : text.replace(".", ",")).replace("-", "−");
};
const NOT_YET = tr("pas encore", "not yet");

/** The pass of the slide, for its observation (1, 2). */
const BY_HAND = courseSteps(COURSE_SAMPLE.x);
const HAND_ROWS = [
  [tr("Neurone 1", "Neuron 1"), tr("max(0 ; 1 + 0,5×1 − 1×2)", "max(0, 1 + 0.5×1 − 1×2)"), short(BY_HAND.hidden[0].h)],
  [tr("Neurone 2", "Neuron 2"), tr("max(0 ; −1 + 1×1 + 0,5×2)", "max(0, −1 + 1×1 + 0.5×2)"), short(BY_HAND.hidden[1].h)],
  [tr("Sortie", "Output"), tr("0,5 + 1×0 + 2×1", "0.5 + 1×0 + 2×1"), short(BY_HAND.output)],
  [tr("Perte", "Loss"), tr("½ (2,5 − 2)²", "½ (2.5 − 2)²"), short(BY_HAND.loss)],
];

/** Observations marked one and nothing, drawn as the two classes of the plane. */
const drawn = (data: Sample[]): Labelled => ({ points: data.map((d) => d.x), labels: data.map((d) => (d.y === 1 ? 1 : -1)) });
const CLASSES = drawn(CORNERS);

function Shapes(): JSX.Element {
  return <p className="muted small-text">{tr("Ronds bleus : classe 1. Carrés corail : classe 0.", "Blue circles: class 1. Coral squares: class 0.")}</p>;
}

/** The picture of a broken pass. */
function Challenged({ challenge, knobs }: { challenge: ForwardChallenge; knobs: ForwardKnobs }): JSX.Element {
  const run = trialRun(challenge.id, knobs);
  if (challenge.id === "final") {
    return (
      <>
        <VeePlot data={VEE} answer={run.answer} label={tr("Les observations et la réponse du réseau avec cette sortie", "The observations and the network’s answer with this output")} />
        <p className="muted small-text">{tr("En vert, la réponse du réseau ; les poids sont les mêmes quel que soit votre choix.", "In green, the network’s answer; the weights are the same whatever you choose.")}</p>
      </>
    );
  }
  return (
    <>
      <ClassPlane data={drawn(run.data)} sides={run.answer} ringed={run.wrong} label={tr("Les observations et la classe que le réseau répond partout dans le plan", "The observations and the class the network answers everywhere in the plane")} />
      <Shapes />
      <p className="muted small-text">{tr("Les teintes montrent la classe répondue ; les observations mal classées sont cerclées.", "The tints show the class answered; misclassified observations are ringed.")}</p>
      {challenge.id === "units" && <p className="muted small-text">{tr("Chaque observation reste dessinée à sa place sur l’échelle de l’entraînement, quoi que reçoive le réseau.", "Each observation stays drawn in its place on the training scale, whatever the network receives.")}</p>}
    </>
  );
}

export default function Forward(): JSX.Element {
  useDocumentTitle(tr("Atlas — Propagation avant", "Atlas — Forward pass"));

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
  const neuron = (j: number) => (step > j ? `z = ${short(here.hidden[j].z)}, h = ${short(here.hidden[j].h)}` : NOT_YET);
  const cut = thresholdRun(threshold);
  const pieces = piecesRun(layers, activation);

  const result = () => {
    if (part === "pass") {
      return (
        <ResultCard wide headline={[tr("Sortie ŷ", "Output ŷ"), step > 2 ? short(here.output) : NOT_YET]} reading={passReading({ step, hidden: here.hidden.map((n) => n.h) })}
          figures={[[tr("Neurone 1", "Neuron 1"), neuron(0)], [tr("Neurone 2", "Neuron 2"), neuron(1)]]} />
      );
    }
    if (part === "hidden") {
      return (
        <ResultCard wide headline={[tr("Observations mal classées", "Observations misclassified"), tr(`${cut.wrong.length} sur ${CORNERS.length}`, `${cut.wrong.length} of ${CORNERS.length}`)]} reading={hiddenReading({ errors: cut.wrong.length, threshold })}
          figures={[[tr("Sortie", "Output"), `h₁ + h₂ − ${short(threshold)}`], [tr("Neurones cachés", "Hidden neurons"), "2"]]} />
      );
    }
    return (
      <ResultCard wide headline={[tr("Morceaux plats du plan", "Flat pieces of the plane"), String(pieces.count)]} reading={piecesReading({ activation, count: pieces.count, layers })}
        figures={[[tr("Couches cachées", "Hidden layers"), String(layers)], [tr("Poids et biais", "Weights and biases"), String(pieces.weights)]]} />
    );
  };

  const chart = () => {
    if (part === "pass") {
      return (
        <>
          <NetDiagram x={[x1, x2]} hidden={here.hidden} output={here.output} step={step}
            weights={COURSE_NET.map((l) => l.w)} biases={COURSE_NET.map((l) => l.b)} label={tr("Le réseau et les valeurs calculées jusqu’ici", "The network and the values computed so far")} />
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={tr(`Neurones calculés : ${step} sur 3`, `Neurons computed: ${step} of 3`)} />
          <p className="muted small-text">{tr("Sur chaque lien, son poids. En pointillé, un neurone pas encore calculé ou éteint.", "On each link, its weight. Dashed, a neuron not yet computed or switched off.")}</p>
        </>
      );
    }
    if (part === "hidden") {
      return (
        <>
          <div className="duo">
            <figure>
              <figcaption>{tr("À l’entrée : x₁ et x₂", "At the input: x₁ and x₂")}</figcaption>
              <ClassPlane width={TWIN} data={CLASSES} sides={(p) => { const [a, b] = hiddenOf(cut.net, p); return a + b - threshold; }} ringed={cut.wrong}
                label={tr("Les observations à l’entrée et le partage du plan par le réseau", "The observations at the input and how the network splits the plane")} />
            </figure>
            <figure>
              <figcaption>{tr("Après la couche cachée : h₁ et h₂", "After the hidden layer: h₁ and h₂")}</figcaption>
              <HiddenPlane width={TWIN} points={CORNERS.map((d) => hiddenOf(cut.net, d.x))} classes={CORNERS.map((d) => d.y)} threshold={threshold} ringed={cut.wrong}
                label={tr("Les observations après la couche cachée et la droite de la sortie", "The observations after the hidden layer and the output’s line")} />
            </figure>
          </div>
          <Shapes />
          <p className="muted small-text">{tr("h₁ = max(0, x₁ + x₂) et h₂ = max(0, −x₁ − x₂). La droite tracée après la couche cachée dessine, à l’entrée, deux frontières.", "h₁ = max(0, x₁ + x₂) and h₂ = max(0, −x₁ − x₂). The line drawn after the hidden layer draws two boundaries at the input.")}</p>
        </>
      );
    }
    return (
      <>
        <PiecesPlane value={pieces.value} piece={pieces.piece} label={tr("La réponse du réseau sur le plan et les bords de ses morceaux plats", "The network’s answer over the plane and the edges of its flat pieces")} />
        <p className="muted small-text">{tr("En bleu, plus la teinte est dense, plus la réponse est grande. En ambre, les bords entre deux morceaux, là où un neurone s’allume ou s’éteint.", "In blue, the denser the tint, the larger the answer. In amber, the edges between two pieces, where a neuron switches on or off.")}</p>
      </>
    );
  };

  const controls = () => {
    if (part === "pass") {
      return (
        <>
          <Slider question={FIRST} value={x1} output={short(x1)} min={-3} max={3} step={0.5} ends={[tr("négative", "negative"), tr("positive", "positive")]} onChange={setX1} />
          <Slider question={SECOND} value={x2} output={short(x2)} min={-3} max={3} step={0.5} ends={[tr("négative", "negative"), tr("positive", "positive")]} onChange={setX2} />
        </>
      );
    }
    if (part === "hidden") {
      return <Slider question={CUT} value={threshold} output={short(threshold)} min={0} max={1.6} step={0.05} ends={[tr("près de l’origine", "near the origin"), tr("loin", "far")]} onChange={(v) => setThreshold(Math.round(v * 100) / 100)} />;
    }
    return (
      <>
        <Slider question={LAYERS} value={layers} min={1} max={4} ends={[tr("une", "one"), tr("quatre", "four")]} onChange={setLayers} />
        <Choice question={RELU} value={activation} options={FUNCTIONS} onChange={setActivation} />
      </>
    );
  };

  return (
    <ThreeMoments to="/propagation-avant" title={tr("Propagation avant", "Forward pass")}
      lead={tr("De l’observation à la réponse, une couche après l’autre : ce que calcule un réseau quand il répond.", "From the observation to the answer, one layer after another: what a network computes when it answers.")}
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
          retain={tr([
            "La propagation avant calcule la réponse à partir de l’observation, couche après couche.",
            "Une couche fait des sommes pondérées, puis applique une fonction à chacune.",
            "Les couches cachées fabriquent de nouvelles variables ; la sortie n’a plus qu’à les combiner.",
            "Sans fonction entre elles, toutes les couches se résument à une seule droite.",
          ], [
            "The forward pass computes the answer from the observation, layer after layer.",
            "A layer takes weighted sums, then applies a function to each one.",
            "The hidden layers build new features; the output only has to combine them.",
            "With no function between them, all the layers boil down to a single line.",
          ])}
          source={<>{tr("Source : Introduction to Machine Learning, séance 5, partie D (les couches, la passe avant à la main, le rôle de l’activation). Les trois défis vont plus loin que les diapositives. Données simulées, calculs en JavaScript dans votre navigateur.",
            "Source: Introduction to Machine Learning, session 5, part D (the layers, the forward pass by hand, the role of the activation). The three challenges go further than the slides. Simulated data, computed in JavaScript in your browser.")}{" "}
            <Link to="/neurone">{tr("Voir aussi un neurone seul", "See also a single neuron")}</Link> · <Link to="/reseau-de-neurones">{tr("le réseau de neurones", "the neural network")}</Link></>}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Une chaîne d’ateliers : chacun reçoit ce que le précédent a fabriqué, le transforme un peu et le passe au suivant. Au bout, la réponse.", "A chain of workshops: each receives what the previous one made, transforms it a little and passes it on. At the end, the answer.")}</p>
            <p>{tr("Rien n’est appris pendant ce trajet : les poids sont fixés, on ne fait que calculer.", "Nothing is learned along the way: the weights are fixed, we only compute.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>h = max(0,&nbsp;W x + b)</>} name={tr("la couche cachée", "the hidden layer")} value={`(${here.hidden.map((n) => short(n.h)).join(tr(" ; ", ", "))})`} color={SKY} />
              <span>,</span>
              <Term expr={<>ŷ = c + v · h</>} name={tr("la sortie", "the output")} value={short(here.output)} color={MINT} />
              <span>,</span>
              <Term expr={<>W₂(W₁x) = (W₂W₁)x</>} name={tr("sans la ReLU, deux couches n’en font qu’une", "without the ReLU, two layers make just one")} value={tr(`ŷ = ${short(forward(COURSE_NET, [x1, x2], "none").output)} ici`, `ŷ = ${short(forward(COURSE_NET, [x1, x2], "none").output)} here`)} color={AMBER} />
            </div>
            <p>{tr("Chaque ligne de W contient les poids d’un neurone de la couche ; la fonction s’applique à chaque somme séparément.", "Each row of W holds the weights of one neuron of the layer; the function is applied to each sum separately.")}</p>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
            <p>{tr("La passe avant de la séance 5, pour l’observation (1 ; 2) et la cible 2.", "The forward pass from session 5, for the observation (1, 2) and the target 2.")}</p>
            <div className="panel hand">
              <table className="fit" aria-label={tr("La passe à la main", "The pass by hand")}>
                <thead><tr><th scope="col">{tr("étape", "step")}</th><th scope="col">{tr("calcul", "calculation")}</th><th scope="col">{tr("résultat", "result")}</th></tr></thead>
                <tbody>
                  {HAND_ROWS.map(([name, work, found]) => <tr key={name}><th scope="row">{name}</th><td>{work}</td><td className="whole">{found}</td></tr>)}
                </tbody>
              </table>
            </div>
            <p>{tr("Le premier neurone est éteint pour cette observation : sa somme vaut −0,5, il n’ajoute rien à la sortie.", "The first neuron is off for this observation: its sum is −0.5, it adds nothing to the output.")}</p>
          </section>
          <section>
            <h2>{tr("Les pièges", "The pitfalls")}</h2>
            <p>{tr("Les nouvelles observations doivent être mises à l’échelle avec les mêmes nombres qu’à l’entraînement, pas avec les leurs.", "New observations must be scaled with the same numbers as in training, not with their own.")}</p>
            <p>{tr("La sortie doit pouvoir prendre toutes les valeurs de la cible : une ReLU y interdit le négatif, une sigmoïde tout ce qui sort de 0 à 1.", "The output must be able to take every value of the target: a ReLU rules out negatives there, a sigmoid anything outside 0 to 1.")}</p>
            <p>{tr("Empiler des couches sans fonction ajoute des poids, mais rien à ce que le réseau sait dessiner.", "Stacking layers with no function adds weights, but nothing to what the network can draw.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}

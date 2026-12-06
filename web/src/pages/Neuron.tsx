import { useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { BentFit, LossCurve, LossTrace, OutputCurve } from "../components/lab/neuronCharts";
import { ClassPlane } from "../components/lab/perceptronCharts";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, MINT, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  computeRun, HINGE, learnRun, LEARN_EPOCHS, NEURON_CHALLENGES, OPENING, PAIRS, PROBE, RATES, slopeRun, TARGET, trialRun,
  type NeuronChallenge, type NeuronKnobs, type OriginFix, type PairId, type SureFix,
} from "../lib/challenges/neuron";
import { chain, output, total, type Activation, type Neuron as State, type Sample } from "../lib/demos/neuron";
import type { Labelled } from "../lib/demos/perceptron";
import { computeReading, slopeReading, trainingReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "sum", name: "Une somme, puis une fonction" }, { id: "slope", name: "La pente qui fait apprendre" }, { id: "learn", name: "Apprendre, pas à pas" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  sum: "Un neurone multiplie son entrée par un poids, ajoute un biais, puis applique une fonction. Réglez-les et suivez la sortie.",
  slope: "Une seule observation, dont la bonne réponse est 1. La pente de la perte dit dans quel sens, et de combien, corriger la somme z.",
  learn: "Soixante observations, deux classes qui se mêlent. À chaque passage, les poids et le biais descendent la pente de la perte.",
};
const FUNCTIONS: [Activation, string][] = [["identity", "Aucune"], ["sigmoid", "Sigmoïde"], ["relu", "ReLU"]];
const PAIR_OPTIONS = (Object.keys(PAIRS) as PairId[]).map((id): [PairId, string] => [id, PAIRS[id].name]);
const SURE_OPTIONS: [SureFix, string][] = [["squared", "Perte au carré"], ["longer", "Perte au carré, dix fois plus longtemps"], ["log", "Log-loss"]];
const ORIGIN_OPTIONS: [OriginFix, string][] = [["none", "Rien"], ["longer", "Dix fois plus de passages"], ["stride", "Un pas dix fois plus grand"], ["bias", "Un biais"]];

const FUNCTION = "Quelle fonction appliquer ?";
const WEIGHT = "Quel poids donner à l’entrée ?";
const BIAS = "Quel biais ajouter ?";
const WHERE = "Où en est la somme z ?";
const PAIR = "Quelle fonction et quelle perte ?";
const RATE = "Quelle taille de pas ?";
const SURE = "Comment le faire apprendre ?";
const START = "Quel biais au départ ?";
const ORIGIN = "Que changer ?";

/** A number with a fixed count of decimals, written the French way; what rounds to nothing has no sign. */
const fixed = (v: number, digits: number) => {
  const text = v.toFixed(digits);
  return (Number(text) === 0 ? text.replace("-", "") : text).replace(".", ",").replace("-", "−");
};
/** At most two decimals, without trailing zeros. */
const short = (v: number) => String(Math.round(v * 100) / 100).replace(".", ",").replace("-", "−");

/** The first hidden neuron of the forward pass by hand of Session 5, given here a sigmoid and the answer 1. */
const BY_HAND: { start: State; x: number[] } = { start: { w: [0.5, -1], b: 1 }, x: [1, 2] };
const handStep = (): State => {
  const { delta } = chain("log", "sigmoid", total(BY_HAND.start, BY_HAND.x), 1);
  return { w: BY_HAND.start.w.map((v, i) => v - delta * BY_HAND.x[i]), b: BY_HAND.start.b - delta };
};
const handColumn = (n: State) => [n.w.map(short).join(" ; "), short(n.b), short(total(n, BY_HAND.x)), short(output(n, BY_HAND.x, "sigmoid"))];
const HAND_NAMES = ["poids w₁ ; w₂", "biais b", "somme z", "sortie a"];
const HAND_BEFORE = handColumn(BY_HAND.start);
const HAND_AFTER = handColumn(handStep());

/** Observations marked one and nothing, drawn as the two classes of the plane. */
const drawn = (data: Sample[]): Labelled => ({ points: data.map((d) => d.x), labels: data.map((d) => (d.y === 1 ? 1 : -1)) });

function Shapes(): JSX.Element {
  return <p className="muted small-text">Ronds bleus : classe 1. Carrés corail : classe 0.</p>;
}

/** The picture of a broken run. */
function Challenged({ challenge, knobs }: { challenge: NeuronChallenge; knobs: NeuronKnobs }): JSX.Element {
  const run = trialRun(challenge.id, knobs);
  if (challenge.id === "off") {
    return (
      <>
        <BentFit data={HINGE} neuron={run.neuron} start={{ w: [1], b: knobs.start }} label="Les observations et la réponse du neurone avant et après l’apprentissage" />
        <p className="muted small-text">En trait plein, la réponse après {run.epochs} passages ; en pointillé, celle du départ.</p>
      </>
    );
  }
  return (
    <>
      <ClassPlane data={drawn(run.data)} sides={(p) => total(run.neuron, p)} lines={[{ line: run.neuron, colour: TEXT }]} ringed={run.wrong}
        label="Les observations et le partage du plan obtenu avec ces réglages" />
      <Shapes />
      <p className="muted small-text">Les observations mal classées sont cerclées. La droite est celle où la somme z vaut 0.</p>
    </>
  );
}

export default function Neuron(): JSX.Element {
  useDocumentTitle("Atlas — Un neurone seul");

  const [part, setPart] = useState<Part>("sum");
  const [g, setG] = useState<Activation>(OPENING.g);
  const [w, setW] = useState(OPENING.w);
  const [b, setB] = useState(OPENING.b);
  const [z, setZ] = useState(OPENING.z);
  const [pair, setPair] = useState<PairId>(OPENING.pair);
  const [rate, setRate] = useState(OPENING.rate);
  const [broken, setBroken] = useState(() => untouched(NEURON_CHALLENGES));
  // Step 1 is the start, before any pass.
  const player = useStepper(OPENING.epoch + 1, LEARN_EPOCHS + 1, 220);

  const epoch = player.step - 1;
  const here = computeRun(w, b, g);
  const slope = slopeRun(z, pair);
  // The third term of the formula, for the neuron of the first part and an answer of 1.
  const pull = chain(g === "sigmoid" ? "log" : "squared", g, here.z, TARGET).delta * PROBE;
  const learning = learnRun(rate);
  const state = learning.states[epoch];

  const result = () => {
    if (part === "sum") {
      return (
        <ResultCard wide headline={["Sortie pour x = 1", fixed(here.a, 3)]} reading={computeReading({ g, z: here.z, a: here.a })}
          figures={[["Somme z pour x = 1", fixed(here.z, 2)], ["z vaut 0 en x =", here.zero === null ? "nulle part" : fixed(here.zero, 2)]]} />
      );
    }
    if (part === "slope") {
      return (
        <ResultCard wide headline={["Pente de la perte le long de z", fixed(slope.delta, 4)]} reading={slopeReading({ delta: slope.delta, a: slope.a })}
          figures={[["Sortie a", fixed(slope.a, 4)], ["∂ℓ/∂a", fixed(slope.dLoss, 3)], ["g′(z)", fixed(slope.dAct, 4)]]} />
      );
    }
    const loss = learning.losses[epoch];
    return (
      <ResultCard wide headline={["Perte moyenne", fixed(loss, 3)]}
        reading={trainingReading({ epoch, loss, floor: learning.floor, rose: epoch > 0 && loss > learning.losses[epoch - 1] + 1e-12 })}
        figures={[["Erreurs", `${learning.errors[epoch]} sur ${learning.data.length}`], ["Minimum possible", fixed(learning.floor, 3)], ["Passage", String(epoch)]]} />
    );
  };

  const chart = () => {
    if (part === "sum") {
      return (
        <>
          <OutputCurve neuron={{ w: [w], b }} g={g} probe={PROBE} label="La sortie du neurone selon l’entrée x" />
          <p className="muted small-text">En vert, la sortie ; le point d’encre (la couleur du texte), celle pour x = 1 ; en ambre, l’entrée où la somme vaut 0.{g === "relu" && " En pointillé, la somme avant la ReLU."}</p>
        </>
      );
    }
    if (part === "slope") {
      const { g: shape, loss } = PAIRS[pair];
      return (
        <>
          <LossCurve loss={loss} g={shape} target={TARGET} z={z} delta={slope.delta} label="La perte selon la somme z, et sa tangente" />
          <p className="muted small-text">En bleu, la perte ; en ambre, sa tangente là où se trouve la somme. Plus la tangente est couchée, moins le neurone est corrigé.</p>
        </>
      );
    }
    return (
      <>
        <ClassPlane data={drawn(learning.data)} sides={(p) => total(state, p)} lines={[{ line: state, colour: TEXT }]}
          label="Les observations et la frontière du neurone à ce passage" />
        <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
          onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
          label={`Passage ${epoch} sur ${LEARN_EPOCHS}`} />
        <LossTrace losses={learning.losses} floor={learning.floor} at={epoch} label="Perte après chaque passage" />
        <Shapes />
      </>
    );
  };

  const controls = () => {
    if (part === "sum") {
      return (
        <>
          <Choice question={FUNCTION} value={g} options={FUNCTIONS} onChange={setG} />
          <Slider question={WEIGHT} value={w} output={fixed(w, 2)} min={-4} max={4} step={0.25} ends={["négatif", "positif"]} onChange={setW} />
          <Slider question={BIAS} value={b} output={fixed(b, 2)} min={-4} max={4} step={0.25} ends={["négatif", "positif"]} onChange={setB} />
        </>
      );
    }
    if (part === "slope") {
      return (
        <>
          <Slider question={WHERE} value={z} output={fixed(z, 1)} min={-8} max={8} step={0.5} ends={["très faux", "très juste"]} onChange={setZ} />
          <Choice question={PAIR} value={pair} options={PAIR_OPTIONS} onChange={setPair} />
        </>
      );
    }
    return (
      <Slider question={RATE} value={RATES.indexOf(rate)} output={short(rate)} min={0} max={RATES.length - 1} ends={["petit", "très grand"]} onChange={(i) => setRate(RATES[i])} />
    );
  };

  return (
    <ThreeMoments to="/neurone" title="Un neurone seul"
      lead="Une somme pondérée, un biais, une fonction : la brique dont les réseaux sont faits."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={NEURON_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("sure") && <Choice question={SURE} value={knobs.sure} options={SURE_OPTIONS} onChange={(sure) => set({ sure })} />}
              {challenge.offers.includes("start") && <Slider question={START} value={knobs.start} output={fixed(knobs.start, 2)} min={-2.5} max={1} step={0.05} ends={["très négatif", "positif"]} onChange={(start) => set({ start: Math.round(start * 100) / 100 })} />}
              {challenge.offers.includes("origin") && <Choice question={ORIGIN} value={knobs.origin} options={ORIGIN_OPTIONS} onChange={(origin) => set({ origin })} />}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "Un neurone calcule une somme pondérée plus un biais, z = b + w · x, puis lui applique une fonction g.",
            "Avec une sigmoïde et la log-loss, un neurone seul est une régression logistique.",
            "Il apprend en descendant la pente : chaque poids reçoit ℓ′(a) × g′(z) × son entrée.",
            "Là où g′(z) est presque nulle, il apprend très lentement, voire plus du tout.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 5, parties D (un neurone) et E (la règle de la chaîne). Les trois défis vont plus loin que les diapositives. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/regression-logistique">Voir aussi la régression logistique</Link> · <Link to="/perceptron">le perceptron</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Un juré qui pèse chaque indice, ajoute son penchant de départ, puis annonce sa réponse. Apprendre, c’est ajuster les poids et le penchant après avoir vu la bonne réponse.</p>
            <p>Un seul neurone ne sait tracer qu’une frontière droite ; en les empilant, on obtient <Link to="/reseau-de-neurones">le réseau de neurones</Link>.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>z = b + w · x</>} name="la somme pondérée" value={fixed(here.z, 2)} color={SKY} />
              <span>,</span>
              <Term expr={<>a = g(z)</>} name="la sortie" value={fixed(here.a, 3)} color={MINT} />
              <span>,</span>
              <Term expr={<>∂ℓ/∂w = ℓ′(a) · g′(z) · x</>} name="la pente, pour une bonne réponse de 1" value={fixed(pull, 4)} color={AMBER} />
            </div>
            <p>La sigmoïde vaut 1 / (1 + e<sup>−z</sup>) et la ReLU max(0,&nbsp;z). La perte est la log-loss derrière une sigmoïde, la perte au carré sinon. Pour le biais, l’entrée est remplacée par 1.</p>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Le premier neurone caché du calcul à la main de la séance 5, pour l’observation (1 ; 2), avec ici une sigmoïde, la log-loss, une bonne réponse de 1 et un pas de 1.</p>
            <div className="panel hand">
              <table className="fit" aria-label="Un pas à la main">
                <thead><tr><th scope="col">grandeur</th><th scope="col">avant</th><th scope="col">après un pas</th></tr></thead>
                <tbody>
                  {HAND_NAMES.map((name, i) => (
                    <tr key={name}><th scope="row">{name}</th><td className="whole">{HAND_BEFORE[i]}</td><td className="whole">{HAND_AFTER[i]}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>L’écart a − y vaut −0,62 : chaque poids le reçoit multiplié par son entrée, le biais tel quel. Avec la perte au carré, il serait encore multiplié par g′(z) = 0,235 : un pas environ quatre fois plus petit.</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>Sans biais, la frontière est forcée de passer par l’origine.</p>
            <p>Loin de 0, la sigmoïde est plate : avec la perte au carré, un neurone sûr de lui et dans l’erreur n’apprend presque plus. La log-loss compense exactement cette platitude.</p>
            <p>Une ReLU éteinte sur toutes les observations ne reçoit plus aucune correction.</p>
          </section>
        </CourseSheet>
      )} />
  );
}

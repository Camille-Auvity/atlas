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
import { fixed as exact } from "../lib/format";
import { LANG, tr } from "../lib/i18n";
import {
  computeRun, HINGE, learnRun, LEARN_EPOCHS, NEURON_CHALLENGES, OPENING, PAIRS, PROBE, RATES, slopeRun, TARGET, trialRun,
  type NeuronChallenge, type NeuronKnobs, type OriginFix, type PairId, type SureFix,
} from "../lib/challenges/neuron";
import { chain, output, total, type Activation, type Neuron as State, type Sample } from "../lib/demos/neuron";
import type { Labelled } from "../lib/demos/perceptron";
import { computeReading, slopeReading, trainingReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "sum", name: tr("Une somme, puis une fonction", "A sum, then a function") },
  { id: "slope", name: tr("La pente qui fait apprendre", "The slope that makes it learn") },
  { id: "learn", name: tr("Apprendre, pas à pas", "Learning, step by step") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  sum: tr("Un neurone multiplie son entrée par un poids, ajoute un biais, puis applique une fonction. Réglez-les et suivez la sortie.",
    "A neuron multiplies its input by a weight, adds a bias, then applies a function. Set them and follow the output."),
  slope: tr("Une seule observation, dont la bonne réponse est 1. La pente de la perte dit dans quel sens, et de combien, corriger la somme z.",
    "A single observation whose right answer is 1. The slope of the loss says which way, and by how much, to correct the sum z."),
  learn: tr("Soixante observations, deux classes qui se mêlent. À chaque passage, les poids et le biais descendent la pente de la perte.",
    "Sixty observations, two classes that overlap. At each epoch, the weights and the bias go down the slope of the loss."),
};
const FUNCTIONS: [Activation, string][] = [["identity", tr("Aucune", "None")], ["sigmoid", tr("Sigmoïde", "Sigmoid")], ["relu", "ReLU"]];
const PAIR_OPTIONS = (Object.keys(PAIRS) as PairId[]).map((id): [PairId, string] => [id, PAIRS[id].name]);
const SURE_OPTIONS: [SureFix, string][] = [["squared", tr("Perte au carré", "Squared loss")], ["longer", tr("Perte au carré, dix fois plus longtemps", "Squared loss, ten times longer")], ["log", tr("Log-loss", "Log loss")]];
const ORIGIN_OPTIONS: [OriginFix, string][] = [["none", tr("Rien", "Nothing")], ["longer", tr("Dix fois plus de passages", "Ten times more epochs")], ["stride", tr("Un pas dix fois plus grand", "A step ten times larger")], ["bias", tr("Un biais", "A bias")]];

const FUNCTION = tr("Quelle fonction appliquer ?", "Which function to apply?");
const WEIGHT = tr("Quel poids donner à l’entrée ?", "What weight to give the input?");
const BIAS = tr("Quel biais ajouter ?", "What bias to add?");
const WHERE = tr("Où en est la somme z ?", "Where is the sum z?");
const PAIR = tr("Quelle fonction et quelle perte ?", "Which function and which loss?");
const RATE = tr("Quelle taille de pas ?", "How big a step?");
const SURE = tr("Comment le faire apprendre ?", "How to make it learn?");
const START = tr("Quel biais au départ ?", "What bias to start with?");
const ORIGIN = tr("Que changer ?", "What to change?");

/** A number with a fixed count of decimals; what rounds to nothing has no sign. */
const fixed = (v: number, digits: number) => exact(Number(v.toFixed(digits)) === 0 ? 0 : v, digits);
/** At most two decimals, without trailing zeros. */
const short = (v: number) => { const text = String(Math.round(v * 100) / 100).replace("-", "−"); return LANG === "en" ? text : text.replace(".", ","); };

/** The first hidden neuron of the forward pass by hand of Session 5, given here a sigmoid and the answer 1. */
const BY_HAND: { start: State; x: number[] } = { start: { w: [0.5, -1], b: 1 }, x: [1, 2] };
const handStep = (): State => {
  const { delta } = chain("log", "sigmoid", total(BY_HAND.start, BY_HAND.x), 1);
  return { w: BY_HAND.start.w.map((v, i) => v - delta * BY_HAND.x[i]), b: BY_HAND.start.b - delta };
};
const handColumn = (n: State) => [n.w.map(short).join(tr(" ; ", "; ")), short(n.b), short(total(n, BY_HAND.x)), short(output(n, BY_HAND.x, "sigmoid"))];
const HAND_NAMES = [tr("poids w₁ ; w₂", "weights w₁; w₂"), tr("biais b", "bias b"), tr("somme z", "sum z"), tr("sortie a", "output a")];
const HAND_BEFORE = handColumn(BY_HAND.start);
const HAND_AFTER = handColumn(handStep());

/** Observations marked one and nothing, drawn as the two classes of the plane. */
const drawn = (data: Sample[]): Labelled => ({ points: data.map((d) => d.x), labels: data.map((d) => (d.y === 1 ? 1 : -1)) });

function Shapes(): JSX.Element {
  return <p className="muted small-text">{tr("Ronds bleus : classe 1. Carrés corail : classe 0.", "Blue circles: class 1. Coral squares: class 0.")}</p>;
}

/** The picture of a broken run. */
function Challenged({ challenge, knobs }: { challenge: NeuronChallenge; knobs: NeuronKnobs }): JSX.Element {
  const run = trialRun(challenge.id, knobs);
  if (challenge.id === "off") {
    return (
      <>
        <BentFit data={HINGE} neuron={run.neuron} start={{ w: [1], b: knobs.start }} label={tr("Les observations et la réponse du neurone avant et après l’apprentissage", "The observations and the neuron’s response before and after training")} />
        <p className="muted small-text">{tr(`En trait plein, la réponse après ${run.epochs} passages ; en pointillé, celle du départ.`, `The solid line is the response after ${run.epochs} epochs; the dashed line is the starting one.`)}</p>
      </>
    );
  }
  return (
    <>
      <ClassPlane data={drawn(run.data)} sides={(p) => total(run.neuron, p)} lines={[{ line: run.neuron, colour: TEXT }]} ringed={run.wrong}
        label={tr("Les observations et le partage du plan obtenu avec ces réglages", "The observations and the split of the plane obtained with these settings")} />
      <Shapes />
      <p className="muted small-text">{tr("Les observations mal classées sont cerclées. La droite est celle où la somme z vaut 0.", "Misclassified observations are circled. The line is where the sum z equals 0.")}</p>
    </>
  );
}

export default function Neuron(): JSX.Element {
  useDocumentTitle(tr("Atlas — Un neurone seul", "Atlas — A single neuron"));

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
        <ResultCard wide headline={[tr("Sortie pour x = 1", "Output for x = 1"), fixed(here.a, 3)]} reading={computeReading({ g, z: here.z, a: here.a })}
          figures={[[tr("Somme z pour x = 1", "Sum z for x = 1"), fixed(here.z, 2)], [tr("z vaut 0 en x =", "z is 0 at x ="), here.zero === null ? tr("nulle part", "nowhere") : fixed(here.zero, 2)]]} />
      );
    }
    if (part === "slope") {
      return (
        <ResultCard wide headline={[tr("Pente de la perte le long de z", "Slope of the loss along z"), fixed(slope.delta, 4)]} reading={slopeReading({ delta: slope.delta, a: slope.a })}
          figures={[[tr("Sortie a", "Output a"), fixed(slope.a, 4)], ["∂ℓ/∂a", fixed(slope.dLoss, 3)], ["g′(z)", fixed(slope.dAct, 4)]]} />
      );
    }
    const loss = learning.losses[epoch];
    return (
      <ResultCard wide headline={[tr("Perte moyenne", "Mean loss"), fixed(loss, 3)]}
        reading={trainingReading({ epoch, loss, floor: learning.floor, rose: epoch > 0 && loss > learning.losses[epoch - 1] + 1e-12 })}
        figures={[[tr("Erreurs", "Errors"), tr(`${learning.errors[epoch]} sur ${learning.data.length}`, `${learning.errors[epoch]} of ${learning.data.length}`)], [tr("Minimum possible", "Lowest possible"), fixed(learning.floor, 3)], [tr("Passage", "Epoch"), String(epoch)]]} />
    );
  };

  const chart = () => {
    if (part === "sum") {
      return (
        <>
          <OutputCurve neuron={{ w: [w], b }} g={g} probe={PROBE} label={tr("La sortie du neurone selon l’entrée x", "The neuron’s output by input x")} />
          <p className="muted small-text">{tr("En vert, la sortie ; le point d’encre (la couleur du texte), celle pour x = 1 ; en ambre, l’entrée où la somme vaut 0.", "The output is green; the ink-colored dot (the color of the text) is the one for x = 1; the input where the sum is 0 is amber.")}{g === "relu" && tr(" En pointillé, la somme avant la ReLU.", " The dashed line is the sum before the ReLU.")}</p>
        </>
      );
    }
    if (part === "slope") {
      const { g: shape, loss } = PAIRS[pair];
      return (
        <>
          <LossCurve loss={loss} g={shape} target={TARGET} z={z} delta={slope.delta} label={tr("La perte selon la somme z, et sa tangente", "The loss by sum z, and its tangent")} />
          <p className="muted small-text">{tr("En bleu, la perte ; en ambre, sa tangente là où se trouve la somme. Plus la tangente est couchée, moins le neurone est corrigé.", "The loss is blue; its tangent where the sum currently sits is amber. The flatter the tangent, the less the neuron is corrected.")}</p>
        </>
      );
    }
    return (
      <>
        <ClassPlane data={drawn(learning.data)} sides={(p) => total(state, p)} lines={[{ line: state, colour: TEXT }]}
          label={tr("Les observations et la frontière du neurone à ce passage", "The observations and the neuron’s boundary at this epoch")} />
        <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
          onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
          label={tr(`Passage ${epoch} sur ${LEARN_EPOCHS}`, `Epoch ${epoch} of ${LEARN_EPOCHS}`)} />
        <LossTrace losses={learning.losses} floor={learning.floor} at={epoch} label={tr("Perte après chaque passage", "Loss after each epoch")} />
        <Shapes />
      </>
    );
  };

  const controls = () => {
    if (part === "sum") {
      return (
        <>
          <Choice question={FUNCTION} value={g} options={FUNCTIONS} onChange={setG} />
          <Slider question={WEIGHT} value={w} output={fixed(w, 2)} min={-4} max={4} step={0.25} ends={[tr("négatif", "negative"), tr("positif", "positive")]} onChange={setW} />
          <Slider question={BIAS} value={b} output={fixed(b, 2)} min={-4} max={4} step={0.25} ends={[tr("négatif", "negative"), tr("positif", "positive")]} onChange={setB} />
        </>
      );
    }
    if (part === "slope") {
      return (
        <>
          <Slider question={WHERE} value={z} output={fixed(z, 1)} min={-8} max={8} step={0.5} ends={[tr("très faux", "very wrong"), tr("très juste", "very right")]} onChange={setZ} />
          <Choice question={PAIR} value={pair} options={PAIR_OPTIONS} onChange={setPair} />
        </>
      );
    }
    return (
      <Slider question={RATE} value={RATES.indexOf(rate)} output={short(rate)} min={0} max={RATES.length - 1} ends={[tr("petit", "small"), tr("très grand", "very large")]} onChange={(i) => setRate(RATES[i])} />
    );
  };

  return (
    <ThreeMoments to="/neurone" title={tr("Un neurone seul", "A single neuron")}
      lead={tr("Une somme pondérée, un biais, une fonction : la brique dont les réseaux sont faits.", "A weighted sum, a bias, a function: the building block networks are made of.")}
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
              {challenge.offers.includes("start") && <Slider question={START} value={knobs.start} output={fixed(knobs.start, 2)} min={-2.5} max={1} step={0.05} ends={[tr("très négatif", "very negative"), tr("positif", "positive")]} onChange={(start) => set({ start: Math.round(start * 100) / 100 })} />}
              {challenge.offers.includes("origin") && <Choice question={ORIGIN} value={knobs.origin} options={ORIGIN_OPTIONS} onChange={(origin) => set({ origin })} />}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            tr("Un neurone calcule une somme pondérée plus un biais, z = b + w · x, puis lui applique une fonction g.", "A neuron computes a weighted sum plus a bias, z = b + w · x, then applies a function g to it."),
            tr("Avec une sigmoïde et la log-loss, un neurone seul est une régression logistique.", "With a sigmoid and the log loss, a lone neuron is a logistic regression."),
            tr("Il apprend en descendant la pente : chaque poids reçoit ℓ′(a) × g′(z) × son entrée.", "It learns by going down the slope: each weight receives ℓ′(a) × g′(z) × its input."),
            tr("Là où g′(z) est presque nulle, il apprend très lentement, voire plus du tout.", "Where g′(z) is almost zero, it learns very slowly, or not at all."),
          ]}
          source={tr(<>Source : Introduction to Machine Learning, séance 5, parties D (un neurone) et E (la règle de la chaîne). Les trois défis vont plus loin que les diapositives. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/regression-logistique">Voir aussi la régression logistique</Link> · <Link to="/perceptron">le perceptron</Link></>,
            <>Source: Introduction to Machine Learning, session 5, parts D (a neuron) and E (the chain rule). The three challenges go further than the slides. Simulated data, computed in JavaScript in your browser.{" "}
            <Link to="/regression-logistique">See also logistic regression</Link> · <Link to="/perceptron">the perceptron</Link></>)}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Un juré qui pèse chaque indice, ajoute son penchant de départ, puis annonce sa réponse. Apprendre, c’est ajuster les poids et le penchant après avoir vu la bonne réponse.",
              "A juror who weighs each clue, adds a leaning of their own, then announces an answer. Learning means adjusting the weights and the leaning after seeing the right answer.")}</p>
            <p>{tr(<>Un seul neurone ne sait tracer qu’une frontière droite ; en les empilant, on obtient <Link to="/reseau-de-neurones">le réseau de neurones</Link>.</>,
              <>A single neuron can only draw a straight boundary; stack them and you get <Link to="/reseau-de-neurones">the neural network</Link>.</>)}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>z = b + w · x</>} name={tr("la somme pondérée", "the weighted sum")} value={fixed(here.z, 2)} color={SKY} />
              <span>,</span>
              <Term expr={<>a = g(z)</>} name={tr("la sortie", "the output")} value={fixed(here.a, 3)} color={MINT} />
              <span>,</span>
              <Term expr={<>∂ℓ/∂w = ℓ′(a) · g′(z) · x</>} name={tr("la pente, pour une bonne réponse de 1", "the slope, for a right answer of 1")} value={fixed(pull, 4)} color={AMBER} />
            </div>
            <p>{tr(<>La sigmoïde vaut 1 / (1 + e<sup>−z</sup>) et la ReLU max(0,&nbsp;z). La perte est la log-loss derrière une sigmoïde, la perte au carré sinon. Pour le biais, l’entrée est remplacée par 1.</>,
              <>The sigmoid is 1 / (1 + e<sup>−z</sup>) and the ReLU is max(0,&nbsp;z). The loss is the log loss behind a sigmoid, the squared loss otherwise. For the bias, the input is replaced by 1.</>)}</p>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
            <p>{tr("Le premier neurone caché du calcul à la main de la séance 5, pour l’observation (1 ; 2), avec ici une sigmoïde, la log-loss, une bonne réponse de 1 et un pas de 1.", "The first hidden neuron of the by-hand calculation of session 5, for the observation (1; 2), here with a sigmoid, the log loss, a right answer of 1 and a step of 1.")}</p>
            <div className="panel hand">
              <table className="fit" aria-label={tr("Un pas à la main", "One step by hand")}>
                <thead><tr><th scope="col">{tr("grandeur", "quantity")}</th><th scope="col">{tr("avant", "before")}</th><th scope="col">{tr("après un pas", "after one step")}</th></tr></thead>
                <tbody>
                  {HAND_NAMES.map((name, i) => (
                    <tr key={name}><th scope="row">{name}</th><td className="whole">{HAND_BEFORE[i]}</td><td className="whole">{HAND_AFTER[i]}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>{tr("L’écart a − y vaut −0,62 : chaque poids le reçoit multiplié par son entrée, le biais tel quel. Avec la perte au carré, il serait encore multiplié par g′(z) = 0,235 : un pas environ quatre fois plus petit.", "The gap a − y is −0.62: each weight receives it multiplied by its input, the bias as is. With the squared loss, it would be multiplied again by g′(z) = 0.235: a step about four times smaller.")}</p>
          </section>
          <section>
            <h2>{tr("Les pièges", "The pitfalls")}</h2>
            <p>{tr("Sans biais, la frontière est forcée de passer par l’origine.", "Without a bias, the boundary is forced through the origin.")}</p>
            <p>{tr("Loin de 0, la sigmoïde est plate : avec la perte au carré, un neurone sûr de lui et dans l’erreur n’apprend presque plus. La log-loss compense exactement cette platitude.", "Far from 0, the sigmoid is flat: with the squared loss, a neuron that is confident and wrong hardly learns anymore. The log loss exactly cancels out this flatness.")}</p>
            <p>{tr("Une ReLU éteinte sur toutes les observations ne reçoit plus aucune correction.", "A ReLU that is off on every observation receives no correction anymore.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}

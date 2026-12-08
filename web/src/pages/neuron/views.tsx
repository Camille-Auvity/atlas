import type { JSX } from "react";
import { Choice, Slider } from "../../components/lab/Controls";
import { BentFit, LossCurve, LossTrace, OutputCurve } from "../../components/lab/neuronCharts";
import { ClassPlane } from "../../components/lab/perceptronCharts";
import { TEXT } from "../../components/lab/view";
import { PAIRS, PROBE, RATES, TARGET, trialRun, HINGE, type LearnRun, type NeuronChallenge, type NeuronKnobs, type PairId } from "../../lib/challenges/neuron";
import { total, type Activation } from "../../lib/demos/neuron";
import { tr } from "../../lib/i18n";
import { BIAS, drawn, FUNCTION, FUNCTIONS, fixed, PAIR, PAIR_OPTIONS, RATE, short, WEIGHT, WHERE } from "./settings";

export function Shapes(): JSX.Element {
  return <p className="muted small-text">{tr("Ronds bleus : classe 1. Carrés corail : classe 0.", "Blue circles: class 1. Coral squares: class 0.")}</p>;
}

/** The picture of a broken run. */
export function Challenged({ challenge, knobs }: { challenge: NeuronChallenge; knobs: NeuronKnobs }): JSX.Element {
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

/** The output of the neuron of the first part, by input. */
export function Output({ w, b, g }: { w: number; b: number; g: Activation }): JSX.Element {
  return (
    <>
      <OutputCurve neuron={{ w: [w], b }} g={g} probe={PROBE} label={tr("La sortie du neurone selon l’entrée x", "The neuron’s output by input x")} />
      <p className="muted small-text">{tr("En vert, la sortie ; le point d’encre (la couleur du texte), celle pour x = 1 ; en ambre, l’entrée où la somme vaut 0.", "The output is green; the ink-colored dot (the color of the text) is the one for x = 1; the input where the sum is 0 is amber.")}{g === "relu" && tr(" En pointillé, la somme avant la ReLU.", " The dashed line is the sum before the ReLU.")}</p>
    </>
  );
}

/** The loss of the second part by sum z, and its tangent where the sum sits. */
export function Sloped({ z, pair, delta }: { z: number; pair: PairId; delta: number }): JSX.Element {
  const { g, loss } = PAIRS[pair];
  return (
    <>
      <LossCurve loss={loss} g={g} target={TARGET} z={z} delta={delta} label={tr("La perte selon la somme z, et sa tangente", "The loss by sum z, and its tangent")} />
      <p className="muted small-text">{tr("En bleu, la perte ; en ambre, sa tangente là où se trouve la somme. Plus la tangente est couchée, moins le neurone est corrigé.", "The loss is blue; its tangent where the sum currently sits is amber. The flatter the tangent, the less the neuron is corrected.")}</p>
    </>
  );
}

/** The sixty observations, the boundary at the epoch on show, and the loss epoch after epoch. */
export function Learned({ learning, epoch }: { learning: LearnRun; epoch: number }): JSX.Element {
  const state = learning.states[epoch];
  return (
    <>
      <ClassPlane data={drawn(learning.data)} sides={(p) => total(state, p)} lines={[{ line: state, colour: TEXT }]}
        label={tr("Les observations et la frontière du neurone à ce passage", "The observations and the neuron’s boundary at this epoch")} />
      <LossTrace losses={learning.losses} floor={learning.floor} at={epoch} label={tr("Perte après chaque passage", "Loss after each epoch")} />
      <Shapes />
    </>
  );
}

const ENDS = [tr("négatif", "negative"), tr("positif", "positive")] as [string, string];
export const Activate =({ g, onChange }: { g: Activation; onChange: (v: Activation) => void }): JSX.Element => (
  <Choice question={FUNCTION} value={g} options={FUNCTIONS} onChange={onChange} />
);
export const Weight = ({ w, onChange }: { w: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={WEIGHT} value={w} output={fixed(w, 2)} min={-4} max={4} step={0.25} ends={ENDS} onChange={onChange} />
);
export const Bias = ({ b, onChange }: { b: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={BIAS} value={b} output={fixed(b, 2)} min={-4} max={4} step={0.25} ends={ENDS} onChange={onChange} />
);
export const Where = ({ z, onChange }: { z: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={WHERE} value={z} output={fixed(z, 1)} min={-8} max={8} step={0.5} ends={[tr("très faux", "very wrong"), tr("très juste", "very right")]} onChange={onChange} />
);
export const Pair = ({ pair, onChange }: { pair: PairId; onChange: (v: PairId) => void }): JSX.Element => (
  <Choice question={PAIR} value={pair} options={PAIR_OPTIONS} onChange={onChange} />
);
export const Rate = ({ rate, onChange }: { rate: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={RATE} value={RATES.indexOf(rate)} output={short(rate)} min={0} max={RATES.length - 1} ends={[tr("petit", "small"), tr("très grand", "very large")]} onChange={(i) => onChange(RATES[i])} />
);

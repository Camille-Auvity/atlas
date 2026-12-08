import type { JSX } from "react";
import { Choice, Slider } from "../../components/lab/Controls";
import { HiddenPlane, NetDiagram, PiecesPlane, VeePlot } from "../../components/lab/forwardCharts";
import { ClassPlane } from "../../components/lab/perceptronCharts";
import { CORNERS, piecesRun, thresholdRun, trialRun, VEE, type ForwardChallenge, type ForwardKnobs } from "../../lib/challenges/forward";
import { courseSteps, hiddenOf } from "../../lib/demos/forward";
import { COURSE_NET, type Activation } from "../../lib/demos/net";
import { tr } from "../../lib/i18n";
import { CLASSES, CUT, drawn, FIRST, FUNCTIONS, LAYERS, RELU, SECOND, short, TWIN } from "./settings";

export function Shapes(): JSX.Element {
  return <p className="muted small-text">{tr("Ronds bleus : classe 1. Carrés corail : classe 0.", "Blue circles: class 1. Coral squares: class 0.")}</p>;
}

/** The picture of a broken pass. */
export function Challenged({ challenge, knobs }: { challenge: ForwardChallenge; knobs: ForwardKnobs }): JSX.Element {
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

/** The small network of the course and the values computed up to `step`. */
export function Pass({ x, step }: { x: [number, number]; step: number }): JSX.Element {
  const here = courseSteps(x);
  return (
    <>
      <NetDiagram x={x} hidden={here.hidden} output={here.output} step={step}
        weights={COURSE_NET.map((l) => l.w)} biases={COURSE_NET.map((l) => l.b)} label={tr("Le réseau et les valeurs calculées jusqu’ici", "The network and the values computed so far")} />
      <p className="muted small-text">{tr("Sur chaque lien, son poids. En pointillé, un neurone pas encore calculé ou éteint.", "On each link, its weight. Dashed, a neuron not yet computed or switched off.")}</p>
    </>
  );
}

/** The four corners as they arrive, and as the output sees them after the hidden layer. */
export function Hidden({ threshold }: { threshold: number }): JSX.Element {
  const cut = thresholdRun(threshold);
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

/** The answer of a random network over the plane, and the edges of its flat pieces. */
export function Pieces({ layers, activation }: { layers: number; activation: Activation }): JSX.Element {
  const pieces = piecesRun(layers, activation);
  return (
    <>
      <PiecesPlane value={pieces.value} piece={pieces.piece} label={tr("La réponse du réseau sur le plan et les bords de ses morceaux plats", "The network’s answer over the plane and the edges of its flat pieces")} />
      <p className="muted small-text">{tr("En bleu, plus la teinte est dense, plus la réponse est grande. En ambre, les bords entre deux morceaux, là où un neurone s’allume ou s’éteint.", "In blue, the denser the tint, the larger the answer. In amber, the edges between two pieces, where a neuron switches on or off.")}</p>
    </>
  );
}

const SIGNS: [string, string] = [tr("négative", "negative"), tr("positive", "positive")];
export const First = ({ x1, onChange }: { x1: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={FIRST} value={x1} output={short(x1)} min={-3} max={3} step={0.5} ends={SIGNS} onChange={onChange} />
);
export const Second = ({ x2, onChange }: { x2: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={SECOND} value={x2} output={short(x2)} min={-3} max={3} step={0.5} ends={SIGNS} onChange={onChange} />
);
export const Cut = ({ threshold, onChange }: { threshold: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={CUT} value={threshold} output={short(threshold)} min={0} max={1.6} step={0.05} ends={[tr("près de l’origine", "near the origin"), tr("loin", "far")]} onChange={(v) => onChange(Math.round(v * 100) / 100)} />
);
export const Layers = ({ layers, onChange }: { layers: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={LAYERS} value={layers} min={1} max={4} ends={[tr("une", "one"), tr("quatre", "four")]} onChange={onChange} />
);
export const Relu = ({ activation, onChange }: { activation: Activation; onChange: (v: Activation) => void }): JSX.Element => (
  <Choice question={RELU} value={activation} options={FUNCTIONS} onChange={onChange} />
);

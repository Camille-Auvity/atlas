import type { JSX } from "react";
import { Link } from "react-router-dom";
import { AlongWeight, BackDiagram } from "../../components/lab/backCharts";
import { Choice, Slider } from "../../components/lab/Controls";
import { LogLines } from "../../components/lab/descentCharts";
import { Legend } from "../../components/lab/lossCharts";
import { AMBER, CORAL, MINT } from "../../components/lab/view";
import { right, run, type BackChallenge, type BackKnobs } from "../../lib/challenges/backprop";
import type { Net } from "../../lib/demos/net";
import { BATCH, cost, EPOCHS, HIDDEN, POINTS, read, type Walk, type Weight } from "../../lib/demos/backprop";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { DEEP, DEPTHS, FIRST, INPUTS, LABELS, MOVE, OPTIONS, plain, rows, SECOND, STEP, STEPS, WANTED, WHICH, WIDE, WIDTHS } from "./settings";

/** The picture of a broken backward pass: its loss along the epochs, beside the right calculation. */
export function Challenged({ challenge, knobs }: { challenge: BackChallenge; knobs: BackKnobs }): JSX.Element {
  return (
    <>
      <LogLines xName={tr("époques", "epochs")} span={EPOCHS} label={tr("La perte au fil des époques, avec votre retour et avec le calcul juste", "The loss over the epochs, with your backward pass and with the correct calculation")}
        series={[
          { name: tr("vous", "you"), color: CORAL, values: run(challenge.id, knobs).losses },
          { name: tr("juste", "correct"), color: MINT, values: right(challenge.id, knobs.rate).losses, dashed: true },
        ]} />
      <Legend entries={[[CORAL, tr("votre retour", "your backward pass")], [MINT, tr("le calcul juste au même pas (tirets)", "the correct calculation at the same step (dashes)"), "dashed"]]} />
      <p className="muted small-text">
        {tr(
          <>{POINTS.length} points en forme de V, une entrée, {HIDDEN} neurones ReLU, {EPOCHS} époques par mini-lots de {BATCH}. La perte, ½ (ŷ − y)² en moyenne, est tracée en échelle logarithmique.
        La vérification compare, au deuxième mini-lot, les pentes utilisées avec celles mesurées en bougeant chaque nombre du réseau d’un millionième.</>,
          <>{POINTS.length} points in a V shape, one input, {HIDDEN} ReLU neurons, {EPOCHS} epochs in mini-batches of {BATCH}. The loss, ½ (ŷ − y)² on average, is drawn on a logarithmic scale.
        The check compares, on the second mini-batch, the slopes used with those measured by nudging each number of the network by a millionth.</>,
        )}
      </p>
    </>
  );
}

/** The course network with what the way back has reached, and the calculations of the step. */
export function Back({ x, y, here, step }: { x: number[]; y: number; here: Walk; step: number }): JSX.Element {
  return (
    <>
      <BackDiagram x={x} pass={here} step={step} label={tr("Le réseau du cours sur cette observation, avec ce que le retour a déjà atteint", "The course network on this observation, with what the way back has already reached")} />
      <Legend entries={[[MINT, tr("à l’aller : les valeurs", "on the way forward: the values")], [AMBER, tr("au retour : les erreurs et les pentes", "on the way back: the errors and the slopes")]]} />
      <ul className="calc" aria-label={tr("Le calcul de cette étape", "The calculation of this step")}>
        {rows(step, x, y, here).map(([what, how, found]) => <li key={what}><b>{what}</b> = <span>{how}</span> = <b>{num(found)}</b></li>)}
      </ul>
      <p className="muted small-text">{tr(<>L’aller refait la fiche voisine : <Link to="/propagation-avant">le passage avant en détail</Link>.</>, <>The way forward redoes the neighboring entry: <Link to="/propagation-avant">the forward pass in detail</Link>.</>)}</p>
    </>
  );
}

/** The loss along one weight, and the slope that backpropagation gives at the chosen spot. */
export function Along({ name, shift, x, y, slope }: { name: Weight; shift: number; x: number[]; y: number; slope: number }): JSX.Element {
  return (
    <>
      <AlongWeight name={name} shift={shift} x={x} y={y} slope={slope} label={tr("Sur le réseau du cours, la perte selon ce poids, et la pente à l’endroit choisi", "On the course network, the loss as a function of this weight, and the slope at the chosen spot")} />
      <Legend entries={[[MINT, tr("la perte", "the loss")], [AMBER, tr("la pente par rétropropagation (tirets)", "the slope by backpropagation (dashes)")]]} />
      <p className="muted small-text">
        {tr(
          <>L’observation est celle de la première partie : x₁ = {plain(x[0])}, x₂ = {plain(x[1])}, réponse attendue {plain(y)}. Dans le nom d’un poids caché, le premier chiffre est le neurone et le second l’entrée : w₂₁ va de x₁ au neurone 2. v₁ et v₂ vont des neurones à la sortie ; b₁, b₂ et c sont les biais.
        La mesure bouge le poids d’un millionième de chaque côté et divise l’écart des deux pertes par la distance.</>,
          <>The observation is the one from the first part: x₁ = {plain(x[0])}, x₂ = {plain(x[1])}, expected answer {plain(y)}. In the name of a hidden weight, the first digit is the neuron and the second the input: w₂₁ goes from x₁ to neuron 2. v₁ and v₂ go from the neurons to the output; b₁, b₂ and c are the biases.
        The measurement moves the weight by a millionth on each side and divides the gap between the two losses by the distance.</>,
        )}
      </p>
    </>
  );
}

/** The multiplications by network width, for the two ways of getting every slope. */
export function Costs({ width, depth }: { width: number; depth: number }): JSX.Element {
  const counts = WIDTHS.map((w) => cost(INPUTS, w, depth));
  return (
    <>
      <LogLines xName={tr("neurones par couche", "neurons per layer")} span={WIDTHS.length - 1} floor={10} ceiling={1e15} count={WIDTHS.indexOf(width)}
        ticks={WIDTHS.map((w, i) => [i, String(w)])} label={tr("Les multiplications selon la largeur du réseau, pour les deux façons d’obtenir toutes les pentes", "The multiplications by network width, for the two ways of getting all the slopes")}
        series={[
          { name: tr("un par un", "one by one"), color: CORAL, values: counts.map((c) => c.oneByOne) },
          { name: tr("retour", "backward"), color: MINT, values: counts.map((c) => c.forward + c.backward) },
        ]} />
      <Legend entries={[[CORAL, tr("un poids à la fois", "one weight at a time")], [MINT, tr("rétropropagation : un aller et un retour", "backpropagation: one forward and one backward pass"), "dashed"]]} />
      <p className="muted small-text">
        {tr(
          <>Réseau de {INPUTS} entrées et une sortie, pour une observation ; seules les multiplications sont comptées. Un passage avant en fait une par poids.
        Un poids à la fois : un passage avant pour partir, puis un de plus par nombre bougé d’un seul côté ; le bouger des deux côtés coûterait le double.</>,
          <>A network of {INPUTS} inputs and one output, for one observation; only the multiplications are counted. A forward pass makes one per weight.
        One weight at a time: one forward pass to start, then one more per number nudged on one side only; nudging it on both sides would cost double.</>,
        )}
      </p>
    </>
  );
}

export const Observation = ({ x1, x2, y, onX1, onX2, onY }: { x1: number; x2: number; y: number; onX1: (v: number) => void; onX2: (v: number) => void; onY: (v: number) => void }): JSX.Element => (
  <>
    <Slider question={FIRST} value={x1} output={plain(x1)} min={-2} max={2} step={0.5} ends={["−2", "2"]} onChange={onX1} />
    <Slider question={SECOND} value={x2} output={plain(x2)} min={-2} max={2} step={0.5} ends={["−2", "2"]} onChange={onX2} />
    <Slider question={WANTED} value={y} output={plain(y)} min={-2} max={4} step={0.5} ends={["−2", "4"]} onChange={onY} />
  </>
);
export const Stage = ({ step, onChange }: { step: number; onChange: (v: number) => void }): JSX.Element => (
  <>
    <Slider question={STEP} value={step} output={tr(`${step + 1} sur ${STEPS}`, `${step + 1} of ${STEPS}`)} min={0} max={STEPS - 1} ends={[tr("l’aller", "forward pass"), tr("fin du retour", "end of the way back")]} onChange={onChange} />
    <button type="button" className="btn small" disabled={step === STEPS - 1} onClick={() => onChange(step + 1)}>{tr("Étape suivante", "Next step")}</button>
  </>
);
export const Which = ({ name, shift, net, onName, onShift }: { name: Weight; shift: number; net: Net; onName: (v: Weight) => void; onShift: (v: number) => void }): JSX.Element => (
  <>
    <Choice question={WHICH} value={name} options={OPTIONS} onChange={(next) => { onName(next); onShift(0); }} />
    <Slider question={MOVE} value={shift} output={`${LABELS[name]} = ${plain(read(net, name))}`} min={-3} max={3} step={0.1} ends={[tr("plus bas", "lower"), tr("plus haut", "higher")]} onChange={onShift} />
    <button type="button" className="btn small" onClick={() => onShift(0)}>{tr("Revenir à la valeur du cours", "Back to the course value")}</button>
  </>
);
export const Size = ({ width, depth, onWidth, onDepth }: { width: number; depth: number; onWidth: (v: number) => void; onDepth: (v: number) => void }): JSX.Element => (
  <>
    <Slider question={WIDE} value={WIDTHS.indexOf(width)} output={String(width)} min={0} max={WIDTHS.length - 1} ends={["2", "512"]} onChange={(i) => onWidth(WIDTHS[i])} />
    <Slider question={DEEP} value={DEPTHS.indexOf(depth)} output={String(depth)} min={0} max={DEPTHS.length - 1} ends={["1", "8"]} onChange={(i) => onDepth(DEPTHS[i])} />
  </>
);

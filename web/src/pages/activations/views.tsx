import type { JSX } from "react";
import { LossRuns, ShapePlot } from "../../components/lab/actCharts";
import { Choice, Slider } from "../../components/lab/Controls";
import { LogLines } from "../../components/lab/descentCharts";
import { Legend } from "../../components/lab/lossCharts";
import { legendKeys, type PatternName } from "../../components/lab/patterns";
import { AMBER, CORAL, MINT, MUTED } from "../../components/lab/view";
import { BROKEN, run, SCALES, RATES, type ActChallenge, type ActKnobs } from "../../lib/challenges/activations";
import { BATCH, constantLoss, DATA, EPOCHS, FNS, GOAL, LATE, SMOOTH, USUAL, WIDTH, type Fn } from "../../lib/demos/activations";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { COLORS, DEEP, FN, LAYERS, NAME_OF, OPTIONS, PACES, plain, SCALE, SIZE, SUM } from "./settings";

/** The picture of a broken network: its loss as set now, beside the way it started. */
export function Challenged({ challenge, knobs }: { challenge: ActChallenge; knobs: ActKnobs }): JSX.Element {
  return (
    <>
      <LossRuns constant={constantLoss(DATA)} label={tr("La perte au fil des époques, avec vos réglages et au départ du défi", "The loss over the epochs, with your settings and at the start of the challenge")}
        runs={[
          { name: tr("départ", "start"), color: MUTED, losses: run(challenge.id, BROKEN[challenge.id]).losses },
          { name: tr("vous", "you"), color: CORAL, losses: run(challenge.id, knobs).losses, dashed: true },
        ]} />
      <Legend entries={[[CORAL, tr("vos réglages (tirets)", "your settings (dashed)"), "dashed"], [MUTED, tr("au départ du défi", "at the start of the challenge")]]} />
      <p className="muted small-text">{tr(`Chaque point des courbes est la perte moyenne sur les ${SMOOTH} dernières époques.`, `Each point of the curves is the mean loss over the last ${SMOOTH} epochs.`)}</p>
    </>
  );
}

/** A function along the sum z, and its slope. */
export function Shape({ fn, z, onPick }: { fn: Fn; z: number; onPick: (v: number) => void }): JSX.Element {
  return (
    <>
      <ShapePlot fn={fn} z={z} onPick={onPick} label={tr("Le long de la somme z, la fonction et sa pente", "Along the sum z, the function and its slope")} />
      <Legend entries={[[MINT, tr("la fonction g", "the function g")], [AMBER, tr("sa pente g′ (tirets)", "its slope g′ (dashed)"), "dashed"]]} />
    </>
  );
}

/** The slope each layer receives before any learning, for the four functions. */
export function Layered({ layers, fn, depth }: { layers: Record<Fn, number[]>; fn: Fn; depth: number }): JSX.Element {
  // The chosen function is the solid line; each of the three others is drawn in a pattern of its own.
  const drawn = [...FNS.filter((k) => k !== fn), fn];
  const keys = legendKeys(drawn.map((kind) => ({ dashed: kind !== fn })));
  return (
    <>
      <LogLines xName={tr("couche", "layer")} span={depth} floor={1e-14} label={tr("La pente de la perte, couche par couche, pour les quatre fonctions", "The slope of the loss, layer by layer, for the four functions")}
        ticks={Array.from({ length: depth + 1 }, (_, i) => [i, i === depth ? tr("sortie", "output") : String(i + 1)])}
        series={drawn.map((kind) => ({ name: kind, color: COLORS[kind], values: layers[kind], dashed: kind !== fn }))} />
      <Legend entries={FNS.map((kind): [string, string, PatternName | undefined] => [COLORS[kind], kind === fn ? tr(`${NAME_OF[kind]} (trait plein)`, `${NAME_OF[kind]} (solid line)`) : NAME_OF[kind], keys[drawn.indexOf(kind)]])} />
    </>
  );
}

/** The loss of the four functions, trained on the same points. */
export function Trained({ runs }: { runs: { kind: Fn; losses: number[] }[] }): JSX.Element {
  const keys = legendKeys(runs.map((r) => ({ dashed: r.kind === "leaky" })));
  return (
    <>
      <LossRuns constant={constantLoss(DATA)} label={tr("La perte au fil des époques, pour les quatre fonctions", "The loss over the epochs, for the four functions")}
        runs={runs.map((r) => ({ name: r.kind, color: COLORS[r.kind], losses: r.losses, dashed: r.kind === "leaky" }))} />
      <Legend entries={FNS.map((kind): [string, string, PatternName | undefined] => [COLORS[kind], kind === "leaky" ? tr(`${NAME_OF[kind]} (tirets)`, `${NAME_OF[kind]} (dashed)`) : NAME_OF[kind], keys[runs.findIndex((r) => r.kind === kind)]])} />
    </>
  );
}

/** What the caption of the layered picture says, and what the caption of the trained one says. */
export const LayeredNote = ({ n }: { n: number }): JSX.Element => (
  <p className="muted small-text">
    {tr(`Au départ, avant tout apprentissage : ${WIDTH} neurones par couche, des poids tirés autour de 0 avec un écart-type de c / √(nombre d’entrées), des biais nuls.
    Chaque point est la taille typique de la pente de la perte sur les poids d’une couche, calculée sur les ${n} points. Un seul tirage des poids. Les courbes de la ReLU et de la ReLU à fuite se superposent presque.`,
      `At the start, before any learning: ${WIDTH} neurons per layer, weights drawn around 0 with a standard deviation of c / √(number of inputs), zero biases.
    Each point is the typical size of the slope of the loss on the weights of one layer, computed over the ${n} points. A single draw of the weights. The curves of ReLU and leaky ReLU almost overlap.`)}
  </p>
);
export const TrainedNote = (): JSX.Element => (
  <p className="muted small-text">
    {tr(`${WIDTH} neurones par couche, ${EPOCHS} époques par mini-lots de ${BATCH}. Chaque fonction part de ses poids habituels : c = ${plain(USUAL.sigmoid)} pour la sigmoïde et la tanh,
    c = ${plain(USUAL.relu)} pour les deux ReLU. Un seul tirage des poids : un autre peut changer le sort d’un réseau, le défi « La couche qui meurt » le montre.
    Apprendre, c’est bien classer au moins ${Math.round(100 * GOAL)} % de ces points, en moyenne sur les ${LATE} dernières époques.
    À petit pas, la sigmoïde reste sous le seuil même avec une seule couche : elle est alors simplement trop lente. Pour qu’on puisse la lire, la perte tracée est sa moyenne sur les ${SMOOTH} dernières époques : une époque seule saute beaucoup. Au-delà de ${num(0.8, 1)}, une courbe sort du cadre.`,
      `${WIDTH} neurons per layer, ${EPOCHS} epochs in mini-batches of ${BATCH}. Each function starts from its usual weights: c = ${plain(USUAL.sigmoid)} for the sigmoid and tanh,
    c = ${plain(USUAL.relu)} for the two ReLUs. A single draw of the weights: another can change a network’s fate, as the challenge “The layer that dies” shows.
    Learning means classifying at least ${Math.round(100 * GOAL)}% of these points correctly, on average over the last ${LATE} epochs.
    At a small step, the sigmoid stays under the bar even with a single layer: it is then simply too slow. To make it readable, the loss plotted is its mean over the last ${SMOOTH} epochs: a single epoch jumps a lot. Above ${num(0.8, 1)}, a curve leaves the frame.`)}
  </p>
);

export const Which = ({ fn, onChange }: { fn: Fn; onChange: (v: Fn) => void }): JSX.Element => <Choice question={FN} value={fn} options={OPTIONS} onChange={onChange} />;
export const Sum = ({ z, onChange }: { z: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={SUM} value={z} output={`z = ${num(z, 1)}`} min={-6} max={6} step={0.1} ends={[tr("très négative", "very negative"), tr("très positive", "very positive")]} onChange={onChange} />
);
export const Depth = ({ depth, onChange }: { depth: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={LAYERS} value={depth} min={2} max={8} ends={["2", "8"]} onChange={onChange} />
);
export const Scale = ({ scale, onChange }: { scale: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={SCALE} value={SCALES.indexOf(scale)} output={`c = ${plain(scale)}`} min={0} max={SCALES.length - 1} ends={[tr("minuscules", "tiny"), tr("très grands", "very large")]} onChange={(i) => onChange(SCALES[i])} />
);
export const DeepDepth = ({ deep, onChange }: { deep: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={LAYERS} value={DEEP.indexOf(deep)} output={String(deep)} min={0} max={DEEP.length - 1} ends={["1", "8"]} onChange={(i) => onChange(DEEP[i])} />
);
export const Pace = ({ pace, onChange }: { pace: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={SIZE} value={PACES.indexOf(pace)} output={`η = ${plain(pace)}`} min={0} max={PACES.length - 1} ends={[tr("petit", "small"), tr("grand", "large")]} onChange={(i) => onChange(PACES[i])} />
);
/** The step of the challenges, which has four values and not the five of the free part. */
export const Rate = ({ rate, onChange }: { rate: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={SIZE} value={RATES.indexOf(rate)} output={`η = ${plain(rate)}`} min={0} max={RATES.length - 1} ends={[tr("petit", "small"), tr("grand", "large")]} onChange={(i) => onChange(RATES[i])} />
);

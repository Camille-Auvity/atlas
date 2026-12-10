import type { JSX } from "react";
import { Choice, Slider } from "../../components/lab/Controls";
import { BowlPlot, LogLines, type Trail } from "../../components/lab/descentCharts";
import { Legend } from "../../components/lab/lossCharts";
import { AMBER, CORAL, MUTED, SKY, TEXT } from "../../components/lab/view";
import { noiseRun, OPTIM_CHALLENGES, QUIET_GAP, slowRun, valleyRun, type OptimChallenge, type OptimKnobs } from "../../lib/challenges/optimizers";
import { eigen, type Beta } from "../../lib/demos/descent";
import { away, courseStep, EPOCHS, HORIZON, NEAR, valley, walk, type Optimizer, type Surface } from "../../lib/demos/optimizers";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { BATCH, COLORS, DECAY, KEEP, KINDS, LEGEND, plain, RATIO, RATIOS, RHOS, SIZE, VALLEY } from "./settings";

const bowl = (rho: number, trails: Trail[]) => {
  const surface = valley(rho);
  // The first steps of the momentum climb above the frame of the descent fiche.
  return <BowlPlot design={surface} axes={eigen(surface.A)} trails={trails} top={3.2} />;
};

/** The valley of the course with the walk of the plain descent, and the walk with momentum when some speed is kept. */
export function Valley({ rho, mu, note = false }: { rho: number; mu: number; note?: boolean }): JSX.Element {
  const surface = valley(rho);
  const eta = courseStep(rho);
  const without = walk(surface, "momentum", eta, 0);
  const trails: Trail[] = [{ name: "sans momentum", points: without, color: SKY, width: 2, dashed: true }];
  if (mu > 0) trails.push({ name: "avec", points: walk(surface, "momentum", eta, mu), color: CORAL });
  return (
    <>
      {bowl(rho, trails)}
      <Legend entries={[...(mu > 0 ? [[CORAL, tr("avec momentum", "with momentum")] as [string, string]] : []), [SKY, tr("sans momentum", "without momentum"), "dashed"], [TEXT, tr("départ, et solution à l’étoile", "start, and solution at the star")]]} />
      {note && <p className="muted small-text">{tr(<>Les deux marches partent du même point avec le même pas η, 85 % du plus grand pas stable de la descente sans momentum. Arriver, c’est avoir les deux coefficients à moins de {plain(NEAR)} de la solution, et y rester.</>,
        <>Both walks start from the same point with the same step η, 85% of the largest stable step of the descent without momentum. Getting there means having both coefficients within {plain(NEAR)} of the solution, and staying there.</>)}</p>}
    </>
  );
}

/** The distance to the solution of the three optimisers over the steps, each at its best step. */
export function Unevenness({ surface, paths }: { surface: Surface; paths: Record<Optimizer, Beta[]> }): JSX.Element {
  return (
    <>
      <LogLines xName={tr("pas", "step")} span={HORIZON} goal={NEAR} label={tr("Pour chaque optimiseur, la distance à la solution au fil des pas", "For each optimizer, the distance to the solution over the steps")}
        series={KINDS.map((kind) => ({ name: kind, color: COLORS[kind], values: away(surface, paths[kind]) }))} />
      <Legend entries={LEGEND} />
    </>
  );
}

/** The gap to the minimum over the epochs of the three optimisers, in the noise of mini-batches. */
export function Noise({ gaps }: { gaps: Record<Optimizer, number[]> }): JSX.Element {
  return (
    <>
      <LogLines xName={tr("époque", "epoch")} span={EPOCHS} label={tr("L’écart au minimum après chaque époque, pour les trois optimiseurs", "The gap to the minimum after each epoch, for the three optimizers")}
        series={KINDS.map((kind) => ({ name: kind, color: COLORS[kind], values: gaps[kind] }))} />
      <Legend entries={LEGEND} />
    </>
  );
}

export const Rho = ({ rho, onChange }: { rho: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={VALLEY} value={RHOS.indexOf(rho)} output={`ρ = ${plain(rho)}`} min={0} max={RHOS.length - 1} ends={[tr("pas du tout", "not at all"), tr("presque identiques", "almost identical")]} onChange={(i) => onChange(RHOS[i])} />
);
export const Share = ({ mu, onChange }: { mu: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={KEEP} value={mu} output={`μ = ${num(mu, 2)}`} min={0} max={0.99} step={0.01} ends={[tr("aucune", "none"), tr("presque toute", "almost all")]} onChange={onChange} />
);
export const Gap = ({ ratio, onChange }: { ratio: number; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={RATIO} value={RATIOS.indexOf(ratio)} output={tr(`${ratio} fois`, `${ratio} times`)} min={0} max={RATIOS.length - 1} ends={[tr("pentes égales", "equal slopes"), tr("1000 fois", "1000 times")]} onChange={(i) => onChange(RATIOS[i])} />
);
export const Batches = ({ batch, decay, onBatch, onDecay }: { batch: number; decay: boolean; onBatch: (v: number) => void; onDecay: (v: boolean) => void }): JSX.Element => (
  <>
    <Choice question={BATCH} value={batch} options={[[1, "1"], [8, "8"], [32, "32"]]} onChange={onBatch} />
    <Choice question={DECAY} value={decay} options={[[false, tr("Non", "No")], [true, tr("Oui", "Yes")]]} onChange={onDecay} />
  </>
);
export const Size = ({ eta, sizes, onChange }: { eta: number; sizes: number[]; onChange: (v: number) => void }): JSX.Element => (
  <Slider question={SIZE} value={sizes.indexOf(eta)} output={`η = ${plain(eta)}`} min={0} max={sizes.length - 1} ends={[tr("petit", "small"), tr("grand", "large")]} onChange={(i) => onChange(sizes[i])} />
);

/** The picture of a broken optimiser. */
export function Challenged({ challenge, knobs }: { challenge: OptimChallenge; knobs: OptimKnobs }): JSX.Element {
  if (challenge.id === "much") {
    return (
      <>
        {bowl(0.9, [{ name: "sans momentum", points: valleyRun({ ...knobs, mu: 0 }).path, color: MUTED, width: 2 }, { name: "avec", points: valleyRun(knobs).path, color: CORAL }])}
        <Legend entries={[[CORAL, tr("avec momentum", "with momentum")], [MUTED, tr("sans momentum", "without momentum")], [TEXT, tr("départ, et solution à l’étoile", "start, and solution at the star")]]} />
      </>
    );
  }
  if (challenge.id === "slow") {
    return (
      <>
        {bowl(0.5, [{ name: "Adam", points: slowRun(knobs.eta).path, color: AMBER, dots: false }])}
        <Legend entries={[[AMBER, tr(`les ${HORIZON} pas d’Adam`, `Adam’s ${HORIZON} steps`)], [TEXT, tr("départ, et solution à l’étoile", "start, and solution at the star")]]} />
      </>
    );
  }
  const broken = OPTIM_CHALLENGES.find((c) => c.id === "noise")!.broken;
  return (
    <>
      <LogLines xName={tr("époque", "epoch")} span={EPOCHS} goal={QUIET_GAP} label={tr("L’écart au minimum après chaque époque", "The gap to the minimum after each epoch")}
        series={[{ name: "sans", color: SKY, values: noiseRun({ ...broken, mu: 0 }), dashed: true }, { name: "choisi", color: CORAL, values: noiseRun(knobs) }]} />
      <Legend entries={[[CORAL, tr("vos réglages", "your settings")], [SKY, tr("sans momentum, au pas de départ", "without momentum, at the starting step"), "dashed"]]} />
    </>
  );
}

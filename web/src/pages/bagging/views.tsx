import type { JSX } from "react";
import { DrawnClients, Estimates, Fits, Months, SampleCurves } from "../../components/lab/bagCharts";
import { Slider } from "../../components/lab/Controls";
import { Legend } from "../../components/lab/lossCharts";
import { AMBER, CORAL, MINT, MUTED, SKY, TEXT } from "../../components/lab/view";
import { MODELS, type BagChallenge, type BagKnobs } from "../../lib/challenges/bagging";
import {
  bagged, type Base, blockDraw, distinct, fit, FULL, GRID, MONTHS, PHI, type Resampling, series, SETS, SHOWN, SIZE, spread, TRAIN,
} from "../../lib/demos/bagging";
import { tr } from "../../lib/i18n";
import { COUNT_Q, COUNTS, EACH } from "./settings";

export function CountSlider({ value, onChange }: { value: number; onChange: (count: number) => void }): JSX.Element {
  return <Slider question={COUNT_Q} value={COUNTS.indexOf(value)} output={String(value)} min={0} max={COUNTS.length - 1} ends={["1", "200"]} onChange={(i) => onChange(COUNTS[i])} />;
}

/** The clients of one draw: how many times each enters it. */
export function Draw({ sample, times, size, looked }: { sample: number[]; times: number[]; size: number; looked: number }): JSX.Element {
  return (
    <>
      <p className="hint">{tr(`Le tirage n° ${looked} : `, `Draw #${looked}: `)}{size > 40
        ? tr(`combien de fois y entrent les 40 premiers clients, sur ${size}.`, `how many times each of the first 40 clients, out of ${size}, enters it.`)
        : tr("combien de fois chaque client y entre.", "how many times each client enters it.")}</p>
      <DrawnClients sample={sample} times={times} />
      <Legend entries={[[AMBER, tr("bord épais ambre : un défaut", "thick amber edge: a default")], [MUTED, tr("pâle : jamais tiré", "pale: never drawn")]]} />
    </>
  );
}

/** The share of defaults of every draw, against the sample's. */
export function Bootstrap({ found, draws }: { found: Resampling; draws: number }): JSX.Element {
  return (
    <>
      <Estimates found={found} label={tr("La part de défauts de chaque tirage, comptée par tranches", "The share of defaults in each draw, counted in bins")} />
      <Legend entries={[
        [SKY, tr(`les ${draws} tirages`, `the ${draws} draws`)], [TEXT, tr("l’échantillon", "the sample")],
        [CORAL, tr("± l’écart-type des tirages (barre)", "± the standard deviation of the draws (bar)")], [AMBER, tr("± l’écart-type par la formule (tirets)", "± the standard deviation by the formula (dashes)")],
      ]} />
    </>
  );
}

/** The average of `count` models, each trained on its own draw, over the points. */
export function Averaged({ count, base }: { count: number; base: Base }): JSX.Element {
  const bag = bagged(base, count);
  return (
    <>
      <Fits models={bag.models} label={tr(`Sur ${SIZE} points : les points, la vraie courbe et la moyenne des modèles`, `On ${SIZE} points: the points, the true curve and the average of the models`)} />
      <Legend entries={[
        [CORAL, tr(`la moyenne de ${count} modèle${count > 1 ? "s" : ""}`, `the average of ${count} model${count > 1 ? "s" : ""}`)],
        [MUTED, count > 5 ? tr("les 5 premiers modèles", "the first 5 models") : tr("chaque modèle", "each model")],
        [MINT, tr("la vraie courbe (tirets)", "the true curve (dashes)")],
      ]} />
      <p className="muted small-text">{tr(
        `${SIZE} points simulés autour d’une courbe, avec du bruit. L’erreur est le carré moyen de l’écart, mesuré sur 1 000 points jamais vus.`,
        `${SIZE} points simulated around a curve, with noise. The error is the mean squared gap, measured on 1,000 points never seen.`,
      )}</p>
    </>
  );
}

/** Over many samples: the curves of one recipe, one for each. */
export function Samples({ base, count, title }: { base: Base; count: number; title: string }): JSX.Element {
  const found = spread(base, count);
  return (
    <figure className="plain">
      <figcaption>{title}</figcaption>
      <SampleCurves curves={found.curves} centre={found.centre} grid={GRID}
        label={tr(`Sur ${SETS} échantillons, ${count === 1 ? "un modèle appris sur chacun" : `la moyenne de ${count} modèles sur chacun`}`,
          `Over ${SETS} samples, ${count === 1 ? "one model trained on each" : `the average of ${count} models on each`}`)} />
    </figure>
  );
}

export function SamplesLegend(): JSX.Element {
  return (
    <>
      <Legend entries={[
        [SKY, tr(`${SHOWN} des ${SETS} courbes, une par échantillon`, `${SHOWN} of the ${SETS} curves, one per sample`)],
        [CORAL, tr(`la moyenne des ${SETS}`, `the average of all ${SETS}`)],
        [MINT, tr("la vraie courbe (tirets)", "the true curve (dashes)")],
      ]} />
      <p className="muted small-text">{tr(
        "La variance mesure l’écart des courbes à leur moyenne ; le biais², l’écart de cette moyenne à la vraie courbe, une fois retirée la part de hasard qui lui reste. Les deux sont moyennés le long de x.",
        "Variance measures how far the curves stray from their average; squared bias, how far that average is from the true curve, once the share of chance left in it is removed. Both are averaged along x.",
      )}</p>
    </>
  );
}

/** One model per sample, then the average of fifty, for the same recipe. */
export function Variation({ base }: { base: Base }): JSX.Element {
  return (
    <>
      <Samples base={base} count={1} title={tr("Un modèle par échantillon", "One model per sample")} />
      <Samples base={base} count={EACH} title={tr(`Une moyenne de ${EACH} modèles par échantillon`, `An average of ${EACH} models per sample`)} />
      <SamplesLegend />
    </>
  );
}

/** The simulated months, and one draw of them month by month or in blocks. */
export function MonthsView({ block }: { block: number }): JSX.Element {
  const months = series();
  return (
    <>
      <figure className="plain">
        <figcaption>{tr("La série", "The series")}</figcaption>
        <Months values={months} colour={MINT} label={tr("La série mensuelle simulée", "The simulated monthly series")} />
      </figure>
      <figure className="plain">
        <figcaption>{block === 1 ? tr("Un tirage mois par mois", "A draw month by month") : tr(`Un tirage par blocs de ${block} mois`, `A draw in blocks of ${block} months`)}</figcaption>
        <Months values={blockDraw(block, 0).map((i) => months[i])} colour={CORAL} every={block}
          label={block === 1 ? tr("La même série après un tirage mois par mois", "The same series after a draw month by month") : tr("La même série après un tirage par blocs", "The same series after a draw in blocks")} />
      </figure>
      <p className="muted small-text">{tr(
        <>{MONTHS} mois simulés ; chaque mois reporte {Math.round(PHI * 100)} % du précédent, le reste est du hasard. Les blocs peuvent commencer à n’importe quel mois et se recouvrir. Les chiffres sont ceux de cette série : sur une autre, les mêmes blocs s’approchent plus ou moins du vrai.</>,
        <>{MONTHS} simulated months; each month carries over {Math.round(PHI * 100)}% of the previous one, the rest is chance. Blocks can start at any month and overlap. The figures are those of this series: on another, the same blocks come more or less close to the truth.</>,
      )}</p>
    </>
  );
}

/** The picture of a broken average. */
export function Challenged({ challenge, knobs }: { challenge: BagChallenge; knobs: BagKnobs }): JSX.Element {
  if (challenge.id === "memory") return <MonthsView block={knobs.block} />;
  if (challenge.id === "bias") {
    return (
      <>
        <Samples base={MODELS[knobs.base]} count={knobs.trees} title={knobs.trees === 1 ? tr("Un modèle par échantillon", "One model per sample") : tr(`Une moyenne de ${knobs.trees} modèles par échantillon`, `An average of ${knobs.trees} models per sample`)} />
        <SamplesLegend />
      </>
    );
  }
  const { models } = bagged(FULL, knobs.trees, { replace: knobs.replace, share: knobs.share });
  const mean: [string, string] = [CORAL, tr(`la moyenne de ${knobs.trees} arbres`, `the average of ${knobs.trees} trees`)];
  return (
    <>
      <Fits models={models} single={fit(TRAIN, FULL)} label={tr("Les points, la vraie courbe, l’arbre appris une fois et la moyenne", "The points, the true curve, the tree trained once and the average")} />
      <Legend entries={distinct(models) === 1
        ? [[CORAL, tr(`la moyenne : les ${knobs.trees} arbres et l’arbre appris une fois se confondent avec elle`, `the average: the ${knobs.trees} trees and the tree trained once all coincide with it`)], [MINT, tr("la vraie courbe (tirets)", "the true curve (dashes)")]]
        : [mean, [AMBER, tr("l’arbre appris une fois sur tout", "the tree trained once on everything")], [MUTED, tr("quelques-uns des arbres", "a few of the trees")], [MINT, tr("la vraie courbe (tirets)", "the true curve (dashes)")]]} />
    </>
  );
}

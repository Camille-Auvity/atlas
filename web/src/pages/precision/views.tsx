import type { JSX } from "react";
import { ScoreChart } from "../../components/lab/prCharts";
import { CORAL, SKY, TEXT } from "../../components/lab/view";
import { precisionRun, type PrecisionChallenge, type PrecisionKnobs } from "../../lib/challenges/precision";
import { countsAt, type Cells } from "../../lib/demos/roc";
import { tr } from "../../lib/i18n";
import { count, PALE } from "./settings";

/** The legend of the score chart, which also counts the four cells of the confusion matrix. */
export const ScoreLegend = ({ cells }: { cells: Cells }): JSX.Element => (
  <div className="legend" role="group" aria-label={tr("Les quatre cases au seuil choisi", "The four cells at the chosen threshold")}>
    {([
      [CORAL, 1, tr(`${count(cells.tp)} défauts détectés (vrais positifs)`, `${count(cells.tp)} defaults detected (true positives)`)],
      [CORAL, PALE, tr(`${count(cells.fn)} défauts manqués (faux négatifs)`, `${count(cells.fn)} defaults missed (false negatives)`)],
      [SKY, 1, tr(`${count(cells.fp)} bons clients refusés à tort (faux positifs)`, `${count(cells.fp)} good clients wrongly refused (false positives)`)],
      [SKY, PALE, tr(`${count(cells.tn)} bons clients acceptés (vrais négatifs)`, `${count(cells.tn)} good clients accepted (true negatives)`)],
    ] as const).map(([color, opacity, label]) => <span key={color + opacity}><i style={{ background: color, opacity }} /><b>{label}</b></span>)}
    <span><i style={{ background: TEXT }} /><b>{tr("le seuil : à droite, le client est refusé", "the threshold: to the right, the client is refused")}</b></span>
  </div>
);

/** The chart of a challenge: its test set and the threshold applied to it. */
export function Challenged({ challenge, knobs }: { challenge: PrecisionChallenge; knobs: PrecisionKnobs }): JSX.Element {
  const run = precisionRun(challenge.id, knobs);
  return (
    <>
      <ScoreChart sample={run.sample} threshold={run.threshold} />
      <ScoreLegend cells={countsAt(run.sample, run.threshold)} />
    </>
  );
}

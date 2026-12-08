import type { JSX } from "react";
import { RocChart } from "../../components/lab/rocCharts";
import { AMBER, CORAL, MUTED, TEXT } from "../../components/lab/view";
import { rocRun, type RocChallenge, type RocKnobs } from "../../lib/challenges/roc";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";

/** The legend of the ROC chart: the curve, chance, and when asked the other samples and the chosen threshold. */
export const RocLegend = ({ others = false, dot = true }: { others?: boolean; dot?: boolean }): JSX.Element => (
  <div className="legend">
    <span><i style={{ background: CORAL }} /><b>{tr("courbe ROC : l’aire sous la courbe est l’AUC", "ROC curve: the area under the curve is the AUC")}</b></span>
    <span><i style={{ background: MUTED }} /><b>{tr(`au hasard (pointillés), AUC ${num(0.5, 1)}`, `random guessing (dashed), AUC ${num(0.5, 1)}`)}</b></span>
    {others && <span><i style={{ background: AMBER }} /><b>{tr("la même courbe sur d’autres échantillons de test", "the same curve on other test samples")}</b></span>}
    {dot && <span><i style={{ background: TEXT }} /><b>{tr("le seuil choisi", "the chosen threshold")}</b></span>}
  </div>
);

/** The chart of a challenge: the curve it judges, and the dot or the other samples that it adds. */
export function Challenged({ challenge, knobs }: { challenge: RocChallenge; knobs: RocKnobs }): JSX.Element {
  const run = rocRun(challenge.id, knobs);
  return (
    <>
      <RocChart main={run.main} others={run.others} dot={run.dot} />
      <RocLegend others={run.others.length > 0} dot={run.dot !== null} />
    </>
  );
}

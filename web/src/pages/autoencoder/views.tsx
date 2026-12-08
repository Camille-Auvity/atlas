import type { JSX } from "react";
import { RatePlot, RebuildPlot } from "../../components/lab/autoCharts";
import { AMBER, CORAL, MINT, SKY, TEXT } from "../../components/lab/view";
import { ALARM, ANOMALIES, autoRun, miss, type AutoChallenge, type AutoKnobs } from "../../lib/challenges/autoencoder";
import { manifold, RATES, rebuildOne } from "../../lib/demos/autoencoder";
import { tr } from "../../lib/i18n";
import { firstComponent } from "./settings";

export function PlaneLegend({ path = true, line = true, odd = false }: { path?: boolean; line?: boolean; odd?: boolean }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: SKY }} /><b>{tr("les points", "the points")}</b></span>
      <span><i style={{ background: CORAL }} /><b>{path ? tr("tout ce que le réseau sait reconstruire", "everything the network can rebuild") : tr("les points reconstruits", "the rebuilt points")}</b></span>
      {line && <span><i style={{ background: MINT }} /><b>{tr("PCA à une composante (pointillés)", "one-component PCA (dashed)")}</b></span>}
      {odd && <span><i style={{ background: AMBER }} /><b>{tr("points anormaux ; un cercle : alerte", "abnormal points; a circle: alarm")}</b></span>}
      <span><i style={{ background: TEXT }} /><b>{tr("un trait relie un point à sa reconstruction", "a line ties a point to its reconstruction")}</b></span>
    </div>
  );
}

/** The chart of a challenge: its training points, or new ones, and what its network makes of them. */
export function Challenged({ challenge, knobs }: { challenge: AutoChallenge; knobs: AutoKnobs }): JSX.Element {
  const run = autoRun(challenge.id, knobs);
  const narrow = challenge.id !== "wide" || knobs.code === 1;
  const odd = challenge.id === "wide" ? ANOMALIES.map((point) => ({ point, rebuilt: rebuildOne(run.net, point), alarm: miss(run.net, point) > ALARM })) : [];
  // With too few points, the failure shows on new ones.
  const shown = challenge.id === "memorize" ? run.test.slice(0, 80) : run.train;
  return (
    <>
      <RebuildPlot points={shown} rebuilt={shown.map((p) => rebuildOne(run.net, p))} odd={odd}
        path={narrow ? manifold(run.net, run.train, 120) : null} line={challenge.id === "straight" ? firstComponent(run.train) : null} />
      <PlaneLegend path={narrow} line={challenge.id === "straight"} odd={challenge.id === "wide"} />
      {challenge.id === "memorize" && (
        <p className="muted small-text">{tr(`Les points affichés sont nouveaux : le réseau ne s’est entraîné que sur ${knobs.points} autres.`, `The points shown are new: the network trained on only ${knobs.points} others.`)}</p>
      )}
    </>
  );
}

/** One simulated month of the yield curve, with its two rebuilt versions. */
export function RatesChart({ shown }: { shown: { real: number[]; pca: number[]; autoencoder: number[] } }): JSX.Element {
  // Each month gets its own scale, in round steps: on the scale of the wildest month, most would look flat.
  const reach = Math.max(1, Math.ceil(Math.max(...Object.values(shown).flat().map(Math.abs)) / 10)) * 10;
  return (
    <>
      <RatePlot real={shown.real} pca={shown.pca} autoencoder={shown.autoencoder} reach={reach} />
      <div className="legend">
        <span><i style={{ background: SKY }} /><b>{tr("le mois observé", "the observed month")}</b></span>
        <span><i style={{ background: CORAL }} /><b>{tr(`reconstruit par un autoencodeur (${RATES.code} nombres)`, `rebuilt by an autoencoder (${RATES.code} numbers)`)}</b></span>
        <span><i style={{ background: MINT }} /><b>{tr(`reconstruit par la PCA (${RATES.code} composantes)`, `rebuilt by PCA (${RATES.code} components)`)}</b></span>
      </div>
    </>
  );
}

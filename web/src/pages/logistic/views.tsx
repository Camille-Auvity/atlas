import type { JSX } from "react";
import { LogitChart } from "../../components/lab/logitCharts";
import type { SvgHandlers } from "../../components/lab/Plot";
import { AMBER, CORAL, MINT, SKY, TEXT } from "../../components/lab/view";
import { logitRun, type LogitChallenge, type LogitKnobs } from "../../lib/challenges/logistic";
import { COURSE, type Logit, type Obs } from "../../lib/demos/logit";
import { tr } from "../../lib/i18n";

/** The S-shaped chart with its legend. */
export function Curve({ obs, model, threshold, truth, straight, handlers }: {
  obs: Obs[]; model: Logit; threshold: number; truth: boolean; straight: { a: number; b: number } | null; handlers: SvgHandlers;
}): JSX.Element {
  return (
    <>
      <LogitChart obs={obs} model={model} threshold={threshold} truth={truth ? COURSE : null} straight={straight} handlers={handlers} />
      <div className="legend">
        <span><i style={{ background: CORAL }} /><b>{tr("probabilité estimée", "estimated probability")}</b></span>
        {truth && <span><i style={{ background: MINT }} /><b>{tr("modèle du cours, qui a généré les données", "course model, which generated the data")}</b></span>}
        {straight && <span><i style={{ background: SKY }} /><b>{tr("droite des moindres carrés", "least-squares line")}</b></span>}
        <span><i style={{ background: AMBER }} /><b>{tr("récession (losanges)", "recession (diamonds)")}</b></span>
        <span><i style={{ background: SKY }} /><b>{tr("pas de récession (ronds)", "no recession (circles)")}</b></span>
        <span><i style={{ background: TEXT }} /><b>{tr("cerclé d’encre : mal classé", "ringed in ink: misclassified")}</b></span>
      </div>
    </>
  );
}

/** The chart of a challenge: its months, the curve the search reaches, and the line on trial. */
export function Challenged({ challenge, knobs }: { challenge: LogitChallenge; knobs: LogitKnobs }): JSX.Element {
  const run = logitRun(challenge.id, knobs);
  return <Curve obs={run.obs} model={run.model} threshold={knobs.threshold} truth={run.truth} straight={run.straight} handlers={{}} />;
}

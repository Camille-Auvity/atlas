import type { JSX } from "react";
import { BoundaryPlot, Legend, LinesPlot, StepsTrace } from "../../components/lab/lossCharts";
import { LINE_COLORS, PROBABILITY_COLORS } from "../../components/lab/lossColors";
import { AMBER, CORAL, MUTED, SKY, TEXT } from "../../components/lab/view";
import { boundaryRun, LONE, lineRun, stepsRun, type LossChallenge, type LossKnobs } from "../../lib/challenges/losses";
import { tr } from "../../lib/i18n";

/** The picture of a broken loss. */
export function Challenged({ challenge, knobs }: { challenge: LossChallenge; knobs: LossKnobs }): JSX.Element {
  if (challenge.id === "lone") {
    const run = lineRun(LONE, knobs.delta);
    return (
      <>
        <LinesPlot points={run.points} label={tr("Les observations, la droite choisie et celle des autres points", "The observations, the chosen line and the line of the other points")}
          lines={[{ line: run.others, colour: MUTED, dashed: true, thin: true }, { line: run.lines[knobs.line], colour: LINE_COLORS[knobs.line] }]} />
        <Legend entries={[[LINE_COLORS[knobs.line], tr("droite choisie", "chosen line")], [MUTED, tr("droite des autres points", "line of the other points"), "dashed"]]} />
      </>
    );
  }
  if (challenge.id === "far") {
    return (
      <>
        <BoundaryPlot run={boundaryRun(knobs.boundary, true)} before={boundaryRun("squared", false).threshold}
          label={tr("Les deux classes, le score ajusté et la frontière", "The two classes, the fitted score and the boundary")} />
        <Legend entries={[[SKY, tr("classe +1", "class +1")], [CORAL, tr("classe −1", "class −1")], [TEXT, tr("score ajusté", "fitted score")], [AMBER, tr("frontière", "boundary")], [MUTED, tr("frontière au carré sans le groupe", "squared boundary without the group")]]} />
        <p className="muted small-text">{tr("Chaque point est à la hauteur de sa réponse, +1 ou −1. La classe prédite change là où le score vaut 0 ; les points mal classés ont un contour marqué.", "Each point sits at the height of its answer, +1 or −1. The predicted class changes where the score is 0; misclassified points have a bold outline.")}</p>
      </>
    );
  }
  return <StepsTrace probabilities={stepsRun(knobs.learn, knobs.rate).probabilities} colour={PROBABILITY_COLORS[knobs.learn]} label={tr("La probabilité après chaque pas de descente", "The probability after each descent step")} />;
}

import { useMemo, useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { PrChart, ScoreChart } from "../components/lab/prCharts";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { CORAL, MINT, MUTED, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { PORTFOLIO, PRECISION_CHALLENGES } from "../lib/challenges/precision";
import { bestF1, evaluation, f1, prCurve } from "../lib/demos/precision";
import { countsAt, POPULATION } from "../lib/demos/roc";
import { num, percentOf } from "../lib/format";
import { tr } from "../lib/i18n";
import { f1Reading, flaggedReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { PrecisionLesson } from "./precision/Lesson";
import { PrecisionMemo } from "./precision/Memo";
import { ASK, PARTS, percent, SHARE_ENDS, SHARE_Q, TEST_Q, THRESHOLD_ENDS, THRESHOLD_Q, UNDEFINED, type Part } from "./precision/settings";
import { Challenged, ScoreLegend } from "./precision/views";

export default function PrecisionRecall(): JSX.Element {
  useDocumentTitle(tr("Atlas — Précision, rappel et F1", "Atlas — Precision, recall and F1"));

  const [part, setPart] = useState<Part>("cells");
  const [threshold, setThreshold] = useState(0.5);
  const [share, setShare] = useState(POPULATION.rate);
  const [broken, setBroken] = useState(() => untouched(PRECISION_CHALLENGES));

  const sample = useMemo(() => evaluation(share), [share]);
  const curve = useMemo(() => prCurve(sample), [sample]);
  const best = useMemo(() => bestF1(sample), [sample]);
  const at = countsAt(sample, threshold);
  const flagged = at.tp + at.fp;
  const score = f1(at.precision, at.recall);
  const mean = (at.precision + at.recall) / 2;
  const defaults = (at.tp + at.fn) / sample.length;
  const precision = flagged ? percent(at.precision) : UNDEFINED;

  const reset = () => {
    setThreshold(0.5);
    setShare(POPULATION.rate);
  };

  const thresholdSlider = <Slider question={THRESHOLD_Q} value={threshold} output={num(threshold, 2)} min={0.02} max={0.98} step={0.01} ends={THRESHOLD_ENDS} onChange={setThreshold} />;

  return (
    <FicheLayers to="/precision-rappel" title={tr("Précision, rappel et F1", "Precision, recall and F1")} minutes={14}
      lead={tr("Un modèle de crédit refuse des clients. Combien de ces refus sont justifiés, combien de défauts passent, et comment résumer les deux en un seul chiffre ?", "A credit model refuses clients. How many of those refusals are justified, how many defaults slip through, and how do you sum up both in a single figure?")}
      goals={[
        tr("distinguer la précision du rappel et dire ce que baisser le seuil change ;", "tell precision from recall and say what lowering the threshold changes;"),
        tr("lire le F1 comme une moyenne harmonique, et savoir ce qu’il ignore ;", "read the F1 as a harmonic mean, and know what it ignores;"),
        tr("mesurer une précision sur un test à la proportion réelle de défauts.", "measure a precision on a test with the real share of defaults."),
      ]}
      needs={[{ to: "/matrice-de-confusion", name: tr("Matrice de confusion", "Confusion matrix") }]}
      lesson={(go) => <PrecisionLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
          result={part === "cells" ? (
            <ResultCard headline={["F1", num(score, 3)]} reading={f1Reading({ precision: at.precision, recall: at.recall, flagged })}
              figures={[
                [tr("Précision", "Precision"), precision],
                [tr("Rappel", "Recall"), percent(at.recall)],
                [tr("Moyenne simple des deux", "Simple mean of the two"), flagged ? percent(mean) : UNDEFINED],
                [tr("Exactitude", "Accuracy"), percent(at.accuracy)],
                [tr("Sans jamais refuser", "Never refusing anyone"), percent(at.baseline)],
              ]} />
          ) : (
            <ResultCard headline={[tr("Précision", "Precision"), precision]} reading={flaggedReading(at.precision, flagged)}
              figures={[
                [tr("Rappel", "Recall"), percent(at.recall)],
                [tr("Faux positifs", "False positives"), percent(at.falsePositiveRate)],
                [tr("Défauts dans ce test", "Defaults in this test"), percent(defaults)],
                ["F1", num(score, 3)],
                [tr("Meilleur F1 possible", "Best possible F1"), num(best.f1, 3)],
              ]} />
          )}
          controls={part === "cells" ? (
            <>
              {thresholdSlider}
              <div className="control-block row">
                <button type="button" className="btn small" onClick={() => setThreshold(Math.floor(best.threshold * 100) / 100)}>{tr("Aller au meilleur F1", "Go to the best F1")}</button>
                <button type="button" className="btn small" onClick={reset}>{tr("Remettre les réglages", "Reset the settings")}</button>
              </div>
            </>
          ) : (
            <>
              <Slider question={SHARE_Q} value={share} output={percent(share)} min={0.01} max={0.5} step={0.01} ends={SHARE_ENDS} onChange={setShare} />
              {thresholdSlider}
            </>
          )}>
          {part === "cells" ? (
            <>
              <p className="hint">{tr("Cliquez pour choisir le seuil.", "Click to choose the threshold.")}</p>
              <ScoreChart sample={sample} threshold={threshold} onSelect={setThreshold} />
              <ScoreLegend cells={at} />
            </>
          ) : (
            <>
              <PrChart curve={curve} share={defaults} dot={flagged ? at : null} best={best} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>{tr("précision et rappel à chaque seuil", "precision and recall at each threshold")}</b></span>
                <span><i style={{ background: TEXT }} /><b>{tr("le seuil choisi", "the chosen threshold")}</b></span>
                <span><i style={{ background: MINT }} /><b>{tr("le meilleur F1", "the best F1")}</b></span>
                <span><i style={{ background: MUTED }} /><b>{tr("refuser au hasard (pointillés) et courbes de F1 égal", "refusing at random (dashed) and curves of equal F1")}</b></span>
              </div>
              <p className="muted small-text">{tr("Le modèle ne change pas : seule la part des défauts dans le test change.", "The model does not change: only the share of defaults in the test does.")}</p>
            </>
          )}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={PRECISION_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("threshold") && (
                <Slider question={THRESHOLD_Q} value={knobs.threshold} output={num(knobs.threshold, 2)} min={0.02} max={0.98} step={0.01} ends={THRESHOLD_ENDS} onChange={(next) => set({ threshold: next })} />
              )}
              {challenge.offers.includes("balanced") && (
                <Choice question={TEST_Q} value={knobs.balanced}
                  options={[[true, tr("rééquilibré : un défaut sur deux", "rebalanced: one default in two")], [false, tr(`comme le portefeuille : ${percentOf(PORTFOLIO, 0)} de défauts`, `like the portfolio: ${percentOf(PORTFOLIO, 0)} defaults`)]]} onChange={(balanced) => set({ balanced })} />
              )}
            </>
          )} />
      )}
      memo={() => <PrecisionMemo />} />
  );
}

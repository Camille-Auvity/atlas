import { useMemo, useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { CostChart, RocChart } from "../components/lab/rocCharts";
import { Workbench } from "../components/lab/Workbench";
import { CORAL, MINT, MUTED, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { COSTS, ROC_CHALLENGES, TEST_SIZES } from "../lib/challenges/roc";
import { auc, cheapest, clients, costThreshold, countsAt, POPULATION, rocCurve, scored, SEPARATION, totalCost } from "../lib/demos/roc";
import { num } from "../lib/format";
import { LOCALE, tr } from "../lib/i18n";
import { rankingReading, thresholdCostReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { RocLesson } from "./roc/Lesson";
import { RocMemo } from "./roc/Memo";
import { ASK, grouped, LEAK_Q, PARTS, percent, RATIO_ENDS, RATIO_Q, ratioOutput, SEPARATION_ENDS, SEPARATION_Q, TEST_SIZE_ENDS, TEST_SIZE_Q, THRESHOLD_ENDS, THRESHOLD_Q, type Part } from "./roc/settings";
import { Challenged, RocLegend } from "./roc/views";

export default function RocCurve(): JSX.Element {
  useDocumentTitle(tr("Atlas — Courbe ROC et AUC", "Atlas — ROC curve and AUC"));

  const [part, setPart] = useState<Part>("roc");
  const [separation, setSeparation] = useState(SEPARATION.start);
  const [threshold, setThreshold] = useState(0.5);
  const [ratio, setRatio] = useState(COSTS.missed);
  const [broken, setBroken] = useState(() => untouched(ROC_CHALLENGES));

  const sample = useMemo(() => scored(clients(POPULATION.seed, POPULATION.n, separation, POPULATION.rate)), [separation]);
  const curve = useMemo(() => rocCurve(sample), [sample]);
  const area = useMemo(() => auc(curve), [curve]);
  const cheap = useMemo(() => cheapest(sample, ratio, COSTS.refused), [sample, ratio]);
  const at = countsAt(sample, threshold);
  const rule = costThreshold(ratio, COSTS.refused);
  const cost = totalCost(at, ratio, COSTS.refused);
  const defaults = at.tp + at.fn;

  const reset = () => {
    setSeparation(SEPARATION.start);
    setThreshold(0.5);
    setRatio(COSTS.missed);
  };

  const thresholdSlider = <Slider question={THRESHOLD_Q} value={threshold} output={num(threshold, 2)} min={0.02} max={0.98} step={0.01} ends={THRESHOLD_ENDS} onChange={setThreshold} />;

  return (
    <FicheLayers to="/courbe-roc" title={tr("Courbe ROC et AUC", "ROC curve and AUC")} minutes={14}
      lead={tr("Un modèle de crédit classe des clients du plus risqué au moins risqué. Tracez la courbe ROC, lisez l’AUC, puis choisissez le seuil d’après ce que coûte chaque erreur.",
        "A credit model ranks clients from the riskiest to the least risky. Draw the ROC curve, read the AUC, then choose the threshold from what each error costs.")}
      goals={[
        tr("lire la courbe ROC comme un point par seuil, et l’AUC comme une probabilité de bon classement ;", "read the ROC curve as one point per threshold, and the AUC as a probability of ranking well;"),
        tr("choisir le seuil d’après les coûts, pas d’après l’AUC ;", "choose the threshold from the costs, not from the AUC;"),
        tr("se méfier d’un AUC trop beau ou mesuré sur un petit test.", "distrust an AUC that is too good or measured on a small test."),
      ]}
      needs={[{ to: "/matrice-de-confusion", name: tr("Matrice de confusion", "Confusion matrix") }, { to: "/precision-rappel", name: tr("Précision, rappel et F1", "Precision, recall and F1") }]}
      lesson={(go) => <RocLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
          result={part === "roc" ? (
            <ResultCard headline={["AUC", num(area, 3)]} reading={rankingReading(area)}
              figures={[
                [tr("Défauts détectés (rappel)", "Defaults caught (recall)"), percent(at.recall)],
                [tr("Bons clients refusés", "Good clients turned away"), percent(at.falsePositiveRate)],
                [tr("Exactitude", "Accuracy"), percent(at.accuracy)],
                [tr("Sans jamais refuser", "Never turning anyone away"), percent(at.baseline)],
              ]} />
          ) : (
            <ResultCard headline={[tr("Coût total", "Total cost"), grouped(cost)]} reading={thresholdCostReading({ threshold, rule, cost, cheapest: cheap.cost })}
              figures={[
                [tr("Seuil selon les coûts", "Threshold from the costs"), num(rule, 2)],
                [tr("Coût minimal sur ces clients", "Minimum cost on these clients"), grouped(cheap.cost)],
                [tr("Coût sans jamais refuser", "Cost of never turning anyone away"), grouped(ratio * defaults)],
                [tr("Défauts détectés (rappel)", "Defaults caught (recall)"), percent(at.recall)],
                [tr("Bons clients refusés", "Good clients turned away"), percent(at.falsePositiveRate)],
              ]} />
          )}
          controls={part === "roc" ? (
            <>
              <Slider question={SEPARATION_Q} value={separation} output={num(separation, 2)} min={SEPARATION.min} max={SEPARATION.max} step={0.05} ends={SEPARATION_ENDS} onChange={setSeparation} />
              {thresholdSlider}
              <div className="control-block row">
                <button type="button" className="btn small" onClick={reset}>{tr("Remettre les réglages", "Reset the settings")}</button>
              </div>
            </>
          ) : (
            <>
              <Slider question={RATIO_Q} value={ratio} output={ratioOutput(ratio)} min={1} max={10} step={0.5} ends={RATIO_ENDS} onChange={setRatio} />
              {thresholdSlider}
            </>
          )}>
          {part === "roc" ? (
            <>
              <RocChart main={curve} dot={{ fpr: at.falsePositiveRate, tpr: at.recall }} />
              <RocLegend />
              <p className="muted small-text">{tr(`${POPULATION.n.toLocaleString(LOCALE)} clients simulés, dont ${percent(POPULATION.rate, 0)} font défaut. Chaque point de la courbe est un seuil.`,
                `${POPULATION.n.toLocaleString(LOCALE)} simulated clients, of whom ${percent(POPULATION.rate, 0)} default. Each point on the curve is a threshold.`)}</p>
            </>
          ) : (
            <>
              <p className="hint">{tr("Cliquez pour choisir le seuil.", "Click to choose the threshold.")}</p>
              <CostChart clients={sample} missed={ratio} refused={COSTS.refused} threshold={threshold} rule={rule} onSelect={setThreshold} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>{tr("coût total à chaque seuil", "total cost at each threshold")}</b></span>
                <span><i style={{ background: MINT }} /><b>{tr("seuil des coûts, cFP / (cFP + cFN)", "cost threshold, cFP / (cFP + cFN)")}</b></span>
                <span><i style={{ background: TEXT }} /><b>{tr("votre seuil", "your threshold")}</b></span>
                <span><i style={{ background: MUTED }} /><b>{tr("ne jamais refuser : tous les défauts sont manqués", "never turn anyone away: every default is missed")}</b></span>
              </div>
              <h3>{tr(`Les décisions au seuil ${num(threshold, 2)}`, `Decisions at threshold ${num(threshold, 2)}`)}</h3>
              <div className="panel hand">
                <table aria-label={tr("Matrice de confusion", "Confusion matrix")}>
                  <thead><tr><td /><th scope="col">{tr("client refusé", "client turned away")}</th><th scope="col">{tr("client accepté", "client accepted")}</th></tr></thead>
                  <tbody>
                    <tr><th scope="row">{tr("défaut", "default")}</th><td>{grouped(at.tp)} {tr("détectés", "caught")}</td><td>{grouped(at.fn)} {tr("manqués", "missed")}</td></tr>
                    <tr><th scope="row">{tr("pas de défaut", "no default")}</th><td>{grouped(at.fp)} {tr("refusés à tort", "wrongly turned away")}</td><td>{grouped(at.tn)} {tr("acceptés à raison", "rightly accepted")}</td></tr>
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={ROC_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("threshold") && (
                <Slider question={THRESHOLD_Q} value={knobs.threshold} output={num(knobs.threshold, 2)} min={0.02} max={0.98} step={0.01} ends={THRESHOLD_ENDS} onChange={(next) => set({ threshold: next })} />
              )}
              {challenge.offers.includes("leak") && (
                <Choice question={LEAK_Q} value={knobs.leak}
                  options={[[true, tr("avec le retard de paiement observé après coup", "with the payment delay observed afterwards")], [false, tr("seulement ce qui est connu à l’octroi", "only what is known at approval")]]} onChange={(leak) => set({ leak })} />
              )}
              {challenge.offers.includes("testSize") && (
                <Slider question={TEST_SIZE_Q} value={knobs.testSize} output={String(knobs.testSize)} min={TEST_SIZES.min} max={TEST_SIZES.max} step={TEST_SIZES.step} ends={TEST_SIZE_ENDS} onChange={(testSize) => set({ testSize })} />
              )}
            </>
          )} />
      )}
      memo={() => <RocMemo />} />
  );
}

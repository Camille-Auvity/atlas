import { useMemo, useRef, useState, type JSX, type MouseEvent, type PointerEvent } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { RatesChart } from "../components/lab/logitCharts";
import { nearestObs } from "../components/lab/logitView";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, MINT, MUTED, SKY } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { LOGIT_CHALLENGES, MAX_STEPS, SAMPLE } from "../lib/challenges/logistic";
import { confusion, linearProbability, logLikelihood, newtonPath, recessionSample, type Logit } from "../lib/demos/logit";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { alertReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { LogisticLesson } from "./logistic/Lesson";
import { LogisticMemo } from "./logistic/Memo";
import { ASK, clamp, CURVE_OPTIONS, CURVE_Q, END, FLAT, LAMBDA_Q, likelihood, observation, PARTS, percent, THRESHOLD_Q, type Part } from "./logistic/settings";
import { Challenged, Curve } from "./logistic/views";

export default function LogisticRegression(): JSX.Element {
  useDocumentTitle(tr("Atlas — Régression logistique", "Atlas — Logistic regression"));

  const [data, setData] = useState(() => ({ seed: SAMPLE.seed, obs: recessionSample(SAMPLE.seed, SAMPLE.n) }));
  const [part, setPart] = useState<Part>("curve");
  const [start, setStart] = useState(FLAT);
  const [threshold, setThreshold] = useState(0.5);
  const [straight, setStraight] = useState(false);
  const [broken, setBroken] = useState(() => untouched(LOGIT_CHALLENGES));
  const drag = useRef<number | null>(null);
  const { obs } = data;

  const path = useMemo(() => newtonPath(obs, start, MAX_STEPS), [obs, start]);
  const stepper = useStepper(END, path.length, 600);
  const model = path[stepper.step - 1];
  const fitted = useMemo(() => {
    const steps = newtonPath(obs, FLAT, MAX_STEPS);
    return steps[steps.length - 1];
  }, [obs]);
  const result = confusion(obs, model, threshold);
  const line = linearProbability(obs);

  /** Starts again from the flat curve, shown at its final estimate. */
  const settle = () => {
    setStart(FLAT);
    stepper.end();
  };
  const reset = () => {
    stepper.stop();
    setData({ seed: SAMPLE.seed, obs: recessionSample(SAMPLE.seed, SAMPLE.n) });
    setThreshold(0.5);
    setStraight(false);
    settle();
  };
  const choose = (next: Logit) => {
    stepper.stop();
    setStart(next);
    stepper.go(1);
  };
  const open = (next: Part) => {
    stepper.stop();
    setPart(next);
  };

  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      stepper.stop();
      const index = nearestObs(obs, ...svgPoint(event.currentTarget, event));
      if (index < 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = index;
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      const index = drag.current;
      if (index === null) return;
      const to = observation(...svgPoint(event.currentTarget, event));
      setData((d) => ({ ...d, obs: d.obs.map((o, i) => (i === index ? to : o)) }));
    },
    onPointerUp: () => {
      drag.current = null;
    },
    onDoubleClick: (event: MouseEvent<SVGSVGElement>) => {
      stepper.stop();
      const [x, y] = svgPoint(event.currentTarget, event);
      const index = nearestObs(obs, x, y);
      setData((d) => {
        if (index >= 0) return d.obs.length > 6 ? { ...d, obs: d.obs.filter((_, i) => i !== index) } : d;
        return { ...d, obs: [...d.obs, observation(x, y)] };
      });
    },
  };

  return (
    <FicheLayers to="/regression-logistique" title={tr("Régression logistique", "Logistic regression")} minutes={15}
      lead={tr("La courbe des taux annonce-t-elle une récession ? Faites glisser la courbe en S, laissez le maximum de vraisemblance l'ajuster, puis décidez à partir de quelle probabilité sonner l'alerte.",
        "Does the yield curve announce a recession? Drag the S-curve, let maximum likelihood fit it, then decide at what probability to sound the alert.")}
      goals={[
        tr("expliquer pourquoi une probabilité se modélise par une courbe en S plutôt que par une droite ;", "explain why a probability is modeled by an S-curve rather than a line;"),
        tr("lire un coefficient comme un rapport de cotes ;", "read a coefficient as an odds ratio;"),
        tr("choisir un seuil d’alerte sans se fier à la seule exactitude.", "choose an alert threshold without trusting accuracy alone."),
      ]}
      needs={[{ to: "/regression-lineaire", name: tr("Régression linéaire", "Linear regression") }]}
      lesson={(go) => <LogisticLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
          result={
            <ResultCard headline={[tr("Exactitude", "Accuracy"), percent(result.accuracy)]} reading={alertReading(result)}
              figures={[
                [tr("Sans jamais alerter", "Without ever alerting"), percent(result.baseline)],
                [tr("Fausses alertes", "False alarms"), percent(result.falsePositiveRate)],
                [tr("Récessions manquées", "Missed recessions"), percent(result.falseNegativeRate)],
                [tr("Log-vraisemblance", "Log-likelihood"), likelihood(logLikelihood(obs, model)), "test"],
                [tr("Maximum atteignable", "Best attainable"), likelihood(logLikelihood(obs, fitted)), "train"],
              ]} />
          }
          controls={part === "curve" ? (
            <>
              <Slider question={tr("Combien d’alertes en général (β₀) ?", "How many alerts in general (β₀)?")} value={clamp(model.b0, -6, 6)} output={num(model.b0, 2)} min={-6} max={6} step={0.05}
                ends={[tr("peu d'alertes", "few alerts"), tr("beaucoup", "many")]} onChange={(b0) => choose({ ...model, b0 })} />
              <Slider question={tr("Quelle raideur pour le S (β₁) ?", "How steep should the S be (β₁)?")} value={clamp(model.b1, -6, 6)} output={num(model.b1, 2)} min={-6} max={6} step={0.05}
                ends={[tr("S descendant", "falling S"), tr("S montant", "rising S")]} onChange={(b1) => choose({ ...model, b1 })} />
              <div className="control-block row">
                <button type="button" className="btn small" onClick={() => { stepper.stop(); stepper.end(); }}>{tr("Aller à l'estimation", "Go to the estimate")}</button>
              </div>
              <details className="more">
                <summary>{tr("Un autre réglage", "Another setting")}</summary>
                <div className="control-block row">
                  <button type="button" className="btn small" aria-pressed={straight} onClick={() => setStraight((v) => !v)}>{straight ? tr("Cacher la droite", "Hide the line") : tr("Comparer à une droite", "Compare with a line")}</button>
                  <button type="button" className="btn small" onClick={() => { stepper.stop(); setData({ seed: data.seed + 1, obs: recessionSample(data.seed + 1, SAMPLE.n) }); settle(); }}>{tr("Nouveau tirage", "New draw")}</button>
                </div>
              </details>
            </>
          ) : (
            <Slider question={THRESHOLD_Q} value={threshold} output={num(threshold, 2)} min={0.02} max={0.98} step={0.01}
              ends={[tr("alerter souvent", "alert often"), tr("rarement", "rarely")]} onChange={setThreshold} />
          )}>
          {part === "curve" ? (
            <>
              <p className="hint">{tr("Glissez un mois, y compris de bas en haut pour changer son issue. Double-clic pour en ajouter.", "Drag a month, including from bottom to top to change its outcome. Double-click to add one.")}</p>
              <Curve obs={obs} model={model} threshold={threshold} truth straight={straight ? line : null} handlers={handlers} />
              <PlayBar playing={stepper.running} onToggle={stepper.toggle} onBack={() => stepper.go(stepper.step - 1)}
                onForward={() => stepper.go(stepper.step + 1)} onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
                label={tr(`itération ${stepper.step - 1} / ${path.length - 1}`, `iteration ${stepper.step - 1} / ${path.length - 1}`)} />
              <p className="muted small-text">{tr("Il n'y a pas de formule exacte : la lecture rejoue la recherche du maximum de vraisemblance, une itération de Newton à la fois.", "There is no exact formula: playback replays the search for the maximum likelihood, one Newton iteration at a time.")}</p>
            </>
          ) : (
            <>
              <p className="hint">{tr("Cliquez pour choisir le seuil.", "Click to choose the threshold.")}</p>
              <RatesChart obs={obs} model={model} threshold={threshold} onSelect={setThreshold} />
              <div className="legend">
                <span><i style={{ background: SKY }} /><b>{tr("fausses alertes, en % des mois calmes", "false alarms, in % of quiet months")}</b></span>
                <span><i className="dotted" style={{ background: AMBER }} /><b>{tr("récessions manquées, en % des récessions", "missed recessions, in % of recessions")}</b></span>
                <span><i className="dashdot" style={{ background: MINT }} /><b>{tr("exactitude", "accuracy")}</b></span>
                <span><i className="dashed" style={{ background: MUTED }} /><b>{tr("exactitude sans jamais alerter (pointillés)", "accuracy without ever alerting (dotted)")}</b></span>
              </div>
              <h3>{tr("Les décisions au seuil ", "The decisions at threshold ")}{num(threshold, 2)}</h3>
              <div className="panel hand">
                <table aria-label={tr("Matrice de confusion", "Confusion matrix")}>
                  <thead><tr><td /><th scope="col">{tr("alerte", "alert")}</th><th scope="col">{tr("pas d'alerte", "no alert")}</th></tr></thead>
                  <tbody>
                    <tr><th scope="row">{tr("récession", "recession")}</th><td>{result.caught} {tr("détectées", "caught")}</td><td>{result.missed} {tr("manquées", "missed")}</td></tr>
                    <tr><th scope="row">{tr("pas de récession", "no recession")}</th><td>{result.falseAlarms} {tr("fausses alertes", "false alarms")}</td><td>{result.quiet} {tr("calmes confirmés", "quiet confirmed")}</td></tr>
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={LOGIT_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("curve") && <Choice question={CURVE_Q} value={knobs.curve} options={CURVE_OPTIONS} onChange={(curve) => set({ curve })} />}
              {challenge.offers.includes("lambda") && (
                <Slider question={LAMBDA_Q} value={knobs.lambda} output={num(knobs.lambda, 2)} min={0} max={2} step={0.05} ends={[tr("aucune", "none"), tr("forte", "strong")]} onChange={(lambda) => set({ lambda })} />
              )}
              {challenge.offers.includes("threshold") && (
                <Slider question={THRESHOLD_Q} value={knobs.threshold} output={num(knobs.threshold, 2)} min={0.02} max={0.98} step={0.01} ends={[tr("alerter souvent", "alert often"), tr("rarement", "rarely")]} onChange={(threshold) => set({ threshold })} />
              )}
            </>
          )} />
      )}
      memo={() => <LogisticMemo />} />
  );
}

import { useMemo, useRef, useState, type JSX, type PointerEvent } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { ErrorBars } from "../components/lab/ErrorBars";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { dataX, dataY, nearestPoint } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { curveByDegree, FOLD_CHALLENGES, FOLDS, score, type FoldChoice } from "../lib/challenges/foundations";
import { fitPolynomial, makeSample, meanLoss, oneStandardError } from "../lib/demos/foundations";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { foldsReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { CrossValidationLesson } from "./crossvalidation/Lesson";
import { CrossValidationMemo } from "./crossvalidation/Memo";
import { ASK, clamp, DEGREE_ENDS, DEGREE_Q, K_ENDS, K_Q, MODE_Q, MODES, N, NOISE, PARTS, SEED, type Part } from "./crossvalidation/settings";
import { Challenged, DegreeScores, Folding } from "./crossvalidation/views";

export default function CrossValidation(): JSX.Element {
  useDocumentTitle(tr("Atlas — Validation croisée", "Atlas — Cross-validation"));

  const [data, setData] = useState(() => ({ seed: SEED, points: makeSample(SEED, N, NOISE) }));
  const [part, setPart] = useState<Part>("folds");
  const [k, setK] = useState<number>(FOLDS.k);
  const [degree, setDegree] = useState<number>(FOLDS.degree);
  const [mode, setMode] = useState<FoldChoice>("shuffled");
  const [mixing, setMixing] = useState(1);
  const [showErrors, setShowErrors] = useState(false);
  const [broken, setBroken] = useState(() => untouched(FOLD_CHALLENGES));
  const drag = useRef<number | null>(null);
  const { points } = data;

  const result = useMemo(() => score(points, k, degree, mode, mixing), [points, k, degree, mode, mixing]);
  const count = result.folds.length;
  const stepper = useStepper(1, count, 1100);
  const current = result.folds[stepper.step - 1];
  const seen = result.folds.slice(0, stepper.step).flatMap((f) => (f.error === null ? [] : [f.error]));
  const running = seen.length ? seen.reduce((s, v) => s + v, 0) / seen.length : Number.NaN;
  const training = meanLoss(fitPolynomial(points, degree), points);

  const byDegree = useMemo(() => curveByDegree(points, k, mode, mixing), [points, k, mode, mixing]);
  const choice = oneStandardError(byDegree);

  const change = (apply: () => void, restart = false) => {
    stepper.stop();
    apply();
    if (restart) stepper.go(1);
  };
  const reset = () =>
    change(() => {
      setData({ seed: SEED, points: makeSample(SEED, N, NOISE) });
      setK(FOLDS.k);
      setDegree(FOLDS.degree);
      setMode("shuffled");
      setMixing(1);
    }, true);
  const open = (next: Part) => {
    stepper.stop();
    setPart(next);
  };

  const move = (event: PointerEvent<SVGSVGElement>) => {
    const index = drag.current;
    if (index === null) return;
    const [px, py] = svgPoint(event.currentTarget, event);
    setData((d) => ({ ...d, points: d.points.map((p, i) => (i === index ? { x: clamp(dataX(px), -1, 1), y: clamp(dataY(py), -2, 2) } : p)) }));
  };
  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      stepper.stop();
      const index = nearestPoint(points, ...svgPoint(event.currentTarget, event));
      if (index < 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = index;
    },
    onPointerMove: move,
    onPointerUp: () => {
      drag.current = null;
    },
  };

  const kSlider = <Slider question={K_Q} value={k} min={2} max={N} ends={K_ENDS} onChange={(v) => change(() => setK(v), true)} />;
  const degreeSlider = <Slider question={DEGREE_Q} value={degree} min={1} max={10} ends={DEGREE_ENDS} onChange={(v) => change(() => setDegree(v))} />;
  const modeChoice = <Choice question={MODE_Q} value={mode} options={MODES} onChange={(v) => change(() => setMode(v), true)} />;
  const goTo = (step: number) => stepper.go(step);
  const m = result.errors.length;

  return (
    <FicheLayers to="/validation-croisee" title={tr("Validation croisée", "Cross-validation")} minutes={12}
      lead={tr("Chaque bloc passe à son tour en examen pendant que le modèle apprend sur les autres. La note finale est la moyenne.", "Each fold takes its turn as the exam while the model learns on the others. The final score is the average.")}
      goals={[
        tr("expliquer pourquoi chaque bloc passe une fois en examen ;", "explain why each fold takes the exam once;"),
        tr("choisir le nombre de blocs et le degré, avec une erreur type ;", "choose the number of folds and the degree, with a standard error;"),
        tr("savoir quand des blocs mélangés ne conviennent pas.", "know when shuffled folds do not fit."),
      ]}
      needs={[{ to: "/train-test", name: tr("Train / test", "Train / test") }, { to: "/biais-variance", name: tr("Biais et variance", "Bias and variance") }]}
      lesson={(go) => <CrossValidationLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
          result={
            <ResultCard headline={[tr(`Score sur ${m} bloc${m > 1 ? "s" : ""}`, `Score over ${m} ${m === 1 ? "fold" : "folds"}`), num(result.mean)]} reading={foldsReading(degree, byDegree)}
              figures={[
                [tr("Erreur de ce bloc", "Error of this fold"), current.error === null ? "–" : num(current.error), "test"],
                [tr("Erreur type", "Standard error"), num(result.se)],
                [tr("Erreur entraînement", "Training error"), num(training), "train"],
              ]} />
          }
          controls={part === "folds" ? (
            <>
              {kSlider}
              {modeChoice}
              <details className="more">
                <summary>{tr("Un autre réglage", "Another setting")}</summary>
                <div className="control-block">{degreeSlider}</div>
                <div className="row control-block">
                  <button type="button" className="btn small"
                    onClick={() => change(() => setData({ seed: data.seed + 1, points: makeSample(data.seed + 1, N, NOISE) }))}>{tr("Nouveau tirage", "New draw")}</button>
                  {mode === "shuffled" && <button type="button" className="btn small" onClick={() => change(() => setMixing(mixing + 1))}>{tr("Remélanger les blocs", "Reshuffle the folds")}</button>}
                </div>
              </details>
            </>
          ) : (
            <>
              {degreeSlider}
              <details className="more">
                <summary>{tr("Un autre réglage", "Another setting")}</summary>
                <div className="control-block">{kSlider}</div>
                {modeChoice}
              </details>
            </>
          )}>
          {part === "folds" ? (
            <>
              <div className="stage-top">
                <p className="hint">{showErrors ? tr("Elles apparaissent au fil des tours. Cliquez une barre pour revoir son bloc.", "They appear round after round. Click a bar to see its fold again.") : tr("Glissez un point pour le déplacer.", "Drag a point to move it.")}</p>
                <div className="seg" role="group" aria-label={tr("Quel graphique ?", "Which chart?")}>
                  <button type="button" aria-pressed={!showErrors} onClick={() => setShowErrors(false)}>{tr("Les points", "The points")}</button>
                  <button type="button" aria-pressed={showErrors} onClick={() => setShowErrors(true)}>{tr("Les erreurs", "The errors")}</button>
                </div>
              </div>
              {showErrors ? (
                <ErrorBars slots={count} current={stepper.step - 1} mean={running} label={tr("Erreur de validation de chaque bloc", "Validation error of each fold")}
                  values={result.folds.map((f, i) => (i < stepper.step ? f.error : null))} onSelect={(i) => goTo(i + 1)} />
              ) : (
                <Folding points={points} fold={current} mode={mode} degree={degree} handlers={handlers} timeline />
              )}
              <PlayBar playing={stepper.running} onToggle={stepper.toggle} onBack={() => goTo(stepper.step - 1)} onForward={() => goTo(stepper.step + 1)}
                onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed} label={tr(`tour ${stepper.step} / ${count}`, `round ${stepper.step} / ${count}`)} />
            </>
          ) : (
            <DegreeScores byDegree={byDegree} degree={degree} onSelect={(d) => change(() => setDegree(d))}
              hint={tr("Cliquez pour choisir un degré. Les barres verticales valent ± une erreur type.", "Click to choose a degree. The vertical bars are ± one standard error.")}
              marks={choice.best === choice.simplest
                ? [{ degree: choice.best, text: tr("minimum et règle 1 e.t.", "minimum and 1-s.e. rule") }]
                : [{ degree: choice.best, text: tr("minimum", "minimum") }, { degree: choice.simplest, text: tr("règle d'une erreur type", "one-standard-error rule") }]} />
          )}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={FOLD_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("k") && <Slider question={K_Q} value={knobs.k} min={2} max={N} ends={K_ENDS} onChange={(v) => set({ k: v })} />}
              {challenge.offers.includes("degree") && <Slider question={DEGREE_Q} value={knobs.degree} min={1} max={10} ends={DEGREE_ENDS} onChange={(v) => set({ degree: v })} />}
              {challenge.offers.includes("mode") && <Choice question={MODE_Q} value={knobs.mode} options={MODES} onChange={(v) => set({ mode: v })} />}
            </>
          )} />
      )}
      memo={() => <CrossValidationMemo />} />
  );
}

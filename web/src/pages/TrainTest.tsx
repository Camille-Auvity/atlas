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
import { evaluate, SPLIT, SPLIT_CHALLENGES, type SplitMode } from "../lib/challenges/foundations";
import { makeSample, randomSplit } from "../lib/demos/foundations";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { testReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { ASK, DEGREE_ENDS, DEGREE_Q, HELD_ENDS, HELD_Q, LEAK_Q, LEAKS, MODE_Q, MODES, N, NOISE, PARTS, SEED, SPLITS, split, type Part } from "./traintest/settings";
import { TrainTestLesson } from "./traintest/Lesson";
import { TrainTestMemo } from "./traintest/Memo";
import { Challenged, Split } from "./traintest/views";
import { dmath } from "../lib/dmath";

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

export default function TrainTest(): JSX.Element {
  useDocumentTitle("Atlas — Train / test");

  const [data, setData] = useState(() => ({ seed: SEED, points: makeSample(SEED, N, NOISE) }));
  const [part, setPart] = useState<Part>("judge");
  const [degree, setDegree] = useState<number>(SPLIT.degree);
  const [held, setHeld] = useState<number>(SPLIT.held);
  const [mode, setMode] = useState<SplitMode>("random");
  const [manual, setManual] = useState<boolean[] | null>(null);
  const [showPoints, setShowPoints] = useState(false);
  const [broken, setBroken] = useState(() => untouched(SPLIT_CHALLENGES));
  const stepper = useStepper(1, SPLITS, 700);
  const drag = useRef<{ index: number; x: number; y: number; moved: boolean } | null>(null);
  const { points } = data;

  const mask = useMemo(() => manual ?? split(points, mode, held, stepper.step), [manual, points, mode, held, stepper.step]);
  const now = useMemo(() => evaluate(points, mask, degree), [points, mask, degree]);

  // Test error of every random split tried so far.
  const history = useMemo(
    () => Array.from({ length: SPLITS }, (_, i) => evaluate(points, randomSplit(points.length, held, i + 1), degree).testError),
    [points, held, degree],
  );
  const tried = history.slice(0, stepper.step);
  const triedMean = tried.reduce((s, v) => s + v, 0) / tried.length;

  const choose = (change: () => void) => {
    stepper.stop();
    setManual(null);
    change();
  };
  const goTo = (step: number) =>
    choose(() => {
      setMode("random");
      stepper.go(step);
    });
  const toggle = () => {
    setManual(null);
    setMode("random");
    stepper.toggle();
  };
  const reset = () =>
    choose(() => {
      setData({ seed: SEED, points: makeSample(SEED, N, NOISE) });
      setDegree(SPLIT.degree);
      setHeld(SPLIT.held);
      setMode("random");
      stepper.go(1);
    });
  const open = (next: Part) => {
    stepper.stop();
    setPart(next);
  };

  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      stepper.stop();
      const [px, py] = svgPoint(event.currentTarget, event);
      const index = nearestPoint(points, px, py);
      if (index < 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { index, x: px, y: py, moved: false };
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      const grip = drag.current;
      if (!grip) return;
      const [px, py] = svgPoint(event.currentTarget, event);
      if (!grip.moved && dmath.hypot(px - grip.x, py - grip.y) < 4) return;
      if (!grip.moved) {
        grip.moved = true;
        setManual(mask); // keep each point on its side while it moves
      }
      setData((d) => ({ ...d, points: d.points.map((p, i) => (i === grip.index ? { x: clamp(dataX(px), -1, 1), y: clamp(dataY(py), -2, 2) } : p)) }));
    },
    onPointerUp: () => {
      const released = drag.current;
      drag.current = null;
      if (!released || released.moved) return;
      const next = mask.map((v, i) => (i === released.index ? !v : v));
      const testCount = next.filter(Boolean).length;
      if (testCount < 2 || next.length - testCount < 2) return;
      setManual(next);
      setHeld(testCount);
    },
  };

  const degreeSlider = (
    <Slider question={DEGREE_Q} value={degree} min={1} max={12} ends={DEGREE_ENDS}
      onChange={(v) => { stepper.stop(); setDegree(v); }} />
  );
  const result = (
    <ResultCard headline={[tr("Erreur test", "Test error"), num(now.testError)]} reading={testReading(now.gap, now.se)}
      figures={[
        [tr("Erreur entraînement", "Training error"), num(now.trainError), "train"],
        [tr("Écart de généralisation", "Generalization gap"), num(now.gap)],
        [tr("Incertitude (± 1,96 e.t.)", "Uncertainty (± 1.96 s.d.)"), `± ${num(1.96 * now.se)}`],
      ]} />
  );
  const drawing = <Split points={points} mask={mask} f={now.f} time={mode === "chrono"} handlers={handlers} />;
  const playBar = (
    <PlayBar playing={stepper.running} onToggle={toggle} onBack={() => goTo(stepper.step - 1)} onForward={() => goTo(stepper.step + 1)}
      onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed} label={tr(`découpage ${stepper.step} / ${SPLITS}`, `split ${stepper.step} / ${SPLITS}`)} />
  );

  return (
    <FicheLayers to="/train-test" title="Train / test" minutes={10}
      lead={tr("Un modèle se juge sur des données qu'il n'a jamais vues. Choisissez les points mis de côté et regardez la note changer.", "A model is judged on data it has never seen. Choose the points set aside and watch the score change.")}
      goals={[
        tr("dire pourquoi l’erreur sur les points appris est trop optimiste ;", "say why the error on the points learned is too optimistic;"),
        tr("mettre des points de côté sans qu’ils servent à choisir ;", "set points aside without letting them serve to choose;"),
        tr("savoir quand un découpage au hasard ne convient pas.", "know when a random split does not fit."),
      ]}
      needs={[{ to: "/qu-est-ce-qu-un-modele", name: tr("Qu’est-ce qu’un modèle", "What is a model") }]}
      lesson={(go) => <TrainTestLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result}
          controls={part === "judge" ? (
            <>
              {degreeSlider}
              {manual && <p className="muted small-text">{tr("Découpage composé à la main.", "Split put together by hand.")}</p>}
              <div className="row control-block">
                <button type="button" className="btn small"
                  onClick={() => choose(() => setData({ seed: data.seed + 1, points: makeSample(data.seed + 1, N, NOISE) }))}>{tr("Nouveau tirage", "New draw")}</button>
                <button type="button" className="btn small" onClick={reset}>{tr("Réinitialiser", "Reset")}</button>
              </div>
            </>
          ) : (
            <>
              <Slider question={HELD_Q} value={held} output={`${held} / ${N}`} min={2} max={24} ends={HELD_ENDS}
                onChange={(v) => choose(() => setHeld(v))} />
              <Choice question={MODE_Q} value={manual ? null : mode} options={MODES}
                onChange={(v) => choose(() => setMode(v))} />
              <details className="more">
                <summary>{tr("Un autre réglage", "Another setting")}</summary>
                <div className="control-block">{degreeSlider}</div>
              </details>
            </>
          )}>
          {part === "judge" ? drawing : (
            <>
              <div className="stage-top">
                <p className="hint">{showPoints ? tr("Le découpage du moment.", "The current split.") : tr(`Une barre par découpage, avec ${held} points de test. Cliquez pour y revenir.`, `One bar per split, with ${held} test points. Click to go back to one.`)}</p>
                <div className="seg" role="group" aria-label={tr("Quel graphique ?", "Which chart?")}>
                  <button type="button" aria-pressed={!showPoints} onClick={() => setShowPoints(false)}>{tr("Les erreurs", "The errors")}</button>
                  <button type="button" aria-pressed={showPoints} onClick={() => setShowPoints(true)}>{tr("Les points", "The points")}</button>
                </div>
              </div>
              {showPoints ? drawing : (
                <ErrorBars slots={SPLITS} values={tried} current={mode === "random" && !manual ? stepper.step - 1 : -1} mean={triedMean}
                  label={tr("Erreur de test de chaque découpage essayé", "Test error of each split tried")} onSelect={(i) => goTo(i + 1)} />
              )}
              {playBar}
            </>
          )}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={SPLIT_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("leak") && <Choice question={LEAK_Q} value={knobs.leak} options={LEAKS} onChange={(leak) => set({ leak })} />}
              {challenge.offers.includes("held") && (
                <Slider question={HELD_Q} value={knobs.held} output={`${knobs.held} / ${N}`} min={2} max={24} ends={HELD_ENDS} onChange={(v) => set({ held: v })} />
              )}
              {challenge.offers.includes("degree") && <Slider question={DEGREE_Q} value={knobs.degree} min={1} max={12} ends={DEGREE_ENDS} onChange={(v) => set({ degree: v })} />}
              {challenge.offers.includes("mode") && <Choice question={MODE_Q} value={knobs.mode} options={MODES} onChange={(v) => set({ mode: v })} />}
            </>
          )} />
      )}
      memo={() => <TrainTestMemo />} />
  );
}

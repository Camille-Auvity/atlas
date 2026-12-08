import { useMemo, useRef, useState, type JSX, type PointerEvent } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Slider } from "../components/lab/Controls";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { dataX } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { BIAS, BIAS_CHALLENGES, biasFits } from "../lib/challenges/foundations";
import { decomposeAt, errorByDegree, repeatedFits } from "../lib/demos/foundations";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { biasReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { BiasVarianceLesson } from "./biasvariance/Lesson";
import { BiasVarianceMemo } from "./biasvariance/Memo";
import {
  ASK, clamp, DEGREE_ENDS, DEGREE_Q, DEGREES, DRAWS, NOISE, NOISE_ENDS, NOISE_Q, PARTS, REFERENCE_DRAWS, SHOWN_AT_START, SIZE_ENDS, SIZE_Q, X0, X0_Q, type Part,
} from "./biasvariance/settings";
import { Curves, DegreeChart, Pieces } from "./biasvariance/views";

export default function BiasVariance(): JSX.Element {
  useDocumentTitle(tr("Atlas — Biais et variance", "Atlas — Bias and variance"));

  const [part, setPart] = useState<Part>("draws");
  const [settings, setSettings] = useState({ degree: BIAS.degree, n: BIAS.n, noise: NOISE, x0: X0 });
  const [broken, setBroken] = useState(() => untouched(BIAS_CHALLENGES));
  const stepper = useStepper(SHOWN_AT_START, DRAWS, 450);
  const dragging = useRef(false);
  const { degree, n, noise, x0 } = settings;

  const fits = useMemo(() => repeatedFits(DRAWS, n, noise, degree), [n, noise, degree]);
  // The first part reveals the draws one by one; the others show all of them.
  const count = part === "draws" ? stepper.step : DRAWS;
  const shown = fits.slice(0, count);
  const parts = decomposeAt(shown, x0, noise);
  const byDegree = useMemo(
    () => (part === "degree" ? errorByDegree(DEGREES, REFERENCE_DRAWS, n, noise) : null),
    [part, n, noise],
  );

  const set = (change: Partial<typeof settings>) => {
    stepper.stop();
    setSettings((s) => ({ ...s, ...change }));
  };
  const reset = () => {
    set({ degree: BIAS.degree, n: BIAS.n, noise: NOISE, x0: X0 });
    stepper.go(SHOWN_AT_START);
  };
  const goTo = (step: number) => stepper.go(step);
  const open = (next: Part) => {
    stepper.stop();
    setPart(next);
  };

  const moveTo = (event: PointerEvent<SVGSVGElement>) => {
    const [px] = svgPoint(event.currentTarget, event);
    set({ x0: clamp(dataX(px), -0.95, 0.95) });
  };
  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      dragging.current = true;
      moveTo(event);
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      if (dragging.current) moveTo(event);
    },
    onPointerUp: () => {
      dragging.current = false;
    },
  };

  const degreeSlider = <Slider question={DEGREE_Q} value={degree} min={1} max={10} ends={DEGREE_ENDS} onChange={(v) => set({ degree: v })} />;
  const sizeSlider = <Slider question={SIZE_Q} value={n} min={12} max={60} ends={SIZE_ENDS} onChange={(v) => set({ n: v })} />;
  const result = (
    <ResultCard headline={[tr("Erreur attendue en x₀", "Expected error at x₀"), num(parts.total, 4)]} reading={biasReading(shown.length, parts.bias2, parts.variance, parts.noise2)}
      figures={[
        [tr("Biais² en x₀", "Bias² at x₀"), num(parts.bias2, 4), "train"],
        [tr("Variance en x₀", "Variance at x₀"), num(parts.variance, 4), "test"],
        [tr("Bruit σ²", "Noise σ²"), num(parts.noise2, 4)],
      ]} />
  );

  return (
    <FicheLayers to="/biais-variance" title={tr("Biais et variance", "Bias and variance")} minutes={12}
      lead={tr("Refaites la même expérience avec d'autres données. Ce que le modèle rate toujours, c'est le biais. Ce qui change d'une fois à l'autre, c'est la variance.", "Repeat the same experiment with other data. What the model always misses is the bias. What changes from one time to the next is the variance.")}
      goals={[
        tr("distinguer ce que le modèle rate toujours de ce qui change d’un échantillon à l’autre ;", "tell what the model always misses from what changes from one sample to the next;"),
        tr("découper l’erreur en bruit, biais² et variance ;", "break the error down into noise, bias² and variance;"),
        tr("dire ce que fait un degré plus élevé, et ce que font plus de points.", "say what a higher degree does, and what more points do."),
      ]}
      needs={[{ to: "/qu-est-ce-qu-un-modele", name: tr("Qu’est-ce qu’un modèle", "What is a model") }, { to: "/train-test", name: tr("Train / test", "Train / test") }]}
      lesson={(go) => <BiasVarianceLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result}
          controls={
            <>
              {part === "draws" && degreeSlider}
              {part === "pieces" && (
                <>
                  <Slider question={X0_Q} value={x0} output={num(x0, 2)} min={-0.95} max={0.95} step={0.01} onChange={(v) => set({ x0: v })} />
                  {sizeSlider}
                  <details className="more">
                    <summary>{tr("Un autre réglage", "Another setting")}</summary>
                    <Slider question={NOISE_Q} value={noise} output={num(noise, 2)} min={0.05} max={0.6} step={0.01} ends={NOISE_ENDS} onChange={(v) => set({ noise: v })} />
                  </details>
                </>
              )}
              {part === "degree" && (
                <>
                  {degreeSlider}
                  <details className="more">
                    <summary>{tr("Un autre réglage", "Another setting")}</summary>
                    <div className="control-block">{sizeSlider}</div>
                  </details>
                </>
              )}
            </>
          }>
          {part === "draws" && (
            <>
              <p className="hint">{tr("Glissez sur le graphique pour déplacer la verticale x₀.", "Drag on the chart to move the vertical x₀.")}</p>
              <Curves fits={shown} x0={x0} handlers={handlers} />
              <PlayBar playing={stepper.running} onToggle={stepper.toggle} onBack={() => goTo(stepper.step - 1)} onForward={() => goTo(stepper.step + 1)}
                onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed} label={tr(`tirage ${stepper.step} / ${DRAWS}`, `draw ${stepper.step} / ${DRAWS}`)} />
            </>
          )}
          {part === "pieces" && (
            <>
              <p className="hint">{tr(`Glissez sur le graphique pour déplacer la verticale x₀. Moyenne sur les ${DRAWS} tirages.`, `Drag on the chart to move the vertical x₀. Average over the ${DRAWS} draws.`)}</p>
              <Curves fits={shown} x0={x0} handlers={handlers} withSample={false} />
              <Pieces parts={parts} x0={x0} />
            </>
          )}
          {part === "degree" && byDegree && <DegreeChart byDegree={byDegree} degree={degree} onSelect={(d) => set({ degree: d })} />}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={BIAS_CHALLENGES} state={broken} onState={setBroken}
          stage={(_, knobs) => <Curves fits={biasFits(knobs)} x0={X0} withSample={false} />}
          controls={(challenge, knobs, change) => (
            <>
              {challenge.offers.includes("degree") && <Slider question={DEGREE_Q} value={knobs.degree} min={1} max={10} ends={DEGREE_ENDS} onChange={(v) => change({ degree: v })} />}
              {challenge.offers.includes("n") && <Slider question={SIZE_Q} value={knobs.n} min={12} max={60} ends={SIZE_ENDS} onChange={(v) => change({ n: v })} />}
            </>
          )} />
      )}
      memo={() => <BiasVarianceMemo />} />
  );
}

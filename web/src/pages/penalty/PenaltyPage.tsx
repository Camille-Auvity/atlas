import { useEffect, useMemo, useRef, useState, type ComponentType, type JSX, type MouseEvent, type PointerEvent } from "react";
import { FicheLayers } from "../../components/fiche/FicheLayers";
import type { Layer } from "../../components/fiche/useLayer";
import { Breaking } from "../../components/lab/Breaking";
import { CurveChart, GeometryChart, PathChart } from "../../components/lab/charts";
import { Choice, Slider } from "../../components/lab/Controls";
import { PlayBar } from "../../components/lab/PlayBar";
import { ResultCard } from "../../components/lab/ResultCard";
import { Workbench } from "../../components/lab/Workbench";
import { CURVE_LEGEND, dataX, dataY, nearestPoint, pathPosition, SERIES, symlog } from "../../components/lab/view";
import { untouched } from "../../lib/challenge";
import { DEFAULT_ALPHA, lambdaAt as lambdaFor, methodOf, penaltyChallenges, type PenaltyKind } from "../../lib/challenges/penalty";
import { design, fit, makeCurveData, meanSquaredError, POWERS, regularizationPath, truth, type Method, type Point } from "../../lib/demos/penalized";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { penaltyReading } from "../../lib/readings";
import { svgPoint } from "../../lib/svg";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { ALPHA_ENDS, ALPHA_Q, ASK, clamp, LAMBDA_ENDS, LAMBDA_Q, lambdaText, MAX_POINTS, MIN_POINTS, OUTLIER_Q, SEED, type Part } from "./settings";
import { Challenged } from "./views";

export type LabConfig = {
  kind: PenaltyKind;
  name: string;
  title: string;
  lead: string;
  geometryTitle: string;
  geometryText: string;
  goals: string[];
  needs: { to: string; name: string }[];
  minutes: number;
  /** λ runs from 10^min (slider left) to 10^max (slider right). */
  exponents: [min: number, max: number];
  start: number;
  Lesson: ComponentType<{ onGo: (layer: Layer) => void }>;
  Memo: ComponentType;
};

/** The workshop and the frame of the three penalization fiches (Ridge, LASSO, Elastic Net), which differ in their lesson and their memo. */
export function PenaltyPage({ kind, name, title, lead, geometryTitle, geometryText, goals, needs, minutes, exponents, start, Lesson, Memo }: LabConfig): JSX.Element {
  useDocumentTitle(`Atlas — ${title}`);

  const [seed, setSeed] = useState(SEED);
  const [data, setData] = useState(() => makeCurveData(SEED));
  const [part, setPart] = useState<Part>("curve");
  const [t, setT] = useState(start);
  const [alpha, setAlpha] = useState(DEFAULT_ALPHA);
  const [selected, setSelected] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const challenges = useMemo(() => penaltyChallenges(kind, exponents, start), [kind, exponents, start]);
  const [broken, setBroken] = useState(() => untouched(challenges));
  const drag = useRef<number | "lambda" | null>(null);

  const method = useMemo<Method>(() => methodOf(kind, alpha), [kind, alpha]);
  const lambdas = useMemo(() => Array.from({ length: 101 }, (_, i) => lambdaFor(exponents, i)), [exponents]);
  const lambda = lambdaFor(exponents, t);
  const shownLambda = lambdaText(lambda);

  const model = useMemo(() => design(data.train, POWERS), [data.train]);
  const weights = useMemo(() => fit(model, lambda, method), [model, lambda, method]);
  const now = {
    model, weights, train: meanSquaredError(model, weights, data.train), test: meanSquaredError(model, weights, data.test),
    max: Math.max(...weights.map(Math.abs)),
  };
  const path = useMemo(() => regularizationPath(model, method, lambdas), [model, method, lambdas]);
  const grid = useMemo(() => lambdas.map((l, i) => ({ lambda: l, test: meanSquaredError(model, path[i], data.test) })), [model, data.test, lambdas, path]);
  const zeros = weights.filter((v) => v === 0).length;
  const barScale = Math.max(0.3, ...path.flat().map((v) => Math.abs(symlog(v))), Math.abs(symlog(now.max)));

  // The animation ends by itself at the strongest penalty.
  const running = playing && t < 100;

  useEffect(() => {
    if (!running) return;
    let frame = 0;
    let previous = performance.now();
    const step = (time: number) => {
      const elapsed = Math.max(0, time - previous) / 1000;
      previous = time;
      setT((at) => Math.min(100, at + elapsed * 12 * speed));
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [running, speed]);

  const moveTo = (at: number) => {
    setPlaying(false);
    setT(clamp(at, 0, 100));
  };
  const setTrain = (train: Point[]) => setData((d) => ({ ...d, train }));
  const open = (next: Part) => {
    setPlaying(false);
    setPart(next);
  };

  const toggle = () => {
    if (!running && t >= 99.5) setT(0);
    setPlaying(!running);
  };
  const reset = () => {
    setPlaying(false);
    setSeed(SEED);
    setData(makeCurveData(SEED));
    setSelected(null);
    setAlpha(DEFAULT_ALPHA);
    setT(start);
  };
  const resample = () => {
    setPlaying(false);
    setSeed(seed + 1);
    setData(makeCurveData(seed + 1));
  };
  const addPoint = () => {
    setPlaying(false);
    if (data.train.length >= MAX_POINTS) return;
    const x = -0.95 + 1.9 * Math.random();
    setTrain([...data.train, { x, y: truth(x) }]);
  };

  const dragTo = (event: PointerEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(event.currentTarget, event);
    if (drag.current === "lambda") return moveTo(pathPosition(px));
    if (drag.current === null) return;
    const index = drag.current;
    setData((d) => {
      const train = [...d.train];
      train[index] = { x: clamp(dataX(px), -1, 1), y: clamp(dataY(py), -2, 2) };
      return { ...d, train };
    });
  };
  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      setPlaying(false);
      event.currentTarget.setPointerCapture(event.pointerId);
      if (part === "path") drag.current = "lambda";
      else {
        const [px, py] = svgPoint(event.currentTarget, event);
        const hit = nearestPoint(data.train, px, py);
        if (hit >= 0) drag.current = hit;
        else if (data.train.length < MAX_POINTS) drag.current = data.train.length;
        else drag.current = null;
      }
      dragTo(event);
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      if (drag.current !== null) dragTo(event);
    },
    onPointerUp: () => {
      drag.current = null;
    },
    onDoubleClick: (event: MouseEvent<SVGSVGElement>) => {
      if (part !== "curve" || data.train.length <= MIN_POINTS) return;
      const hit = nearestPoint(data.train, ...svgPoint(event.currentTarget, event));
      if (hit >= 0) setTrain(data.train.filter((_, i) => i !== hit));
    },
  };

  const lambdaSlider = <Slider question={LAMBDA_Q} value={t} output={shownLambda} min={0} max={100} step={0.5} ends={LAMBDA_ENDS} onChange={moveTo} />;
  const alphaSlider = kind === "elastic" && (
    <Slider question={ALPHA_Q} value={alpha} output={num(alpha, 2)} min={0} max={1} step={0.05} ends={ALPHA_ENDS}
      onChange={(v) => { setPlaying(false); setAlpha(v); }} />
  );
  const parts = [
    { id: "curve", name: tr("La courbe ajustée", "The fitted curve") },
    { id: "path", name: tr("Le chemin des coefficients", "The path of the coefficients") },
    { id: "geometry", name: geometryTitle },
  ] as const;
  const legend: [string, JSX.Element][] = part === "path" ? POWERS.map((k, j) => [SERIES[j], <>x<sup>{k}</sup></>]) : CURVE_LEGEND.map(([c, text]) => [c, <>{text}</>]);

  return (
    <FicheLayers to={`/${kind === "elastic" ? "elastic-net" : kind}`} title={title} lead={lead} minutes={minutes} goals={goals} needs={needs}
      lesson={(go) => <Lesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={parts} part={part} onPart={open} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
          result={
            <ResultCard headline={[tr("Erreur test", "Test error"), num(now.test)]} reading={penaltyReading(lambda, now.test, zeros, weights.length, grid)}
              figures={[
                [tr("Erreur entraînement", "Training error"), num(now.train), "train"],
                [tr("Plus grand coefficient", "Largest coefficient"), num(now.max, 2)],
                [tr("Coefficients nuls", "Zero coefficients"), `${zeros} / ${weights.length}`],
              ]} />
          }
          controls={
            <>
              {lambdaSlider}
              {alphaSlider}
              {part === "curve" && (
                <details className="more">
                  <summary>{tr("Un autre réglage", "Another setting")}</summary>
                  <div className="row control-block">
                    <button type="button" className="btn small" onClick={resample}>{tr("Nouveau tirage", "New draw")}</button>
                    <button type="button" className="btn small" onClick={addPoint}>{tr("Ajouter un point", "Add a point")}</button>
                  </div>
                </details>
              )}
            </>
          }>
          {part === "curve" && (
            <>
              <p className="hint">{tr("Glissez un point. Cliquez dans le vide pour en ajouter, double-cliquez pour le retirer.", "Drag a point. Click on empty space to add one, double-click to remove it.")}</p>
              <CurveChart train={data.train} test={data.test} model={now.model} weights={weights} label={tr(`Points et courbe ajustée par ${name}`, `Points and the curve fitted by ${name}`)} handlers={handlers} />
            </>
          )}
          {part === "path" && (
            <>
              <p className="hint">{tr("Glissez sur le graphique pour régler λ. Échelle verticale logarithmique.", "Drag on the chart to set λ. The vertical scale is logarithmic.")}</p>
              <PathChart lambdas={lambdas} path={path} t={t} current={weights} selected={selected} label={tr(`Coefficients de ${name} en fonction de λ`, `Coefficients of ${name} as a function of λ`)} handlers={handlers} />
            </>
          )}
          {part === "geometry" && (
            <>
              <p className="hint">{geometryText}</p>
              <GeometryChart train={data.train} lambda={lambda} method={method} name={name} />
            </>
          )}
          {part !== "geometry" && (
            <div className="legend">
              {legend.map(([color, text], i) => <span key={i}><i style={{ background: color }} /><b>{text}</b></span>)}
            </div>
          )}

          <PlayBar playing={running} onToggle={toggle} onBack={() => moveTo(t - 2)} onForward={() => moveTo(t + 2)}
            onReset={reset} speed={speed} onSpeed={setSpeed} label={tr(`étape ${Math.round(t / 2)} / 50`, `step ${Math.round(t / 2)} / 50`)} />

          {part === "path" && (
            <>
              <h3>{tr("Les coefficients, maintenant", "The coefficients, now")}</h3>
              <p className="muted small-text">{tr("Cliquez sur une ligne pour suivre ce coefficient dans le chemin.", "Click a line to follow that coefficient along the path.")}</p>
              <div className="bars">
                {POWERS.map((k, j) => {
                  const value = weights[j];
                  const share = Math.min(1, Math.abs(symlog(value)) / barScale) * 50;
                  return (
                    <button key={k} type="button" aria-pressed={selected === j} onClick={() => setSelected(selected === j ? null : j)}>
                      <span>x<sup>{k}</sup></span>
                      <span className="track"><i style={{ background: SERIES[j], width: `${share}%`, left: `${value >= 0 ? 50 : 50 - share}%` }} /></span>
                      <span className={value === 0 ? "value muted" : "value"}>{value === 0 ? "0" : num(value, 2)}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={challenges} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} kind={kind} name={name} exponents={exponents} />}
          controls={(challenge, knobs, set) => (
            <>
              <Slider question={LAMBDA_Q} value={knobs.t} output={lambdaText(lambdaFor(exponents, knobs.t))} min={0} max={100} step={0.5}
                ends={LAMBDA_ENDS} onChange={(v) => set({ t: v })} />
              {challenge.offers.includes("drop") && (
                <Choice question={OUTLIER_Q} value={knobs.drop} options={[[false, tr("le garder", "keep it")], [true, tr("le retirer", "remove it")]]} onChange={(drop) => set({ drop })} />
              )}
            </>
          )} />
      )}
      memo={() => <Memo />} />
  );
}

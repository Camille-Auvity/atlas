import { useEffect, useMemo, useRef, useState, type JSX, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { untouched } from "../../lib/challenge";
import {
  DEFAULT_ALPHA, dataOf, lambdaAt as lambdaFor, methodOf, otherRun, penaltyChallenges, penaltyRun,
  type PenaltyChallenge, type PenaltyKnobs,
} from "../../lib/challenges/penalty";
import { design, fit, makeCurveData, meanSquaredError, POWERS, regularizationPath, truth, type Method, type Point } from "../../lib/demos/penalized";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { penaltyReading } from "../../lib/readings";
import { svgPoint } from "../../lib/svg";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { Breaking } from "./Breaking";
import { CurveChart, GeometryChart, PathChart } from "./charts";
import { Choice, Slider } from "./Controls";
import { CourseSheet } from "./CourseSheet";
import { HandCalculation, LiveFormula, type Kind } from "./explain";
import { PlayBar } from "./PlayBar";
import { ResultCard } from "./ResultCard";
import { ThreeMoments } from "./ThreeMoments";
import { Workbench } from "./Workbench";
import { CURVE_LEGEND, dataX, dataY, nearestPoint, pathPosition, SERIES, symlog } from "./view";

const SEED = 4;
const MAX_POINTS = 40;
const MIN_POINTS = 4;

export type LabConfig = {
  kind: Kind;
  name: string;
  title: string;
  lead: string;
  geometryTitle: string;
  geometryText: string;
  idea: ReactNode;
  /** What to keep from the fiche, in four short lines. */
  retain: string[];
  /** λ runs from 10^min (slider left) to 10^max (slider right). */
  exponents: [min: number, max: number];
  start: number;
};

type Part = "curve" | "path" | "geometry";
const ASK: Record<Part, string> = {
  curve: tr("Montez λ : les coefficients se resserrent et la courbe se calme. Cherchez où l’erreur test est la plus basse.", "Raise λ: the coefficients tighten and the curve calms down. Look for where the test error is lowest."),
  path: tr("Chaque ligne est un coefficient. Glissez sur le graphique pour régler λ et voir qui tombe à zéro en premier.", "Each line is a coefficient. Drag on the chart to set λ and see which one drops to zero first."),
  geometry: tr("Deux variables seulement. L’estimation est le point de la zone autorisée le plus proche des moindres carrés.", "Just two features. The estimate is the point of the allowed region closest to least squares."),
};

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const lambdaText = (lambda: number) => (lambda === 0 ? "0" : tr(lambda.toExponential(1).replace(".", ","), lambda.toExponential(1)));

/** The two samples of the selection challenge: which variable each one keeps. */
function Kept({ one, two }: { one: number[]; two: number[] }): JSX.Element {
  return (
    <div className="panel hand">
      <table aria-label={tr("Variables gardées", "Features kept")}>
        <thead><tr><td />{POWERS.map((k) => <th key={k} scope="col">x<sup>{k}</sup></th>)}</tr></thead>
        <tbody>
          {([[tr("Premier échantillon", "First sample"), one], [tr("Second échantillon", "Second sample"), two]] as const).map(([name, weights]) => (
            <tr key={name}><th scope="row">{name}</th>{weights.map((v, j) => <td key={j}>{v === 0 ? <span className="muted">·</span> : <b>●<span className="sr-only"> {tr("gardée", "kept")}</span></b>}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PenaltyLab({ kind, name, title, lead, geometryTitle, geometryText, idea, retain, exponents, start }: LabConfig): JSX.Element {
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
  const mix = method.kind === "ridge" ? 0 : method.alpha;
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

  const lambdaSlider = (
    <Slider question={tr("Quelle force de pénalité (λ) ?", "How strong a penalty (λ)?")} value={t} output={shownLambda} min={0} max={100} step={0.5} ends={[tr("presque aucune", "almost none"), tr("très forte", "very strong")]} onChange={moveTo} />
  );
  const alphaSlider = kind === "elastic" && (
    <Slider question={tr("Quelle part pour L1 (α) ?", "How much weight on L1 (α)?")} value={alpha} output={num(alpha, 2)} min={0} max={1} step={0.05} ends={["Ridge", "LASSO"]}
      onChange={(v) => { setPlaying(false); setAlpha(v); }} />
  );
  const parts = [
    { id: "curve", name: tr("La courbe ajustée", "The fitted curve") },
    { id: "path", name: tr("Le chemin des coefficients", "The path of the coefficients") },
    { id: "geometry", name: geometryTitle },
  ] as const;
  const legend: [string, ReactNode][] = part === "path" ? POWERS.map((k, j) => [SERIES[j], <>x<sup>{k}</sup></>]) : CURVE_LEGEND;

  /** The chart of a challenge: the curve its settings give, or the variables each sample keeps. */
  const challenged = (challenge: PenaltyChallenge, knobs: PenaltyKnobs) => {
    const run = penaltyRun(challenge.id, kind, exponents, knobs);
    if (challenge.id === "selection") {
      return (
        <>
          <p className="hint">{tr("Les deux échantillons viennent de la même relation. Un cercle plein : la variable est gardée.", "Both samples come from the same relationship. A filled circle: the feature is kept.")}</p>
          <Kept one={run.weights} two={otherRun(kind, exponents, knobs).weights} />
        </>
      );
    }
    const sample = dataOf(challenge.id, knobs);
    return (
      <>
        <CurveChart train={sample.train} test={sample.test} model={run.model} weights={run.weights} label={tr(`Points et courbe ajustée par ${name}`, `Points and the curve fitted by ${name}`)} handlers={{}} />
        <div className="legend">{CURVE_LEGEND.map(([color, text], i) => <span key={i}><i style={{ background: color }} /><b>{text}</b></span>)}</div>
      </>
    );
  };

  return (
    <ThreeMoments to={`/${kind === "elastic" ? "elastic-net" : kind}`} title={title} lead={lead}
      manipulate={(toBreak) => (
        <Workbench parts={parts} part={part} onPart={open} onBreak={toBreak} ask={ASK[part]}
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
      breaking={() => (
        <Breaking challenges={challenges} state={broken} onState={setBroken}
          stage={challenged}
          controls={(challenge, knobs, set) => (
            <>
              <Slider question={tr("Quelle force de pénalité (λ) ?", "How strong a penalty (λ)?")} value={knobs.t} output={lambdaText(lambdaFor(exponents, knobs.t))} min={0} max={100} step={0.5}
                ends={[tr("presque aucune", "almost none"), tr("très forte", "very strong")]} onChange={(v) => set({ t: v })} />
              {challenge.offers.includes("drop") && (
                <Choice question={tr("Que faire du point aberrant ?", "What to do with the outlier?")} value={knobs.drop} options={[[false, tr("le garder", "keep it")], [true, tr("le retirer", "remove it")]]} onChange={(drop) => set({ drop })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet retain={retain}
          source={<>{tr("Source : Introduction to Machine Learning, séance 3. Données simulées, calculs en JavaScript dans votre navigateur.", "Source: Introduction to Machine Learning, session 3. Simulated data, computed in JavaScript in your browser.")}{" "}
            <Link to="/ridge-lasso">{tr("Voir Ridge et LASSO sur des données réelles, avec le moteur Python", "See Ridge and LASSO on real data, with the Python engine")}</Link></>}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            {idea}
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <LiveFormula kind={kind} n={data.train.length} trainError={now.train} weights={weights} lambda={lambda} lambdaText={shownLambda} alpha={kind === "lasso" ? 1 : mix} />
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
            <HandCalculation kind={kind} n={data.train.length} lambda={lambda} alpha={kind === "lasso" ? 1 : mix} />
          </section>
        </CourseSheet>
      )} />
  );
}

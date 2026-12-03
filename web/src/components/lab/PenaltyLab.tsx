import { useEffect, useMemo, useRef, useState, type JSX, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  design, fit, makeCurveData, meanSquaredError, POWERS, predict, regularizationPath, truth,
  type Method, type Point,
} from "../../lib/demos/penalized";
import { fr } from "../../lib/format";
import { penaltyReading } from "../../lib/readings";
import { svgPoint } from "../../lib/svg";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { CurveChart, GeometryChart, PathChart } from "./charts";
import { HandCalculation, LiveFormula, type Kind } from "./explain";
import { LabHead } from "./LabHead";
import { PlayBar } from "./PlayBar";
import { ResultCard } from "./ResultCard";
import { CURVE_LEGEND, dataX, dataY, nearestPoint, pathPosition, SERIES, symlog } from "./view";

const SEED = 4;
const MAX_POINTS = 40;
const MIN_POINTS = 4;
const OUTLIER: Point = { x: 0.12, y: -1.75 };
const DEFAULT_ALPHA = 0.5;

export type LabConfig = {
  kind: Kind;
  name: string;
  title: string;
  lead: string;
  geometryTitle: string;
  geometryText: string;
  idea: ReactNode;
  /** λ runs from 10^min (slider left) to 10^max (slider right). */
  exponents: [min: number, max: number];
  start: number;
};

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const keptPowers = (w: number[]) => {
  const kept = POWERS.filter((_, j) => w[j] !== 0);
  return kept.length ? kept.map((k) => (k === 1 ? "x" : `x^${k}`)).join(", ") : "aucune";
};

export function PenaltyLab({ kind, name, title, lead, geometryTitle, geometryText, idea, exponents, start }: LabConfig): JSX.Element {
  useDocumentTitle(`Atlas — ${title}`);

  const [seed, setSeed] = useState(SEED);
  const [data, setData] = useState(() => makeCurveData(SEED));
  const [t, setT] = useState(start);
  const [unpenalized, setUnpenalized] = useState(false);
  const [alpha, setAlpha] = useState(DEFAULT_ALPHA);
  const [tab, setTab] = useState<"curve" | "path">("curve");
  const [selected, setSelected] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [verdict, setVerdict] = useState<string | null>(null);
  const drag = useRef<number | "lambda" | null>(null);

  const mix = kind === "lasso" ? 1 : alpha;
  const method = useMemo<Method>(() => (kind === "ridge" ? { kind: "ridge" } : { kind: "elastic", alpha: mix }), [kind, mix]);
  const lambdas = useMemo(
    () => Array.from({ length: 101 }, (_, i) => 10 ** (exponents[0] + ((exponents[1] - exponents[0]) * i) / 100)),
    [exponents],
  );
  const lambdaAt = (at: number) => 10 ** (exponents[0] + ((exponents[1] - exponents[0]) * at) / 100);
  const lambda = unpenalized ? 0 : lambdaAt(t);
  const lambdaText = lambda === 0 ? "0" : lambda.toExponential(1).replace(".", ",");

  /** Fit and errors for any data and λ; used for the display and the verdicts. */
  const evaluate = (train: Point[], test: Point[], l: number) => {
    const model = design(train, POWERS);
    const weights = fit(model, l, method);
    return {
      model, weights,
      train: meanSquaredError(model, weights, train),
      test: meanSquaredError(model, weights, test),
      max: Math.max(...weights.map(Math.abs)),
    };
  };
  const now = evaluate(data.train, data.test, lambda);

  const path = useMemo(() => regularizationPath(design(data.train, POWERS), method, lambdas), [data.train, method, lambdas]);
  const grid = useMemo(() => {
    const model = design(data.train, POWERS);
    return lambdas.map((l, i) => ({ lambda: l, test: meanSquaredError(model, path[i], data.test) }));
  }, [data, lambdas, path]);
  const zeros = now.weights.filter((v) => v === 0).length;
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

  /** Any manual action stops the animation and retires the last verdict. */
  const interrupt = () => {
    setPlaying(false);
    setVerdict(null);
  };
  const moveTo = (at: number) => {
    interrupt();
    setUnpenalized(false);
    setT(clamp(at, 0, 100));
  };
  const setTrain = (train: Point[]) => setData((d) => ({ ...d, train }));

  const toggle = () => {
    if (!running) {
      if (t >= 99.5) setT(0);
      setUnpenalized(false);
      setVerdict(null);
    }
    setPlaying(!running);
  };
  const reset = () => {
    interrupt();
    setSeed(SEED);
    setData(makeCurveData(SEED));
    setSelected(null);
    setUnpenalized(false);
    setAlpha(DEFAULT_ALPHA);
    setT(start);
  };
  const resample = () => {
    interrupt();
    setSeed(seed + 1);
    setData(makeCurveData(seed + 1));
  };
  const addPoint = () => {
    interrupt();
    if (data.train.length >= MAX_POINTS) return;
    const x = -0.95 + 1.9 * Math.random();
    setTrain([...data.train, { x, y: truth(x) }]);
  };

  const breakWith = (scenario: "none" | "max" | "outlier" | "selection") => {
    setPlaying(false);
    setTab("curve");
    if (scenario === "outlier") {
      const train = [...data.train, OUTLIER];
      const after = evaluate(train, data.test, lambda);
      setTrain(train);
      setVerdict(
        `Un point aberrant ajouté : à x = 0,12, la prédiction passe de ${fr(predict(now.model, now.weights, OUTLIER.x), 2)} à ${fr(predict(after.model, after.weights, OUTLIER.x), 2)}. Montez λ et comparez. Double-cliquez sur le point pour le retirer.`,
      );
    } else if (scenario === "selection") {
      const next = makeCurveData(seed + 1);
      const after = evaluate(next.train, next.test, lambda);
      setSeed(seed + 1);
      setData(next);
      setVerdict(
        `Même relation, nouvel échantillon, même λ. Variables gardées avant : ${keptPowers(now.weights)}. Après : ${keptPowers(after.weights)}.`,
      );
    } else {
      const at = scenario === "none" ? 0 : 100;
      const after = evaluate(data.train, data.test, scenario === "none" ? 0 : lambdaAt(100));
      setUnpenalized(scenario === "none");
      setT(at);
      const errors = `Erreur d'entraînement ${fr(after.train)}, erreur test ${fr(after.test)} (avant : ${fr(now.test)}).`;
      if (scenario === "none") {
        setVerdict(
          `Sans pénalité, le plus grand coefficient vaut ${fr(after.max, 1)}. ${errors} ${
            after.test > now.test ? "Le modèle colle mieux aux points d'entraînement et se trompe plus sur les nouveaux." : "Sur ce tirage, l'erreur test n'augmente pas."
          }`,
        );
      } else if (after.max === 0) {
        setVerdict(`Tous les coefficients sont nuls : le modèle prédit la moyenne quel que soit x. ${errors}`);
      } else {
        setVerdict(`Les coefficients sont écrasés (le plus grand vaut ${fr(after.max)}) et la courbe s'aplatit. ${errors}`);
      }
    }
  };

  const dragTo = (event: PointerEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(event.currentTarget, event);
    if (drag.current === "lambda") return moveTo(pathPosition(px));
    if (drag.current === null) return;
    const index = drag.current;
    setVerdict(null);
    setData((d) => {
      const train = [...d.train];
      train[index] = { x: clamp(dataX(px), -1, 1), y: clamp(dataY(py), -2, 2) };
      return { ...d, train };
    });
  };
  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      interrupt();
      event.currentTarget.setPointerCapture(event.pointerId);
      if (tab === "path") drag.current = "lambda";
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
      if (tab !== "curve" || data.train.length <= MIN_POINTS) return;
      const hit = nearestPoint(data.train, ...svgPoint(event.currentTarget, event));
      if (hit >= 0) setTrain(data.train.filter((_, i) => i !== hit));
    },
  };

  const legend: [string, ReactNode][] =
    tab === "curve" ? CURVE_LEGEND : POWERS.map((k, j) => [SERIES[j], <>x<sup>{k}</sup></>]);

  return (
    <>
      <LabHead to={`/${kind === "elastic" ? "elastic-net" : kind}`} title={title} lead={lead} />

      <div className="lab">
        <section className="stage panel" aria-label="Graphique">
          <div className="stage-top">
            <div className="seg" role="tablist" aria-label="Graphique affiché">
              <button type="button" role="tab" aria-selected={tab === "curve"} onClick={() => setTab("curve")}>La courbe ajustée</button>
              <button type="button" role="tab" aria-selected={tab === "path"} onClick={() => setTab("path")}>Le chemin des coefficients</button>
            </div>
            <p className="hint">
              {tab === "curve"
                ? "Glissez un point. Cliquez dans le vide pour en ajouter, double-cliquez pour le retirer."
                : "Glissez sur le graphique pour régler λ. Échelle verticale logarithmique."}
            </p>
          </div>
          {tab === "curve" ? (
            <CurveChart train={data.train} test={data.test} model={now.model} weights={now.weights}
              label={`Points et courbe ajustée par ${name}`} handlers={handlers} />
          ) : (
            <PathChart lambdas={lambdas} path={path} t={t} current={now.weights} selected={selected}
              label={`Coefficients de ${name} en fonction de λ`} handlers={handlers} />
          )}
          <div className="legend">
            {legend.map(([color, text], i) => <span key={i}><i style={{ background: color }} /><b>{text}</b></span>)}
          </div>

          <PlayBar playing={running} onToggle={toggle} onBack={() => moveTo(t - 2)} onForward={() => moveTo(t + 2)}
            onReset={reset} speed={speed} onSpeed={setSpeed} label={`étape ${Math.round(t / 2)} / 50`} />

          <h3>Les coefficients, maintenant</h3>
          <p className="muted small-text">Cliquez sur une ligne pour suivre ce coefficient dans le chemin.</p>
          <div className="bars">
            {POWERS.map((k, j) => {
              const value = now.weights[j];
              const share = Math.min(1, Math.abs(symlog(value)) / barScale) * 50;
              return (
                <button key={k} type="button" aria-pressed={selected === j}
                  onClick={() => {
                    setSelected(selected === j ? null : j);
                    if (selected !== j) setTab("path");
                  }}>
                  <span>x<sup>{k}</sup></span>
                  <span className="track"><i style={{ background: SERIES[j], width: `${share}%`, left: `${value >= 0 ? 50 : 50 - share}%` }} /></span>
                  <span className={value === 0 ? "value muted" : "value"}>{value === 0 ? "0" : fr(value, 2)}</span>
                </button>
              );
            })}
          </div>
        </section>

        <aside className="controls side-stack" aria-label="Réglages">
          <div className="panel">
            <label className="slider">
              <span className="slider-label"><span>Quelle force de pénalité (λ) ?</span><output>{lambdaText}</output></span>
              <input type="range" min={0} max={100} step={0.5} value={t} onChange={(e) => moveTo(Number(e.target.value))}
                aria-label="Quelle force de pénalité (λ) ?" aria-valuetext={`lambda ${lambdaText}`} />
              <span className="ends"><span>presque aucune</span><span>très forte</span></span>
            </label>
            {kind === "elastic" && (
              <label className="slider">
                <span className="slider-label"><span>Quelle part pour L1 (α) ?</span><output>{fr(alpha, 2)}</output></span>
                <input type="range" min={0} max={1} step={0.05} value={alpha} aria-label="Quelle part pour L1 (α) ?"
                  onChange={(e) => { interrupt(); setAlpha(Number(e.target.value)); }} />
                <span className="ends"><span>Ridge</span><span>LASSO</span></span>
              </label>
            )}

            <div className="row control-block">
              <button type="button" className="btn small" onClick={resample}>Nouveau tirage</button>
              <button type="button" className="btn small" onClick={addPoint}>Ajouter un point</button>
            </div>
          </div>

          <ResultCard headline={["Erreur test", fr(now.test)]} reading={penaltyReading(lambda, now.test, zeros, now.weights.length, grid)}
            figures={[
              ["Erreur entraînement", fr(now.train), "train"],
              ["Plus grand coefficient", fr(now.max, 2)],
              ["Coefficients nuls", `${zeros} / ${now.weights.length}`],
            ]} />

          <div className="panel">
            <h3>{geometryTitle}</h3>
            <p className="muted small-text">{geometryText}</p>
            <GeometryChart train={data.train} lambda={lambda} method={method} name={name} />
          </div>

          <div className="panel">
            <h3>Casse le modèle</h3>
            <div className="breaks">
              <button type="button" className="btn primary" onClick={() => breakWith("none")}>Retirer la pénalité</button>
              <button type="button" className="btn" onClick={() => breakWith("max")}>Pénaliser à fond</button>
              <button type="button" className="btn" onClick={() => breakWith("outlier")}>Ajouter un point aberrant</button>
              {kind !== "ridge" && <button type="button" className="btn" onClick={() => breakWith("selection")}>Mettre la sélection à l'épreuve</button>}
            </div>
            {verdict && <p className="verdict" role="status">{verdict}</p>}
          </div>
        </aside>
      </div>

      <div className="explain">
        <section>
          <h2>L'idée en mots simples</h2>
          {idea}
        </section>
        <section>
          <h2>La formule, en direct</h2>
          <LiveFormula kind={kind} n={data.train.length} trainError={now.train} weights={now.weights} lambda={lambda} lambdaText={lambdaText} alpha={mix} />
        </section>
        <section>
          <h2>Refaire le calcul à la main</h2>
          <HandCalculation kind={kind} n={data.train.length} lambda={lambda} alpha={mix} />
        </section>
        <p className="source">
          Source : Introduction to Machine Learning, séance 3. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
          <Link to="/ridge-lasso">Voir Ridge et LASSO sur des données réelles, avec le moteur Python</Link>
        </p>
      </div>
    </>
  );
}

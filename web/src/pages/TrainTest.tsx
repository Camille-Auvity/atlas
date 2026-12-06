import { useMemo, useRef, useState, type JSX, type PointerEvent, type SVGProps } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { ErrorBars } from "../components/lab/ErrorBars";
import { PlayBar } from "../components/lab/PlayBar";
import { Diamond, Plot } from "../components/lab/Plot";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, BG, CORAL, cx, cy, dataX, dataY, MINT, nearestPoint, SKY, TEXT, curve } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { evaluate, everySplit, SPLIT, SPLIT_CHALLENGES, splitRun, type SplitChallenge, type SplitKnobs, type SplitMode } from "../lib/challenges/foundations";
import { makeSample, randomSplit, chronologicalSplit } from "../lib/demos/foundations";
import { truth, type Point } from "../lib/demos/penalized";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { testReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const { seed: SEED, n: N, noise: NOISE, splits: SPLITS } = SPLIT;
const PARTS = [{ id: "judge", name: tr("Juger sur du neuf", "Judge on new data") }, { id: "splits", name: tr("Le hasard du découpage", "The luck of the split") }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  judge: tr("Montez le degré et regardez les deux erreurs. Cliquez un point pour le changer de camp, glissez-le pour le déplacer.", "Raise the degree and watch the two errors. Click a point to move it to the other side, drag it to move it."),
  splits: tr("Mêmes données, même modèle : seuls changent les points tirés pour le test. Appuyez sur Lecture.", "Same data, same model: only the points drawn for the test change. Press Play."),
};

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const split = (points: Point[], mode: SplitMode, held: number, seed: number) =>
  mode === "chrono" ? chronologicalSplit(points, held) : randomSplit(points.length, held, seed);

/** The two sets of points, the fitted curve and the errors made on the test points. */
function Split({ points, mask, f, time, leak = false, handlers }: {
  points: Point[]; mask: boolean[]; f: (x: number) => number; time: boolean; leak?: boolean; handlers?: SVGProps<SVGSVGElement>;
}): JSX.Element {
  const test = points.filter((_, i) => mask[i]);
  const train = points.filter((_, i) => !mask[i]);
  return (
    <>
      <Plot label={tr("Points d'entraînement et de test avec la courbe ajustée", "Training and test points with the fitted curve")} handlers={handlers} xName={time ? tr("temps", "time") : undefined}>
        <polyline points={curve(truth)} fill="none" stroke={MINT} strokeWidth={2} strokeDasharray="6 6" opacity={0.8} />
        {!leak && test.map((p, i) => (
          <line key={i} x1={cx(p.x)} x2={cx(p.x)} y1={cy(p.y)} y2={Math.max(-999, Math.min(999, cy(f(p.x))))} stroke={AMBER} strokeWidth={1.5} />
        ))}
        <polyline points={curve(f)} fill="none" stroke={CORAL} strokeWidth={3.5} strokeLinejoin="round" />
        {train.map((p, i) => <circle key={i} cx={cx(p.x)} cy={cy(p.y)} r={7} fill={SKY} stroke={BG} strokeWidth={2} cursor={handlers ? "pointer" : undefined} />)}
        {test.map((p, i) => (
          <g key={i} cursor={handlers ? "pointer" : undefined} opacity={leak ? 0.3 : 1}><Diamond p={p} color={AMBER} stroke={BG} /></g>
        ))}
      </Plot>
      <div className="legend">
        <span><i style={{ background: SKY }} /><b>{tr("entraînement (ronds)", "training (circles)")}</b></span>
        <span><i style={{ background: AMBER }} /><b>{tr("test (losanges)", "test (diamonds)")}</b></span>
        <span><i style={{ background: CORAL }} /><b>{tr("modèle ajusté", "fitted model")}</b></span>
        <span><i style={{ background: MINT }} /><b>{tr("vraie relation", "true relationship")}</b></span>
      </div>
    </>
  );
}

/** The chart of a challenge: the split it measures, or the test error of every split. */
function Challenged({ challenge, knobs }: { challenge: SplitChallenge; knobs: SplitKnobs }): JSX.Element {
  if (challenge.view === "errors") {
    const errors = everySplit(knobs.degree, knobs.held);
    return (
      <>
        <p className="hint">{tr(`Une barre par découpage, avec ${knobs.held} points de test.`, `One bar per split, with ${knobs.held} test points.`)}</p>
        <ErrorBars slots={SPLITS} values={errors} current={-1} mean={errors.reduce((s, v) => s + v, 0) / SPLITS} label={tr("Erreur de test de chaque découpage", "Test error of each split")} />
      </>
    );
  }
  const run = splitRun(knobs);
  return <Split points={run.points} mask={run.mask} f={run.f} time={challenge.id === "time"} leak={knobs.leak} />;
}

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
      if (!grip.moved && Math.hypot(px - grip.x, py - grip.y) < 4) return;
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

  const m = now.test.length;
  const shownRows = now.test.slice(0, 4);

  const degreeSlider = (
    <Slider question={tr("Quel degré pour la courbe ?", "What degree for the curve?")} value={degree} min={1} max={12} ends={tr(["rigide", "souple"], ["rigid", "flexible"])}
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
    <ThreeMoments to="/train-test" title="Train / test"
      lead={tr("Un modèle se juge sur des données qu'il n'a jamais vues. Choisissez les points mis de côté et regardez la note changer.", "A model is judged on data it has never seen. Choose the points set aside and watch the score change.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toBreak} ask={ASK[part]} result={result}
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
              <Slider question={tr("Combien de points mis de côté ?", "How many points set aside?")} value={held} output={`${held} / ${N}`} min={2} max={24} ends={tr(["peu", "beaucoup"], ["few", "many"])}
                onChange={(v) => choose(() => setHeld(v))} />
              <Choice question={tr("Comment découper ?", "How to split?")} value={manual ? null : mode} options={[["random", tr("Aléatoire", "Random")], ["chrono", tr("Chronologique", "Chronological")]]}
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
      breaking={() => (
        <Breaking challenges={SPLIT_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("leak") && (
                <Choice question={tr("Sur quels points mesurer ?", "On which points to measure?")} value={knobs.leak} options={[[true, tr("d’entraînement", "training")], [false, tr("mis de côté", "set aside")]]} onChange={(leak) => set({ leak })} />
              )}
              {challenge.offers.includes("held") && (
                <Slider question={tr("Combien de points mis de côté ?", "How many points set aside?")} value={knobs.held} output={`${knobs.held} / ${N}`} min={2} max={24} ends={tr(["peu", "beaucoup"], ["few", "many"])} onChange={(v) => set({ held: v })} />
              )}
              {challenge.offers.includes("degree") && (
                <Slider question={tr("Quel degré pour la courbe ?", "What degree for the curve?")} value={knobs.degree} min={1} max={12} ends={tr(["rigide", "souple"], ["rigid", "flexible"])} onChange={(v) => set({ degree: v })} />
              )}
              {challenge.offers.includes("mode") && (
                <Choice question={tr("Comment découper ?", "How to split?")} value={knobs.mode} options={[["random", tr("Aléatoire", "Random")], ["chrono", tr("Chronologique", "Chronological")]]} onChange={(v) => set({ mode: v })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "L’erreur d’entraînement est optimiste : le modèle a été choisi pour la rendre petite.",
            "Un point de test ne doit avoir servi à rien : ni à ajuster, ni à choisir.",
            "Avec peu de points de test, la mesure elle-même est instable.",
            "Sur une série temporelle, le test vient après l’entraînement.",
          ], [
            "The training error is optimistic: the model was chosen to make it small.",
            "A test point must have served for nothing: neither to fit nor to choose.",
            "With few test points, the measurement itself is unstable.",
            "On a time series, the test comes after the training.",
          ])}
          source={<>{tr("Source : Introduction to Machine Learning, séance 1. Données simulées, calculs en JavaScript dans votre navigateur.", "Source: Introduction to Machine Learning, session 1. Simulated data, computed in JavaScript in your browser.")}{" "}
            <Link to="/pipeline">{tr("Lire aussi le cours sur le pipeline ML complet", "Also read the course on the full ML pipeline")}</Link></>}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Le modèle a été choisi précisément pour faire peu d'erreurs sur ses points d'entraînement. Cette erreur-là est donc trop optimiste, et d'autant plus que le modèle est souple.", "The model was chosen precisely to make few errors on its training points. That error is therefore too optimistic, and all the more so the more flexible the model.")}</p>
            <p>{tr("On met des points de côté avant tout calcul. Leur erreur estime ce que le modèle fera sur du neuf, à trois conditions : ces points viennent de la même loi, ils sont indépendants, et rien d'eux n'a servi à construire le modèle.", "You set points aside before any computation. Their error estimates what the model will do on new data, under three conditions: these points come from the same distribution, they are independent, and nothing from them was used to build the model.")}</p>
            <p>{tr("Si l'on se sert du test pour choisir le degré, il devient un jeu de validation : il faut alors un troisième bloc, touché une seule fois à la fin. Et avec une série temporelle, le test doit venir après l'entraînement.", "If you use the test set to choose the degree, it becomes a validation set: you then need a third block, touched only once at the end. And with a time series, the test must come after the training.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>(1/m) Σ (y<sub>j</sub> − f̂(x<sub>j</sub>))<sup>2</sup></>} name={tr(`erreur test, m = ${m}`, `test error, m = ${m}`)} value={num(now.testError)} color="var(--amber)" />
              <span>=</span>
              <Term expr={<>R̂<sub>n</sub>(f̂)</>} name={tr("erreur entraînement", "training error")} value={num(now.trainError)} color="var(--sky)" />
              <span>+</span>
              <Term expr={tr("écart", "generalization")} name={tr("de généralisation", "gap")} value={num(now.gap)} color={TEXT} />
            </div>
            <p className="muted small-text">
              {tr(<>L'erreur test est une moyenne sur m points : son erreur type vaut l'écart type des pertes divisé par √m, ici {num(now.se)}. Peu de points de test, mesure floue.</>, <>The test error is an average over m points: its standard error is the standard deviation of the losses divided by √m, here {num(now.se)}. Few test points, a blurry measurement.</>)}
            </p>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
            <p>{tr("Voici les points de test du découpage laissé dans « Manipuler ». Pour chacun, on soustrait la prédiction à la valeur observée, puis on met au carré.", "Here are the test points of the split left in “Play”. For each one, you subtract the prediction from the observed value, then square it.")}</p>
            <div className="panel hand">
              <table>
                <thead><tr><th scope="col">x</th><th scope="col">{tr("y observé", "observed y")}</th><th scope="col">f̂(x)</th><th scope="col">(y − f̂(x))²</th></tr></thead>
                <tbody>
                  {shownRows.map((p, i) => (
                    <tr key={i}><td>{num(p.x, 2)}</td><td>{num(p.y, 2)}</td><td>{num(now.f(p.x), 2)}</td><td>{num((p.y - now.f(p.x)) ** 2)}</td></tr>
                  ))}
                  {m > shownRows.length && <tr><td colSpan={4}>{tr(`… et ${m - shownRows.length} autres points, calculés de la même façon`, `… and ${m - shownRows.length} more points, computed the same way`)}</td></tr>}
                  <tr><th scope="row" colSpan={3}>{tr(`Somme des ${m} carrés, divisée par ${m}`, `Sum of the ${m} squares, divided by ${m}`)}</th><td>{num(now.testError * m)} / {m} = {num(now.testError)}</td></tr>
                </tbody>
              </table>
            </div>
          </section>
        </CourseSheet>
      )} />
  );
}

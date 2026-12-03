import { useMemo, useRef, useState, type JSX, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { ErrorBars } from "../components/lab/ErrorBars";
import { LabHead } from "../components/lab/LabHead";
import { PlayBar } from "../components/lab/PlayBar";
import { Diamond, Plot } from "../components/lab/Plot";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { useStepper } from "../components/lab/useStepper";
import { AMBER, BG, CORAL, cx, cy, dataX, dataY, MINT, nearestPoint, SKY, TEXT, curve } from "../components/lab/view";
import { chronologicalSplit, fitPolynomial, losses, makeSample, meanLoss, randomSplit, standardError } from "../lib/demos/foundations";
import { truth, type Point } from "../lib/demos/penalized";
import { fr } from "../lib/format";
import { testReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const SEED = 6;
const N = 40;
const NOISE = 0.27;
const SPLITS = 50;
const DEFAULT_DEGREE = 5;
const DEFAULT_HELD = 12;

type Mode = "random" | "chrono" | "leak";

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const split = (points: Point[], mode: Mode, held: number, seed: number) =>
  mode === "chrono" ? chronologicalSplit(points, held) : randomSplit(points.length, held, seed);

/** Fits on the training side of a split and measures both sides. */
function evaluate(points: Point[], held: boolean[], degree: number, leak: boolean) {
  const train = points.filter((_, i) => !held[i]);
  const test = leak ? train : points.filter((_, i) => held[i]);
  const f = fitPolynomial(train, degree);
  const testLosses = losses(f, test);
  const trainError = meanLoss(f, train);
  const testError = meanLoss(f, test);
  return { f, train, test, trainError, testError, gap: testError - trainError, se: standardError(testLosses) };
}

export default function TrainTest(): JSX.Element {
  useDocumentTitle("Atlas — Train / test");

  const [data, setData] = useState(() => ({ seed: SEED, points: makeSample(SEED, N, NOISE) }));
  const [degree, setDegree] = useState(DEFAULT_DEGREE);
  const [held, setHeld] = useState(DEFAULT_HELD);
  const [mode, setMode] = useState<Mode>("random");
  const [manual, setManual] = useState<boolean[] | null>(null);
  const [verdict, setVerdict] = useState<string | null>(null);
  const stepper = useStepper(1, SPLITS, 700);
  const drag = useRef<{ index: number; x: number; y: number; moved: boolean } | null>(null);
  const { points } = data;

  const mask = useMemo(() => manual ?? split(points, mode, held, stepper.step), [manual, points, mode, held, stepper.step]);
  const now = useMemo(() => evaluate(points, mask, degree, mode === "leak"), [points, mask, degree, mode]);

  // Test error of every random split tried so far.
  const history = useMemo(
    () => Array.from({ length: SPLITS }, (_, i) => evaluate(points, randomSplit(points.length, held, i + 1), degree, false).testError),
    [points, held, degree],
  );
  const tried = history.slice(0, stepper.step);
  const triedMean = tried.reduce((s, v) => s + v, 0) / tried.length;

  const interrupt = () => {
    stepper.stop();
    setVerdict(null);
  };
  const choose = (change: () => void) => {
    interrupt();
    setManual(null);
    change();
  };
  const goTo = (step: number) =>
    choose(() => {
      setMode("random");
      stepper.go(step);
    });
  const toggle = () => {
    setVerdict(null);
    setManual(null);
    setMode("random");
    stepper.toggle();
  };
  const reset = () =>
    choose(() => {
      setData({ seed: SEED, points: makeSample(SEED, N, NOISE) });
      setDegree(DEFAULT_DEGREE);
      setHeld(DEFAULT_HELD);
      setMode("random");
      stepper.go(1);
    });

  const breakWith = (scenario: "leak" | "tiny" | "time" | "complex") => {
    stepper.stop();
    setManual(null);
    const random = evaluate(points, randomSplit(points.length, held, stepper.step), degree, false);
    if (scenario === "leak") {
      setMode("leak");
      const leaked = evaluate(points, randomSplit(points.length, held, stepper.step), degree, true);
      setVerdict(
        `Test mesuré sur les points d'entraînement : l'« erreur de test » passe de ${fr(random.testError)} à ${fr(leaked.testError)}. Elle mesure ce que le modèle a mémorisé, pas ce qu'il fera sur du neuf.`,
      );
    } else if (scenario === "tiny") {
      setMode("random");
      setHeld(2);
      const errors = Array.from({ length: SPLITS }, (_, i) => evaluate(points, randomSplit(points.length, 2, i + 1), degree, false).testError);
      setVerdict(
        `Avec 2 points de test, sur ${SPLITS} découpages, l'erreur va de ${fr(Math.min(...errors))} à ${fr(Math.max(...errors))}. Le modèle n'a presque pas changé : c'est la mesure qui est instable. Appuyez sur Lecture pour le voir.`,
      );
    } else if (scenario === "time") {
      setMode("chrono");
      const later = evaluate(points, chronologicalSplit(points, held), degree, false);
      setVerdict(
        `Lisez x comme le temps. Découpage aléatoire : erreur test ${fr(random.testError)}. Découpage chronologique : ${fr(later.testError)}. ${
          later.testError > random.testError
            ? "Le découpage aléatoire laissait le modèle interpoler ; ici il doit prédire une période qu'il n'a jamais vue."
            : "Sur ce réglage, prédire la suite n'est pas plus difficile qu'interpoler."
        }`,
      );
    } else {
      setMode("random");
      setDegree(12);
      const flexible = evaluate(points, randomSplit(points.length, held, stepper.step), 12, false);
      setVerdict(
        `Degré 12 : l'erreur d'entraînement passe de ${fr(random.trainError)} à ${fr(flexible.trainError)}, l'erreur test de ${fr(random.testError)} à ${fr(flexible.testError)}.`,
      );
    }
  };

  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      interrupt();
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
      if (mode === "leak") setMode("random");
    },
  };

  const testPoints = points.filter((_, i) => mask[i]);
  const trainPoints = points.filter((_, i) => !mask[i]);
  const m = now.test.length;
  const shownRows = now.test.slice(0, 4);

  return (
    <>
      <LabHead to="/train-test" title="Train / test"
        lead="Un modèle se juge sur des données qu'il n'a jamais vues. Choisissez les points mis de côté et regardez la note changer." />

      <div className="lab">
        <section className="stage panel" aria-label="Graphique">
          <div className="stage-top">
            <p className="hint">Cliquez un point pour le changer de camp, glissez-le pour le déplacer. Les traits orange sont les erreurs de test.</p>
          </div>
          <Plot label="Points d'entraînement et de test avec la courbe ajustée" handlers={handlers} xName={mode === "chrono" ? "temps" : undefined}>
            <polyline points={curve(truth)} fill="none" stroke={MINT} strokeWidth={2} strokeDasharray="6 6" opacity={0.8} />
            {mode !== "leak" && testPoints.map((p, i) => (
              <line key={i} x1={cx(p.x)} x2={cx(p.x)} y1={cy(p.y)} y2={Math.max(-999, Math.min(999, cy(now.f(p.x))))} stroke={AMBER} strokeWidth={1.5} />
            ))}
            <polyline points={curve(now.f)} fill="none" stroke={CORAL} strokeWidth={3.5} strokeLinejoin="round" />
            {trainPoints.map((p, i) => <circle key={i} cx={cx(p.x)} cy={cy(p.y)} r={7} fill={SKY} stroke={BG} strokeWidth={2} cursor="pointer" />)}
            {testPoints.map((p, i) => (
              <g key={i} cursor="pointer" opacity={mode === "leak" ? 0.3 : 1}><Diamond p={p} color={AMBER} stroke={BG} /></g>
            ))}
          </Plot>
          <div className="legend">
            <span><i style={{ background: SKY }} /><b>entraînement (ronds)</b></span>
            <span><i style={{ background: AMBER }} /><b>test (losanges)</b></span>
            <span><i style={{ background: CORAL }} /><b>modèle ajusté</b></span>
            <span><i style={{ background: MINT }} /><b>vraie relation</b></span>
          </div>

          <PlayBar playing={stepper.running} onToggle={toggle} onBack={() => goTo(stepper.step - 1)} onForward={() => goTo(stepper.step + 1)}
            onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed} label={`découpage ${stepper.step} / ${SPLITS}`} />

          <h3>L'erreur de test, découpage après découpage</h3>
          <p className="muted small-text">Mêmes données, même modèle : seuls changent les {held} points tirés pour le test. Cliquez une barre pour y revenir.</p>
          <ErrorBars slots={SPLITS} values={tried} current={mode === "random" && !manual ? stepper.step - 1 : -1} mean={triedMean}
            label="Erreur de test de chaque découpage essayé" onSelect={(i) => goTo(i + 1)} />
        </section>

        <aside className="controls side-stack" aria-label="Réglages">
          <div className="panel">
            <label className="slider">
              <span className="slider-label"><span>Quel degré pour la courbe ?</span><output>{degree}</output></span>
              <input type="range" min={1} max={12} step={1} value={degree} aria-label="Quel degré pour la courbe ?"
                onChange={(e) => { interrupt(); setDegree(Number(e.target.value)); }} />
              <span className="ends"><span>rigide</span><span>souple</span></span>
            </label>
            <label className="slider">
              <span className="slider-label"><span>Combien de points mis de côté ?</span><output>{held} / {N}</output></span>
              <input type="range" min={2} max={24} step={1} value={held} aria-label="Combien de points mis de côté ?"
                onChange={(e) => choose(() => setHeld(Number(e.target.value)))} />
              <span className="ends"><span>peu</span><span>beaucoup</span></span>
            </label>
            <div className="control-block">
              <span className="slider-label">Comment découper ?</span>
              <div className="seg" role="group" aria-label="Comment découper ?">
                <button type="button" aria-pressed={mode === "random" && !manual} onClick={() => choose(() => setMode("random"))}>Aléatoire</button>
                <button type="button" aria-pressed={mode === "chrono" && !manual} onClick={() => choose(() => setMode("chrono"))}>Chronologique</button>
              </div>
              {manual && <p className="muted small-text">Découpage composé à la main.</p>}
            </div>

            <div className="row control-block">
              <button type="button" className="btn small"
                onClick={() => choose(() => setData({ seed: data.seed + 1, points: makeSample(data.seed + 1, N, NOISE) }))}>Nouveau tirage</button>
            </div>
          </div>

          <ResultCard headline={["Erreur test", fr(now.testError)]} reading={testReading(now.gap, now.se, mode === "leak")}
            figures={[
              ["Erreur entraînement", fr(now.trainError), "train"],
              ["Écart de généralisation", fr(now.gap)],
              ["Incertitude (± 1,96 e.t.)", `± ${fr(1.96 * now.se)}`],
            ]} />

          <div className="panel">
            <h3>Casse le modèle</h3>
            <div className="breaks">
              <button type="button" className="btn primary" onClick={() => breakWith("leak")}>Tester sur l'entraînement</button>
              <button type="button" className="btn" onClick={() => breakWith("tiny")}>Garder 2 points de test</button>
              <button type="button" className="btn" onClick={() => breakWith("time")}>Découper dans le temps</button>
              <button type="button" className="btn" onClick={() => breakWith("complex")}>Passer au degré 12</button>
            </div>
            {verdict && <p className="verdict" role="status">{verdict}</p>}
          </div>
        </aside>
      </div>

      <div className="explain">
        <section>
          <h2>L'idée en mots simples</h2>
          <p>Le modèle a été choisi précisément pour faire peu d'erreurs sur ses points d'entraînement. Cette erreur-là est donc trop optimiste, et d'autant plus que le modèle est souple.</p>
          <p>On met des points de côté avant tout calcul. Leur erreur estime ce que le modèle fera sur du neuf, à trois conditions : ces points viennent de la même loi, ils sont indépendants, et rien d'eux n'a servi à construire le modèle.</p>
          <p>Si l'on se sert du test pour choisir le degré, il devient un jeu de validation : il faut alors un troisième bloc, touché une seule fois à la fin. Et avec une série temporelle, le test doit venir après l'entraînement.</p>
        </section>
        <section>
          <h2>La formule, en direct</h2>
          <div className="formula panel">
            <Term expr={<>(1/m) Σ (y<sub>j</sub> − f̂(x<sub>j</sub>))<sup>2</sup></>} name={`erreur test, m = ${m}`} value={fr(now.testError)} color="var(--amber)" />
            <span>=</span>
            <Term expr={<>R̂<sub>n</sub>(f̂)</>} name="erreur entraînement" value={fr(now.trainError)} color="var(--sky)" />
            <span>+</span>
            <Term expr="écart" name="de généralisation" value={fr(now.gap)} color={TEXT} />
          </div>
          <p className="muted small-text">
            L'erreur test est une moyenne sur m points : son erreur type vaut l'écart type des pertes divisé par √m, ici {fr(now.se)}. Peu de points de test, mesure floue.
          </p>
        </section>
        <section>
          <h2>Refaire le calcul à la main</h2>
          <p>Voici vos points de test. Pour chacun, on soustrait la prédiction à la valeur observée, puis on met au carré.</p>
          <div className="panel hand">
            <table>
              <thead><tr><th scope="col">x</th><th scope="col">y observé</th><th scope="col">f̂(x)</th><th scope="col">(y − f̂(x))²</th></tr></thead>
              <tbody>
                {shownRows.map((p, i) => (
                  <tr key={i}><td>{fr(p.x, 2)}</td><td>{fr(p.y, 2)}</td><td>{fr(now.f(p.x), 2)}</td><td>{fr((p.y - now.f(p.x)) ** 2)}</td></tr>
                ))}
                {m > shownRows.length && <tr><td colSpan={4}>… et {m - shownRows.length} autres points, calculés de la même façon</td></tr>}
                <tr><th scope="row" colSpan={3}>Somme des {m} carrés, divisée par {m}</th><td>{fr(now.testError * m)} / {m} = {fr(now.testError)}</td></tr>
              </tbody>
            </table>
          </div>
        </section>
        <p className="source">
          Source : Introduction to Machine Learning, séance 1. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
          <Link to="/pipeline">Lire aussi le cours sur le pipeline ML complet</Link>
        </p>
      </div>
    </>
  );
}

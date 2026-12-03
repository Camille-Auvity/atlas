import { useMemo, useRef, useState, type JSX, type PointerEvent, type SVGProps } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { ErrorBars } from "../components/lab/ErrorBars";
import { PlayBar } from "../components/lab/PlayBar";
import { Diamond, Plot } from "../components/lab/Plot";
import { ResultCard } from "../components/lab/ResultCard";
import { SemiLog } from "../components/lab/SemiLog";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, BG, CORAL, cx, cy, dataX, dataY, MINT, MUTED, nearestPoint, SKY, TEXT, curve } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  curveByDegree, DEGREES, everyMixing, FOLD_CHALLENGES, foldCurve, foldRun, FOLDS, MIXINGS, score,
  type FoldChallenge, type FoldChoice, type FoldKnobs,
} from "../lib/challenges/foundations";
import { fitPolynomial, makeSample, meanLoss, oneStandardError } from "../lib/demos/foundations";
import { truth, type Point } from "../lib/demos/penalized";
import { fr } from "../lib/format";
import { foldsReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const { seed: SEED, n: N, noise: NOISE } = FOLDS;
const PARTS = [{ id: "folds", name: "Bloc après bloc" }, { id: "degree", name: "Choisir le degré" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  folds: "Appuyez sur Lecture : chaque bloc passe en examen pendant que le modèle apprend sur les autres.",
  degree: "Une erreur de validation par degré. Cherchez le plus simple dont le score reste proche du meilleur.",
};
const MODES: [FoldChoice, string][] = [["shuffled", "Mélangés"], ["blocked", "Contigus"], ["expanding", "Fenêtre croissante"]];

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
type Fold = ReturnType<typeof score>["folds"][number];

/** One round: the block in examination, the model learned on the others, and the role of every point. */
function Folding({ points, fold, mode, degree, handlers, timeline }: {
  points: Point[]; fold: Fold; mode: FoldChoice; degree: number; handlers?: SVGProps<SVGSVGElement>; timeline: boolean;
}): JSX.Element {
  const roles = points.map((p, i) => ({ p, i, role: fold.valid.includes(i) ? "valid" : fold.train.includes(i) ? "train" : "unused" }));
  const ordered = [...roles].sort((a, b) => a.p.x - b.p.x);
  const grab = handlers ? "grab" : undefined;
  return (
    <>
      <Plot label="Bloc de validation et modèle appris sur les autres blocs" handlers={handlers} xName={mode === "shuffled" ? undefined : "temps"}>
        <polyline points={curve(truth)} fill="none" stroke={MINT} strokeWidth={2} strokeDasharray="6 6" opacity={0.8} />
        {fold.model && roles.filter((r) => r.role === "valid").map(({ p, i }) => (
          <line key={i} x1={cx(p.x)} x2={cx(p.x)} y1={cy(p.y)} y2={Math.max(-999, Math.min(999, cy(fold.model!(p.x))))} stroke={AMBER} strokeWidth={1.5} />
        ))}
        {fold.model && <polyline points={curve(fold.model)} fill="none" stroke={CORAL} strokeWidth={3.5} strokeLinejoin="round" />}
        {roles.map(({ p, i, role }) =>
          role === "valid" ? <g key={i} cursor={grab}><Diamond p={p} color={AMBER} stroke={BG} /></g>
            : <circle key={i} cx={cx(p.x)} cy={cy(p.y)} r={7} fill={role === "train" ? SKY : BG} stroke={role === "train" ? BG : MUTED} strokeWidth={2} cursor={grab} />,
        )}
      </Plot>
      <div className="legend">
        <span><i style={{ background: SKY }} /><b>apprend (ronds pleins)</b></span>
        <span><i style={{ background: AMBER }} /><b>validation (losanges)</b></span>
        {mode === "expanding" && <span><i style={{ background: MUTED }} /><b>pas encore utilisé (ronds vides)</b></span>}
        <span><i style={{ background: CORAL }} /><b>modèle de ce tour</b></span>
      </div>
      {!fold.model && <p className="verdict">Pas assez de points d'entraînement ({fold.train.length}) pour un degré {degree} : ce bloc ne compte pas.</p>}
      {timeline && (
        <>
          <h3>Le rôle de chaque observation, rangées selon x</h3>
          <div className="timeline" role="img" aria-label={`${fold.valid.length} observations en validation, ${fold.train.length} en apprentissage`}>
            {ordered.map(({ i, role }) => <i key={i} className={role} />)}
          </div>
        </>
      )}
    </>
  );
}

/** A challenge on the time series: the rounds, one by one. */
function Replay({ knobs }: { knobs: FoldKnobs }): JSX.Element {
  const run = foldRun(knobs);
  const count = run.folds.length;
  const stepper = useStepper(1, count, 1100);
  const seen = run.folds.slice(0, stepper.step).flatMap((f) => (f.error === null ? [] : [f.error]));
  return (
    <>
      <Folding points={run.points} fold={run.folds[stepper.step - 1]} mode={knobs.mode} degree={knobs.degree} timeline />
      <PlayBar playing={stepper.running} onToggle={stepper.toggle} onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
        speed={stepper.speed} onSpeed={stepper.setSpeed} label={`tour ${stepper.step} / ${count}`} />
      <ErrorBars slots={count} current={stepper.step - 1} mean={seen.length ? seen.reduce((s, v) => s + v, 0) / seen.length : Number.NaN}
        label="Erreur de validation de chaque bloc" values={run.folds.map((f, i) => (i < stepper.step ? f.error : null))} onSelect={(i) => stepper.go(i + 1)} />
    </>
  );
}

/** The chart of a challenge: the curve of scores, the scores of many mixings, or the rounds themselves. */
function Challenged({ challenge, knobs }: { challenge: FoldChallenge; knobs: FoldKnobs }): JSX.Element {
  if (challenge.view === "degrees") {
    const byDegree = foldCurve();
    return (
      <>
        <p className="hint">Les barres verticales valent ± une erreur type.</p>
        <SemiLog degrees={DEGREES} selected={knobs.degree} label="Erreur de validation croisée selon le degré"
          series={[
            { name: "validation croisée", color: CORAL, values: byDegree.map((r) => r.mean), whiskers: byDegree.map((r) => r.se) },
            { name: "entraînement", color: MINT, values: byDegree.map((r) => r.training) },
          ]} />
        <div className="legend">
          <span><i style={{ background: CORAL }} /><b>erreur de validation croisée</b></span>
          <span><i style={{ background: MINT }} /><b>erreur d'entraînement</b></span>
        </div>
      </>
    );
  }
  if (challenge.view === "mixings") {
    const means = everyMixing(knobs.k, knobs.degree);
    return (
      <>
        <p className="hint">Une barre par mélange : le score obtenu avec {knobs.k} blocs.</p>
        <ErrorBars slots={MIXINGS} values={means} current={-1} mean={means.reduce((s, v) => s + v, 0) / MIXINGS} label="Score de chaque mélange des blocs" />
      </>
    );
  }
  return <Replay key={`${knobs.mode}-${knobs.k}-${knobs.degree}`} knobs={knobs} />;
}

export default function CrossValidation(): JSX.Element {
  useDocumentTitle("Atlas — Validation croisée");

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

  const rows = result.folds.slice(0, count <= 10 ? count : 8);
  const m = result.errors.length;
  const skipped = count - m;

  const kSlider = (
    <Slider question="En combien de blocs ?" value={k} min={2} max={N} ends={["2", "un par point"]} onChange={(v) => change(() => setK(v), true)} />
  );
  const degreeSlider = (
    <Slider question="Quel degré pour la courbe ?" value={degree} min={1} max={10} ends={["rigide", "souple"]} onChange={(v) => change(() => setDegree(v))} />
  );
  const modeChoice = (
    <Choice question="Quels blocs ?" value={mode} options={MODES} onChange={(v) => change(() => setMode(v), true)} />
  );
  const goTo = (step: number) => stepper.go(step);

  return (
    <ThreeMoments to="/validation-croisee" title="Validation croisée"
      lead="Chaque bloc passe à son tour en examen pendant que le modèle apprend sur les autres. La note finale est la moyenne."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toBreak} ask={ASK[part]}
          result={
            <ResultCard headline={[`Score sur ${m} bloc${m > 1 ? "s" : ""}`, fr(result.mean)]} reading={foldsReading(degree, byDegree)}
              figures={[
                ["Erreur de ce bloc", current.error === null ? "–" : fr(current.error), "test"],
                ["Erreur type", fr(result.se)],
                ["Erreur entraînement", fr(training), "train"],
              ]} />
          }
          controls={part === "folds" ? (
            <>
              {kSlider}
              {modeChoice}
              <details className="more">
                <summary>Un autre réglage</summary>
                <div className="control-block">{degreeSlider}</div>
                <div className="row control-block">
                  <button type="button" className="btn small"
                    onClick={() => change(() => setData({ seed: data.seed + 1, points: makeSample(data.seed + 1, N, NOISE) }))}>Nouveau tirage</button>
                  {mode === "shuffled" && <button type="button" className="btn small" onClick={() => change(() => setMixing(mixing + 1))}>Remélanger les blocs</button>}
                </div>
              </details>
            </>
          ) : (
            <>
              {degreeSlider}
              <details className="more">
                <summary>Un autre réglage</summary>
                <div className="control-block">{kSlider}</div>
                {modeChoice}
              </details>
            </>
          )}>
          {part === "folds" ? (
            <>
              <div className="stage-top">
                <p className="hint">{showErrors ? "Elles apparaissent au fil des tours. Cliquez une barre pour revoir son bloc." : "Glissez un point pour le déplacer."}</p>
                <div className="seg" role="group" aria-label="Quel graphique ?">
                  <button type="button" aria-pressed={!showErrors} onClick={() => setShowErrors(false)}>Les points</button>
                  <button type="button" aria-pressed={showErrors} onClick={() => setShowErrors(true)}>Les erreurs</button>
                </div>
              </div>
              {showErrors ? (
                <ErrorBars slots={count} current={stepper.step - 1} mean={running} label="Erreur de validation de chaque bloc"
                  values={result.folds.map((f, i) => (i < stepper.step ? f.error : null))} onSelect={(i) => goTo(i + 1)} />
              ) : (
                <Folding points={points} fold={current} mode={mode} degree={degree} handlers={handlers} timeline />
              )}
              <PlayBar playing={stepper.running} onToggle={stepper.toggle} onBack={() => goTo(stepper.step - 1)} onForward={() => goTo(stepper.step + 1)}
                onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed} label={`tour ${stepper.step} / ${count}`} />
            </>
          ) : (
            <>
              <p className="hint">Cliquez pour choisir un degré. Les barres verticales valent ± une erreur type.</p>
              <SemiLog degrees={DEGREES} selected={degree} label="Erreur de validation croisée selon le degré" onSelect={(d) => change(() => setDegree(d))}
                marks={choice.best === choice.simplest
                  ? [{ degree: choice.best, text: "minimum et règle 1 e.t." }]
                  : [{ degree: choice.best, text: "minimum" }, { degree: choice.simplest, text: "règle d'une erreur type" }]}
                series={[
                  { name: "validation croisée", color: CORAL, values: byDegree.map((r) => r.mean), whiskers: byDegree.map((r) => r.se) },
                  { name: "entraînement", color: MINT, values: byDegree.map((r) => r.training) },
                ]} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>erreur de validation croisée</b></span>
                <span><i style={{ background: MINT }} /><b>erreur d'entraînement</b></span>
              </div>
            </>
          )}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={FOLD_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("k") && (
                <Slider question="En combien de blocs ?" value={knobs.k} min={2} max={N} ends={["2", "un par point"]} onChange={(v) => set({ k: v })} />
              )}
              {challenge.offers.includes("degree") && (
                <Slider question="Quel degré pour la courbe ?" value={knobs.degree} min={1} max={10} ends={["rigide", "souple"]} onChange={(v) => set({ degree: v })} />
              )}
              {challenge.offers.includes("mode") && (
                <Choice question="Quels blocs ?" value={knobs.mode} options={MODES} onChange={(v) => set({ mode: v })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "Chaque bloc sert une fois d’examen à un modèle ajusté sur les autres : aucune observation n’est gaspillée.",
            "La note est la moyenne des blocs, avec une erreur type : une différence plus petite qu’elle est du bruit.",
            "Règle d’une erreur type : le modèle le plus simple dont le score reste proche du meilleur.",
            "Sur une série temporelle, jamais de blocs mélangés : des blocs contigus, ou une fenêtre qui grandit.",
          ]}
          source={<>Source : Introduction to Machine Learning, séances 1 et 3. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/ridge">La même méthode sert à choisir λ en pénalisation</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Un seul jeu de validation donne une note qui dépend beaucoup des points tirés. On découpe donc l'échantillon d'entraînement en K blocs : chacun sert une fois d'examen à un modèle ajusté sur les autres. Aucune observation n'est gaspillée.</p>
            <p>La courbe de score est bruitée et souvent plate près de son minimum. La règle d'une erreur type retient le modèle le plus simple dont le score ne dépasse pas le meilleur de plus d'une erreur type.</p>
            <p>Mélanger les blocs suppose des observations indépendantes. Sur une série temporelle, on garde des blocs contigus ou une fenêtre qui grandit avec le temps. Le jeu de test, lui, reste à part et ne sert qu'à la fin.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>CV = (1/K) Σ MSE<sub>k</sub></>} name={`score, K = ${m}`} value={fr(result.mean)} color={CORAL} />
              <span>,</span>
              <Term expr={<>SE = sd(MSE<sub>k</sub>) / √K</>} name="erreur type" value={fr(result.se)} color={TEXT} />
            </div>
            <p className="muted small-text">
              Après {stepper.step} tour{stepper.step > 1 ? "s" : ""}, la moyenne provisoire vaut {fr(running)}.
              {skipped > 0 && ` ${skipped} bloc${skipped > 1 ? "s" : ""} sans assez de points ${skipped > 1 ? "sont écartés" : "est écarté"} du calcul.`}
            </p>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Les erreurs des blocs, puis leur moyenne et son incertitude.</p>
            <div className="panel hand">
              <table>
                <thead><tr><th scope="col">Bloc</th><th scope="col">points appris</th><th scope="col">points testés</th><th scope="col">MSE<sub>k</sub></th></tr></thead>
                <tbody>
                  {rows.map((f) => (
                    <tr key={f.fold}><th scope="row">{f.fold + 1}</th><td>{f.train.length}</td><td>{f.valid.length}</td><td>{f.error === null ? "écarté" : fr(f.error)}</td></tr>
                  ))}
                  {count > rows.length && <tr><td colSpan={4}>… et {count - rows.length} autres blocs</td></tr>}
                  <tr><th scope="row">Score</th><td colSpan={3}>somme des {m} erreurs / {m} = {fr(result.mean)}</td></tr>
                  <tr><th scope="row">Erreur type</th><td colSpan={3}>écart type des {m} erreurs / √{m} = {fr(result.se)}</td></tr>
                  <tr><th scope="row">Seuil de la règle</th><td colSpan={3}>meilleur score + son erreur type = {fr(byDegree[choice.best - 1].mean + (byDegree[choice.best - 1].se || 0))} → degré {choice.simplest}</td></tr>
                </tbody>
              </table>
            </div>
          </section>
        </CourseSheet>
      )} />
  );
}

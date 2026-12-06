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
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { foldsReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const { seed: SEED, n: N, noise: NOISE } = FOLDS;
const PARTS = [{ id: "folds", name: tr("Bloc après bloc", "Fold after fold") }, { id: "degree", name: tr("Choisir le degré", "Choose the degree") }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  folds: tr("Appuyez sur Lecture : chaque bloc passe en examen pendant que le modèle apprend sur les autres.", "Press Play: each fold takes its turn as the exam while the model learns on the others."),
  degree: tr("Une erreur de validation par degré. Cherchez le plus simple dont le score reste proche du meilleur.", "One validation error per degree. Look for the simplest one whose score stays close to the best."),
};
const MODES: [FoldChoice, string][] = [["shuffled", tr("Mélangés", "Shuffled")], ["blocked", tr("Contigus", "Contiguous")], ["expanding", tr("Fenêtre croissante", "Growing window")]];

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
      <Plot label={tr("Bloc de validation et modèle appris sur les autres blocs", "Validation fold and model learned on the other folds")} handlers={handlers} xName={mode === "shuffled" ? undefined : tr("temps", "time")}>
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
        <span><i style={{ background: SKY }} /><b>{tr("apprend (ronds pleins)", "learns (filled circles)")}</b></span>
        <span><i style={{ background: AMBER }} /><b>{tr("validation (losanges)", "validation (diamonds)")}</b></span>
        {mode === "expanding" && <span><i style={{ background: MUTED }} /><b>{tr("pas encore utilisé (ronds vides)", "not yet used (empty circles)")}</b></span>}
        <span><i style={{ background: CORAL }} /><b>{tr("modèle de ce tour", "model of this round")}</b></span>
      </div>
      {!fold.model && <p className="verdict">{tr(`Pas assez de points d'entraînement (${fold.train.length}) pour un degré ${degree} : ce bloc ne compte pas.`, `Not enough training points (${fold.train.length}) for degree ${degree}: this fold does not count.`)}</p>}
      {timeline && (
        <>
          <h3>{tr("Le rôle de chaque observation, rangées selon x", "The role of each observation, ordered by x")}</h3>
          <div className="timeline" role="img" aria-label={tr(`${fold.valid.length} observations en validation, ${fold.train.length} en apprentissage`, `${fold.valid.length} observations in validation, ${fold.train.length} in training`)}>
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
        speed={stepper.speed} onSpeed={stepper.setSpeed} label={tr(`tour ${stepper.step} / ${count}`, `round ${stepper.step} / ${count}`)} />
      <ErrorBars slots={count} current={stepper.step - 1} mean={seen.length ? seen.reduce((s, v) => s + v, 0) / seen.length : Number.NaN}
        label={tr("Erreur de validation de chaque bloc", "Validation error of each fold")} values={run.folds.map((f, i) => (i < stepper.step ? f.error : null))} onSelect={(i) => stepper.go(i + 1)} />
    </>
  );
}

/** The chart of a challenge: the curve of scores, the scores of many mixings, or the rounds themselves. */
function Challenged({ challenge, knobs }: { challenge: FoldChallenge; knobs: FoldKnobs }): JSX.Element {
  if (challenge.view === "degrees") {
    const byDegree = foldCurve();
    return (
      <>
        <p className="hint">{tr("Les barres verticales valent ± une erreur type.", "The vertical bars are ± one standard error.")}</p>
        <SemiLog degrees={DEGREES} selected={knobs.degree} label={tr("Erreur de validation croisée selon le degré", "Cross-validation error by degree")}
          series={[
            { name: tr("validation croisée", "cross-validation"), color: CORAL, values: byDegree.map((r) => r.mean), whiskers: byDegree.map((r) => r.se) },
            { name: tr("entraînement", "training"), color: MINT, values: byDegree.map((r) => r.training) },
          ]} />
        <div className="legend">
          <span><i style={{ background: CORAL }} /><b>{tr("erreur de validation croisée", "cross-validation error")}</b></span>
          <span><i style={{ background: MINT }} /><b>{tr("erreur d'entraînement", "training error")}</b></span>
        </div>
      </>
    );
  }
  if (challenge.view === "mixings") {
    const means = everyMixing(knobs.k, knobs.degree);
    return (
      <>
        <p className="hint">{tr(`Une barre par mélange : le score obtenu avec ${knobs.k} blocs.`, `One bar per shuffle: the score obtained with ${knobs.k} folds.`)}</p>
        <ErrorBars slots={MIXINGS} values={means} current={-1} mean={means.reduce((s, v) => s + v, 0) / MIXINGS} label={tr("Score de chaque mélange des blocs", "Score of each shuffle of the folds")} />
      </>
    );
  }
  return <Replay key={`${knobs.mode}-${knobs.k}-${knobs.degree}`} knobs={knobs} />;
}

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

  const rows = result.folds.slice(0, count <= 10 ? count : 8);
  const m = result.errors.length;
  const skipped = count - m;

  const kSlider = (
    <Slider question={tr("En combien de blocs ?", "How many folds?")} value={k} min={2} max={N} ends={tr(["2", "un par point"], ["2", "one per point"])} onChange={(v) => change(() => setK(v), true)} />
  );
  const degreeSlider = (
    <Slider question={tr("Quel degré pour la courbe ?", "What degree for the curve?")} value={degree} min={1} max={10} ends={tr(["rigide", "souple"], ["rigid", "flexible"])} onChange={(v) => change(() => setDegree(v))} />
  );
  const modeChoice = (
    <Choice question={tr("Quels blocs ?", "Which folds?")} value={mode} options={MODES} onChange={(v) => change(() => setMode(v), true)} />
  );
  const goTo = (step: number) => stepper.go(step);

  return (
    <ThreeMoments to="/validation-croisee" title={tr("Validation croisée", "Cross-validation")}
      lead={tr("Chaque bloc passe à son tour en examen pendant que le modèle apprend sur les autres. La note finale est la moyenne.", "Each fold takes its turn as the exam while the model learns on the others. The final score is the average.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toBreak} ask={ASK[part]}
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
            <>
              <p className="hint">{tr("Cliquez pour choisir un degré. Les barres verticales valent ± une erreur type.", "Click to choose a degree. The vertical bars are ± one standard error.")}</p>
              <SemiLog degrees={DEGREES} selected={degree} label={tr("Erreur de validation croisée selon le degré", "Cross-validation error by degree")} onSelect={(d) => change(() => setDegree(d))}
                marks={choice.best === choice.simplest
                  ? [{ degree: choice.best, text: tr("minimum et règle 1 e.t.", "minimum and 1-s.e. rule") }]
                  : [{ degree: choice.best, text: tr("minimum", "minimum") }, { degree: choice.simplest, text: tr("règle d'une erreur type", "one-standard-error rule") }]}
                series={[
                  { name: tr("validation croisée", "cross-validation"), color: CORAL, values: byDegree.map((r) => r.mean), whiskers: byDegree.map((r) => r.se) },
                  { name: tr("entraînement", "training"), color: MINT, values: byDegree.map((r) => r.training) },
                ]} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>{tr("erreur de validation croisée", "cross-validation error")}</b></span>
                <span><i style={{ background: MINT }} /><b>{tr("erreur d'entraînement", "training error")}</b></span>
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
                <Slider question={tr("En combien de blocs ?", "How many folds?")} value={knobs.k} min={2} max={N} ends={tr(["2", "un par point"], ["2", "one per point"])} onChange={(v) => set({ k: v })} />
              )}
              {challenge.offers.includes("degree") && (
                <Slider question={tr("Quel degré pour la courbe ?", "What degree for the curve?")} value={knobs.degree} min={1} max={10} ends={tr(["rigide", "souple"], ["rigid", "flexible"])} onChange={(v) => set({ degree: v })} />
              )}
              {challenge.offers.includes("mode") && (
                <Choice question={tr("Quels blocs ?", "Which folds?")} value={knobs.mode} options={MODES} onChange={(v) => set({ mode: v })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "Chaque bloc sert une fois d’examen à un modèle ajusté sur les autres : aucune observation n’est gaspillée.",
            "La note est la moyenne des blocs, avec une erreur type : une différence plus petite qu’elle est du bruit.",
            "Règle d’une erreur type : le modèle le plus simple dont le score reste proche du meilleur.",
            "Sur une série temporelle, jamais de blocs mélangés : des blocs contigus, ou une fenêtre qui grandit.",
          ], [
            "Each fold serves once as the exam for a model fitted on the others: no observation is wasted.",
            "The score is the average over the folds, with a standard error: a difference smaller than it is noise.",
            "One-standard-error rule: the simplest model whose score stays close to the best.",
            "On a time series, never shuffled folds: contiguous folds, or a growing window.",
          ])}
          source={<>{tr("Source : Introduction to Machine Learning, séances 1 et 3. Données simulées, calculs en JavaScript dans votre navigateur.", "Source: Introduction to Machine Learning, sessions 1 and 3. Simulated data, computed in JavaScript in your browser.")}{" "}
            <Link to="/ridge">{tr("La même méthode sert à choisir λ en pénalisation", "The same method is used to choose λ in regularization")}</Link></>}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Un seul jeu de validation donne une note qui dépend beaucoup des points tirés. On découpe donc l'échantillon d'entraînement en K blocs : chacun sert une fois d'examen à un modèle ajusté sur les autres. Aucune observation n'est gaspillée.", "A single validation set gives a score that depends heavily on the points drawn. So you split the training sample into K folds: each serves once as the exam for a model fitted on the others. No observation is wasted.")}</p>
            <p>{tr("La courbe de score est bruitée et souvent plate près de son minimum. La règle d'une erreur type retient le modèle le plus simple dont le score ne dépasse pas le meilleur de plus d'une erreur type.", "The score curve is noisy and often flat near its minimum. The one-standard-error rule keeps the simplest model whose score is no more than one standard error above the best.")}</p>
            <p>{tr("Mélanger les blocs suppose des observations indépendantes. Sur une série temporelle, on garde des blocs contigus ou une fenêtre qui grandit avec le temps. Le jeu de test, lui, reste à part et ne sert qu'à la fin.", "Shuffling the folds assumes independent observations. On a time series, you keep contiguous folds or a window that grows with time. The test set stays apart and is used only at the end.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>CV = (1/K) Σ MSE<sub>k</sub></>} name={tr(`score, K = ${m}`, `score, K = ${m}`)} value={num(result.mean)} color={CORAL} />
              <span>,</span>
              <Term expr={<>SE = sd(MSE<sub>k</sub>) / √K</>} name={tr("erreur type", "standard error")} value={num(result.se)} color={TEXT} />
            </div>
            <p className="muted small-text">
              {tr(`Après ${stepper.step} tour${stepper.step > 1 ? "s" : ""}, la moyenne provisoire vaut ${num(running)}.`, `After ${stepper.step} ${stepper.step === 1 ? "round" : "rounds"}, the running average is ${num(running)}.`)}
              {skipped > 0 && tr(` ${skipped} bloc${skipped > 1 ? "s" : ""} sans assez de points ${skipped > 1 ? "sont écartés" : "est écarté"} du calcul.`, ` ${skipped} ${skipped === 1 ? "fold" : "folds"} without enough points ${skipped === 1 ? "is" : "are"} left out of the calculation.`)}
            </p>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
            <p>{tr("Les erreurs des blocs, puis leur moyenne et son incertitude.", "The errors of the folds, then their average and its uncertainty.")}</p>
            <div className="panel hand">
              <table>
                <thead><tr><th scope="col">{tr("Bloc", "Fold")}</th><th scope="col">{tr("points appris", "points learned")}</th><th scope="col">{tr("points testés", "points tested")}</th><th scope="col">MSE<sub>k</sub></th></tr></thead>
                <tbody>
                  {rows.map((f) => (
                    <tr key={f.fold}><th scope="row">{f.fold + 1}</th><td>{f.train.length}</td><td>{f.valid.length}</td><td>{f.error === null ? tr("écarté", "left out") : num(f.error)}</td></tr>
                  ))}
                  {count > rows.length && <tr><td colSpan={4}>{tr(`… et ${count - rows.length} autres blocs`, `… and ${count - rows.length} more folds`)}</td></tr>}
                  <tr><th scope="row">{tr("Score", "Score")}</th><td colSpan={3}>{tr(`somme des ${m} erreurs / ${m} = ${num(result.mean)}`, `sum of the ${m} errors / ${m} = ${num(result.mean)}`)}</td></tr>
                  <tr><th scope="row">{tr("Erreur type", "Standard error")}</th><td colSpan={3}>{tr(`écart type des ${m} erreurs / √${m} = ${num(result.se)}`, `standard deviation of the ${m} errors / √${m} = ${num(result.se)}`)}</td></tr>
                  <tr><th scope="row">{tr("Seuil de la règle", "Rule threshold")}</th><td colSpan={3}>{tr(`meilleur score + son erreur type = ${num(byDegree[choice.best - 1].mean + (byDegree[choice.best - 1].se || 0))} → degré ${choice.simplest}`, `best score + its standard error = ${num(byDegree[choice.best - 1].mean + (byDegree[choice.best - 1].se || 0))} → degree ${choice.simplest}`)}</td></tr>
                </tbody>
              </table>
            </div>
          </section>
        </CourseSheet>
      )} />
  );
}

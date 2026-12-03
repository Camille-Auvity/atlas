import { useMemo, useRef, useState, type JSX, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { ErrorBars } from "../components/lab/ErrorBars";
import { LabHead } from "../components/lab/LabHead";
import { PlayBar } from "../components/lab/PlayBar";
import { Diamond, Plot } from "../components/lab/Plot";
import { ResultCard } from "../components/lab/ResultCard";
import { SemiLog } from "../components/lab/SemiLog";
import { Term } from "../components/lab/Term";
import { useStepper } from "../components/lab/useStepper";
import { AMBER, BG, CORAL, cx, cy, dataX, dataY, MINT, MUTED, nearestPoint, SKY, TEXT, curve } from "../components/lab/view";
import { assignFolds, crossValidate, fitPolynomial, makeSample, meanLoss, oneStandardError, type FoldMode } from "../lib/demos/foundations";
import { truth, type Point } from "../lib/demos/penalized";
import { fr } from "../lib/format";
import { foldsReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const SEED = 4;
const N = 30;
const NOISE = 0.27;
const DEGREES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const START = { k: 5, degree: 3, mode: "shuffled" as Mode, mixing: 1 };

type Mode = FoldMode | "expanding";

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const score = (points: Point[], k: number, degree: number, mode: Mode, mixing: number) =>
  crossValidate(points, assignFolds(points, k, mode === "shuffled" ? "shuffled" : "blocked", mixing), k, degree, mode === "expanding");

export default function CrossValidation(): JSX.Element {
  useDocumentTitle("Atlas — Validation croisée");

  const [data, setData] = useState(() => ({ seed: SEED, points: makeSample(SEED, N, NOISE) }));
  const [settings, setSettings] = useState(START);
  const [tab, setTab] = useState<"fold" | "degree">("fold");
  const [verdict, setVerdict] = useState<string | null>(null);
  const drag = useRef<number | null>(null);
  const { points } = data;
  const { k, degree, mode, mixing } = settings;

  const result = useMemo(() => score(points, k, degree, mode, mixing), [points, k, degree, mode, mixing]);
  const count = result.folds.length;
  const stepper = useStepper(1, count, 1100);
  const current = result.folds[stepper.step - 1];
  const seen = result.folds.slice(0, stepper.step).flatMap((f) => (f.error === null ? [] : [f.error]));
  const running = seen.length ? seen.reduce((s, v) => s + v, 0) / seen.length : Number.NaN;
  const training = meanLoss(fitPolynomial(points, degree), points);

  const byDegree = useMemo(
    () =>
      DEGREES.map((d) => {
        const r = score(points, k, d, mode, mixing);
        return { degree: d, mean: r.mean, se: r.se, training: meanLoss(fitPolynomial(points, d), points) };
      }),
    [points, k, mode, mixing],
  );
  const choice = oneStandardError(byDegree);

  const interrupt = () => {
    stepper.stop();
    setVerdict(null);
  };
  const set = (change: Partial<typeof START>) => {
    interrupt();
    setSettings((s) => ({ ...s, ...change }));
    if ("k" in change || "mode" in change) stepper.go(1);
  };
  const reset = () => {
    interrupt();
    setData({ seed: SEED, points: makeSample(SEED, N, NOISE) });
    setSettings(START);
    stepper.go(1);
  };
  const goTo = (step: number) => {
    setVerdict(null);
    setTab("fold");
    stepper.go(step);
  };
  const toggle = () => {
    setVerdict(null);
    setTab("fold");
    stepper.toggle();
  };

  const breakWith = (scenario: "training" | "time" | "loo" | "two") => {
    stepper.stop();
    if (scenario === "training") {
      const flattering = byDegree.reduce((a, b) => (b.training < a.training ? b : a));
      const best = byDegree[choice.best - 1];
      setSettings((s) => ({ ...s, degree: flattering.degree }));
      setTab("degree");
      setVerdict(
        `L'erreur d'entraînement désigne le degré ${flattering.degree} (${fr(flattering.training)}). La validation croisée lui donne ${fr(flattering.mean)}, contre ${fr(best.mean)} au degré ${best.degree}.`,
      );
    } else if (scenario === "time") {
      const mixed = score(points, k, degree, "shuffled", mixing);
      const blocked = score(points, k, degree, "blocked", mixing);
      setSettings((s) => ({ ...s, mode: "blocked" }));
      setTab("fold");
      stepper.go(1);
      setVerdict(
        `Lisez x comme le temps. Blocs mélangés : erreur ${fr(mixed.mean)}. Blocs contigus : ${fr(blocked.mean)}. ${
          blocked.mean > mixed.mean
            ? "Mélanger laissait chaque point entouré de voisins connus. Par blocs, il faut prédire une période entière."
            : "Sur ce réglage, les blocs contigus ne sont pas plus difficiles."
        }`,
      );
    } else if (scenario === "loo") {
      const every = score(points, points.length, degree, "shuffled", mixing);
      setSettings((s) => ({ ...s, k: points.length, mode: "shuffled" }));
      setTab("fold");
      stepper.go(1);
      setVerdict(
        `Un bloc par observation : ${points.length} ajustements, un pour chaque point mis de côté. Erreur ${fr(every.mean)}, erreur type ${fr(every.se)}. Appuyez sur Lecture pour les voir défiler.`,
      );
    } else {
      const means = Array.from({ length: 20 }, (_, i) => score(points, 2, degree, "shuffled", i + 1).mean);
      setSettings((s) => ({ ...s, k: 2, mode: "shuffled" }));
      setTab("fold");
      stepper.go(1);
      setVerdict(
        `Avec 2 blocs, 20 mélanges différents donnent des scores allant de ${fr(Math.min(...means))} à ${fr(Math.max(...means))}. Chaque modèle n'apprend que sur la moitié des données.`,
      );
    }
  };

  const move = (event: PointerEvent<SVGSVGElement>) => {
    const index = drag.current;
    if (index === null) return;
    const [px, py] = svgPoint(event.currentTarget, event);
    setData((d) => ({ ...d, points: d.points.map((p, i) => (i === index ? { x: clamp(dataX(px), -1, 1), y: clamp(dataY(py), -2, 2) } : p)) }));
  };
  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      interrupt();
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

  const roles = points.map((p, i) => ({ p, i, role: current.valid.includes(i) ? "valid" : current.train.includes(i) ? "train" : "unused" }));
  const timeline = [...roles].sort((a, b) => a.p.x - b.p.x);
  const rows = result.folds.slice(0, count <= 10 ? count : 8);
  const m = result.errors.length;
  const skipped = count - m;

  return (
    <>
      <LabHead to="/validation-croisee" title="Validation croisée"
        lead="Chaque bloc passe à son tour en examen pendant que le modèle apprend sur les autres. La note finale est la moyenne." />

      <div className="lab">
        <section className="stage panel" aria-label="Graphique">
          <div className="stage-top">
            <div className="seg" role="tablist" aria-label="Graphique affiché">
              <button type="button" role="tab" aria-selected={tab === "fold"} onClick={() => setTab("fold")}>Bloc après bloc</button>
              <button type="button" role="tab" aria-selected={tab === "degree"} onClick={() => setTab("degree")}>Choisir le degré</button>
            </div>
            <p className="hint">
              {tab === "fold" ? "Glissez un point pour le déplacer." : "Cliquez pour choisir un degré. Les barres verticales valent ± une erreur type."}
            </p>
          </div>

          {tab === "fold" ? (
            <>
              <Plot label="Bloc de validation et modèle appris sur les autres blocs" handlers={handlers} xName={mode === "shuffled" ? undefined : "temps"}>
                <polyline points={curve(truth)} fill="none" stroke={MINT} strokeWidth={2} strokeDasharray="6 6" opacity={0.8} />
                {current.model && roles.filter((r) => r.role === "valid").map(({ p, i }) => (
                  <line key={i} x1={cx(p.x)} x2={cx(p.x)} y1={cy(p.y)} y2={Math.max(-999, Math.min(999, cy(current.model!(p.x))))} stroke={AMBER} strokeWidth={1.5} />
                ))}
                {current.model && <polyline points={curve(current.model)} fill="none" stroke={CORAL} strokeWidth={3.5} strokeLinejoin="round" />}
                {roles.map(({ p, i, role }) =>
                  role === "valid" ? <g key={i} cursor="grab"><Diamond p={p} color={AMBER} stroke={BG} /></g>
                    : <circle key={i} cx={cx(p.x)} cy={cy(p.y)} r={7} fill={role === "train" ? SKY : BG} stroke={role === "train" ? BG : MUTED} strokeWidth={2} cursor="grab" />,
                )}
              </Plot>
              <div className="legend">
                <span><i style={{ background: SKY }} /><b>apprend (ronds pleins)</b></span>
                <span><i style={{ background: AMBER }} /><b>validation (losanges)</b></span>
                {mode === "expanding" && <span><i style={{ background: MUTED }} /><b>pas encore utilisé (ronds vides)</b></span>}
                <span><i style={{ background: CORAL }} /><b>modèle de ce tour</b></span>
              </div>
              {!current.model && <p className="verdict">Pas assez de points d'entraînement ({current.train.length}) pour un degré {degree} : ce bloc ne compte pas.</p>}
            </>
          ) : (
            <>
              <SemiLog degrees={DEGREES} selected={degree} label="Erreur de validation croisée selon le degré" onSelect={(d) => set({ degree: d })}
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

          <h3>Le rôle de chaque observation, rangées selon x</h3>
          <div className="timeline" role="img" aria-label={`${current.valid.length} observations en validation, ${current.train.length} en apprentissage`}>
            {timeline.map(({ i, role }) => <i key={i} className={role} />)}
          </div>

          <PlayBar playing={stepper.running} onToggle={toggle} onBack={() => goTo(stepper.step - 1)} onForward={() => goTo(stepper.step + 1)}
            onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed} label={`tour ${stepper.step} / ${count}`} />

          <h3>L'erreur de chaque bloc</h3>
          <p className="muted small-text">Elles apparaissent au fil des tours. Cliquez une barre pour revoir son bloc.</p>
          <ErrorBars slots={count} current={stepper.step - 1} mean={running} label="Erreur de validation de chaque bloc"
            values={result.folds.map((f, i) => (i < stepper.step ? f.error : null))} onSelect={(i) => goTo(i + 1)} />
        </section>

        <aside className="controls side-stack" aria-label="Réglages">
          <div className="panel">
            <label className="slider">
              <span className="slider-label"><span>En combien de blocs ?</span><output>{k}</output></span>
              <input type="range" min={2} max={N} step={1} value={k} aria-label="En combien de blocs ?" onChange={(e) => set({ k: Number(e.target.value) })} />
              <span className="ends"><span>2</span><span>un par point</span></span>
            </label>
            <label className="slider">
              <span className="slider-label"><span>Quel degré pour la courbe ?</span><output>{degree}</output></span>
              <input type="range" min={1} max={10} step={1} value={degree} aria-label="Quel degré pour la courbe ?" onChange={(e) => set({ degree: Number(e.target.value) })} />
              <span className="ends"><span>rigide</span><span>souple</span></span>
            </label>
            <div className="control-block">
              <span className="slider-label">Quels blocs ?</span>
              <div className="seg" role="group" aria-label="Quels blocs ?">
                <button type="button" aria-pressed={mode === "shuffled"} onClick={() => set({ mode: "shuffled" })}>Mélangés</button>
                <button type="button" aria-pressed={mode === "blocked"} onClick={() => set({ mode: "blocked" })}>Contigus</button>
                <button type="button" aria-pressed={mode === "expanding"} onClick={() => set({ mode: "expanding" })}>Fenêtre croissante</button>
              </div>
            </div>

            <div className="row control-block">
              <button type="button" className="btn small"
                onClick={() => { interrupt(); setData({ seed: data.seed + 1, points: makeSample(data.seed + 1, N, NOISE) }); }}>Nouveau tirage</button>
              {mode === "shuffled" && <button type="button" className="btn small" onClick={() => set({ mixing: mixing + 1 })}>Remélanger les blocs</button>}
            </div>
          </div>

          <ResultCard headline={[`Score sur ${m} bloc${m > 1 ? "s" : ""}`, fr(result.mean)]} reading={foldsReading(degree, byDegree)}
            figures={[
              ["Erreur de ce bloc", current.error === null ? "–" : fr(current.error), "test"],
              ["Erreur type", fr(result.se)],
              ["Erreur entraînement", fr(training), "train"],
            ]} />

          <div className="panel">
            <h3>Casse le modèle</h3>
            <div className="breaks">
              <button type="button" className="btn primary" onClick={() => breakWith("training")}>Choisir avec l'erreur d'entraînement</button>
              <button type="button" className="btn" onClick={() => breakWith("time")}>Respecter l'ordre du temps</button>
              <button type="button" className="btn" onClick={() => breakWith("two")}>Seulement 2 blocs</button>
              <button type="button" className="btn" onClick={() => breakWith("loo")}>Un bloc par point</button>
            </div>
            {verdict && <p className="verdict" role="status">{verdict}</p>}
          </div>
        </aside>
      </div>

      <div className="explain">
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
        <p className="source">
          Source : Introduction to Machine Learning, séances 1 et 3. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
          <Link to="/ridge">La même méthode sert à choisir λ en pénalisation</Link>
        </p>
      </div>
    </>
  );
}

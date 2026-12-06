import { useMemo, useRef, useState, type JSX, type MouseEvent, type PointerEvent, type SVGProps } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { LossMap } from "../components/lab/LossMap";
import { PlayBar } from "../components/lab/PlayBar";
import { Plot } from "../components/lab/Plot";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, BG, CORAL, curve, cx, cy, dataX, dataY, MINT, nearestPoint, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { LINE, LINE_CHALLENGES, lineRun, type LineChallenge, type LineKnobs } from "../lib/challenges/regression";
import { descentPath, fitLine, lineAt, lineLoss, lineSample, type Line } from "../lib/demos/linear";
import type { Point } from "../lib/demos/penalized";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { lineReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const RATE = 0.35;
const STEPS = 40;
const GUESS: Line = { a: -0.5, b: -0.4 };
const HANDLES = [-0.7, 0.7];
const PARTS = [{ id: "place", name: tr("Poser la droite", "Place the line") }, { id: "descent", name: tr("La descente", "The descent") }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  place: tr("Tirez la droite par ses deux anneaux, ou réglez α et β. Plus la perte est basse, mieux elle colle aux points.",
    "Drag the line by its two rings, or set α and β. The lower the loss, the better it hugs the points."),
  descent: tr("Chaque endroit de la carte est une droite. Cliquez pour choisir un départ, puis appuyez sur Lecture.",
    "Every spot on the map is a line. Click to pick a start, then press Play."),
};

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const near = (v: number) => (Math.abs(v) < 1e-9 ? "0" : num(v));

/** The points, a line through them, and what each point misses by. */
function Cloud({ points, line, squares, rival, axis, handlers, handles = false }: {
  points: Point[]; line: Line; squares: boolean; rival?: Line; axis?: string; handlers?: SVGProps<SVGSVGElement>; handles?: boolean;
}): JSX.Element {
  const grab = handlers ? "grab" : undefined;
  return (
    <>
      <Plot label={tr("Points et droite de régression", "Points and regression line")} handlers={handlers} xName={axis}>
        {points.map((p, i) => {
          const top = Math.min(cy(p.y), cy(lineAt(line, p.x)));
          const side = Math.abs(cy(p.y) - cy(lineAt(line, p.x)));
          return squares
            ? <rect key={i} x={cx(p.x)} y={top} width={side} height={side} fill={CORAL} fillOpacity={0.12} stroke={CORAL} strokeOpacity={0.45} />
            : <line key={i} x1={cx(p.x)} x2={cx(p.x)} y1={top} y2={top + side} stroke={AMBER} strokeWidth={1.5} />;
        })}
        {rival && <polyline points={curve((x) => lineAt(rival, x))} fill="none" stroke={MINT} strokeWidth={2.5} strokeDasharray="7 6" />}
        <polyline points={curve((x) => lineAt(line, x))} fill="none" stroke={CORAL} strokeWidth={3.5} />
        {points.map((p, i) => <circle key={i} cx={cx(p.x)} cy={cy(p.y)} r={points.length > 30 ? 5 : 7} fill={SKY} stroke={BG} strokeWidth={2} cursor={grab} />)}
        {handles && HANDLES.map((x) => <circle key={x} cx={cx(x)} cy={cy(lineAt(line, x))} r={10} fill={BG} stroke={CORAL} strokeWidth={3.5} cursor="grab" />)}
      </Plot>
      <div className="legend">
        <span><i style={{ background: CORAL }} /><b>{tr("la droite", "the line")}</b></span>
        {rival && <span><i style={{ background: MINT }} /><b>{handles ? tr("moindres carrés", "least squares") : tr("sans le point aberrant", "without the outlier")}</b></span>}
        <span><i style={{ background: SKY }} /><b>{tr("observations", "observations")}</b></span>
        <span><i style={{ background: squares ? CORAL : AMBER }} /><b>{squares ? tr("carrés des erreurs", "squared errors") : tr("erreurs", "errors")}</b></span>
      </div>
    </>
  );
}

/** The chart of a challenge: the data as the knobs leave it, with the line fitted on it. */
function Challenged({ challenge, knobs }: { challenge: LineChallenge; knobs: LineKnobs }): JSX.Element {
  const run = lineRun(challenge.id, knobs);
  return <Cloud points={run.points} line={run.fit} squares={false} rival={run.clean} axis={run.axis} />;
}

export default function LinearRegression(): JSX.Element {
  useDocumentTitle(tr("Atlas — Régression linéaire", "Atlas — Linear regression"));

  const [data, setData] = useState(() => ({ seed: LINE.seed, points: lineSample(LINE.seed, LINE.n) }));
  const [part, setPart] = useState<Part>("place");
  const [start, setStart] = useState(GUESS);
  const [squares, setSquares] = useState(true);
  const [answer, setAnswer] = useState(false);
  const [broken, setBroken] = useState(() => untouched(LINE_CHALLENGES));
  const drag = useRef<{ kind: "point" | "handle"; index: number } | null>(null);
  const { points } = data;

  const path = useMemo(() => descentPath(points, start, RATE, STEPS), [points, start]);
  const stepper = useStepper(1, path.length, 160);
  const line = path[stepper.step - 1];
  const best = useMemo(() => fitLine(points), [points]);
  const loss = lineLoss(points, line);
  const floor = lineLoss(points, best);

  /** Makes `next` the line on screen and the start of the next descent. */
  const restart = (next: Line) => {
    stepper.stop();
    setStart(next);
    stepper.go(1);
  };
  const reset = () => {
    setData({ seed: LINE.seed, points: lineSample(LINE.seed, LINE.n) });
    setAnswer(false);
    setSquares(true);
    restart(GUESS);
  };
  const open = (next: Part) => {
    stepper.stop();
    setPart(next);
  };

  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      stepper.stop();
      const [px, py] = svgPoint(event.currentTarget, event);
      const handle = HANDLES.findIndex((x) => Math.hypot(cx(x) - px, cy(lineAt(line, x)) - py) < 18);
      const index = handle >= 0 ? handle : nearestPoint(points, px, py);
      if (index < 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { kind: handle >= 0 ? "handle" : "point", index };
      setStart(line);
      stepper.go(1);
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      const held = drag.current;
      if (!held) return;
      const [px, py] = svgPoint(event.currentTarget, event);
      if (held.kind === "handle") {
        const moved = HANDLES[held.index];
        const fixed = HANDLES[1 - held.index];
        setStart((s) => {
          const anchor = lineAt(s, fixed);
          const b = (clamp(dataY(py), -2.1, 2.1) - anchor) / (moved - fixed);
          return { a: anchor - b * fixed, b };
        });
      } else {
        const to = { x: clamp(dataX(px), -1, 1), y: clamp(dataY(py), -2, 2) };
        setData((d) => ({ ...d, points: d.points.map((p, i) => (i === held.index ? to : p)) }));
      }
    },
    onPointerUp: () => {
      drag.current = null;
    },
    onDoubleClick: (event: MouseEvent<SVGSVGElement>) => {
      stepper.stop();
      const [px, py] = svgPoint(event.currentTarget, event);
      const index = nearestPoint(points, px, py);
      setData((d) => {
        if (index >= 0) return d.points.length > 3 ? { ...d, points: d.points.filter((_, i) => i !== index) } : d;
        return { ...d, points: [...d.points, { x: clamp(dataX(px), -1, 1), y: clamp(dataY(py), -2, 2) }] };
      });
    },
  };

  const rows = points.slice(0, 5);
  const residuals = points.map((p) => p.y - lineAt(best, p.x));

  return (
    <ThreeMoments to="/regression-lineaire" title={tr("Régression linéaire", "Linear regression")}
      lead={tr("Posez la droite à la main, puis laissez les moindres carrés faire mieux : la meilleure droite est celle dont les carrés d'erreur couvrent le moins de surface.",
        "Place the line by hand, then let least squares do better: the best line is the one whose squared errors cover the least area.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toBreak} ask={ASK[part]}
          result={
            <ResultCard headline={[tr("Perte de votre droite", "Loss of your line"), num(loss)]} reading={lineReading(loss, floor)}
              figures={[
                [tr("Perte minimale", "Minimum loss"), num(floor), "train"],
                [tr("Pente estimée β̂", "Estimated slope β̂"), num(best.b)],
                ["R²", num(best.r2)],
                [tr("Erreur type classique", "Classical standard error"), num(best.se)],
                [tr("Erreur type de White", "White standard error"), num(best.seWhite)],
              ]} />
          }
          controls={part === "place" ? (
            <>
              <Slider question={tr("Quelle hauteur en zéro (α) ?", "How high at zero (α)?")} value={line.a} output={num(line.a, 2)} min={-2} max={2} step={0.01} ends={["−2", "2"]} onChange={(a) => restart({ ...line, a })} />
              <Slider question={tr("Quelle pente (β) ?", "What slope (β)?")} value={line.b} output={num(line.b, 2)} min={-3} max={3} step={0.01} ends={["−3", "3"]} onChange={(b) => restart({ ...line, b })} />
              <div className="control-block row">
                <button type="button" className="btn small" onClick={() => restart(best)}>{tr("Placer sur les moindres carrés", "Snap to least squares")}</button>
                <button type="button" className="btn small" aria-pressed={answer} onClick={() => setAnswer((v) => !v)}>{answer ? tr("Cacher la réponse", "Hide the answer") : tr("Montrer la réponse", "Show the answer")}</button>
              </div>
              <details className="more">
                <summary>{tr("Un autre réglage", "More settings")}</summary>
                <div className="control-block row">
                  <button type="button" className="btn small" onClick={() => setSquares((v) => !v)}>{squares ? tr("Voir de simples traits", "Show plain lines") : tr("Voir les carrés", "Show the squares")}</button>
                  <button type="button" className="btn small" onClick={() => { stepper.stop(); setData({ seed: data.seed + 1, points: lineSample(data.seed + 1, LINE.n) }); setStart(line); stepper.go(1); }}>{tr("Nouveau tirage", "New draw")}</button>
                  <button type="button" className="btn small" onClick={reset}>{tr("Réinitialiser", "Reset")}</button>
                </div>
              </details>
            </>
          ) : undefined}>
          {part === "place" ? (
            <>
              <p className="hint">{tr("Double-clic pour ajouter ou retirer un point.", "Double-click to add or remove a point.")}</p>
              <Cloud points={points} line={line} squares={squares} rival={answer ? best : undefined} handlers={handlers} handles />
            </>
          ) : (
            <>
              <LossMap points={points} path={path} step={stepper.step} onStart={restart} />
              <div className="legend">
                <span><i style={{ background: MINT }} /><b>{tr("lignes de même perte", "lines of equal loss")}</b></span>
                <span><i style={{ background: CORAL }} /><b>{tr("descente depuis votre droite", "descent from your line")}</b></span>
              </div>
              <PlayBar playing={stepper.running} onToggle={stepper.toggle} onBack={() => stepper.go(stepper.step - 1)}
                onForward={() => stepper.go(stepper.step + 1)} onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
                label={`${tr("pas", "step")} ${stepper.step - 1} / ${STEPS}`} />
              <p className="muted small-text">{tr("À chaque pas, α et β bougent dans la direction qui réduit la perte le plus vite (descente de gradient).", "At each step, α and β move in the direction that cuts the loss fastest (gradient descent).")}</p>
            </>
          )}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={LINE_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("drop") && (
                <Choice question={tr("Que faire du point aberrant ?", "What to do with the outlier?")} value={knobs.drop} options={[[false, tr("le garder", "keep it")], [true, tr("le retirer", "remove it")]]} onChange={(drop) => set({ drop })} />
              )}
              {challenge.offers.includes("height") && (
                <Slider question={tr("À quelle hauteur est-il (y) ?", "How high is it (y)?")} value={knobs.height} output={num(knobs.height, 1)} min={-1.9} max={1.9} step={0.1} ends={[tr("très bas", "very low"), tr("très haut", "very high")]} onChange={(height) => set({ height })} />
              )}
              {challenge.offers.includes("square") && (
                <Choice question={tr("Expliquer y par quoi ?", "Explain y with what?")} value={knobs.square} options={[[false, "x"], [true, "x²"]]} onChange={(square) => set({ square })} />
              )}
              {challenge.offers.includes("changes") && (
                <Choice question={tr("Régresser sur quoi ?", "Regress on what?")} value={knobs.changes} options={[[false, tr("les niveaux", "the levels")], [true, tr("les variations", "the changes")]]} onChange={(changes) => set({ changes })} />
              )}
              {challenge.offers.includes("robust") && (
                <Choice question={tr("Quelles erreurs types ?", "Which standard errors?")} value={knobs.robust} options={[[false, tr("classiques", "classical")], [true, tr("de White", "White’s")]]} onChange={(robust) => set({ robust })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "La meilleure droite minimise la moyenne des erreurs au carré : une formule exacte, sans tâtonner.",
            "À l’optimum, les résidus ont une somme nulle et ne sont plus corrélés avec x.",
            "R² mesure la part des variations de y que la droite reproduit, pas la qualité du modèle.",
            "Les erreurs sont rarement de variance constante : publiez des erreurs types robustes (White, Newey–West).",
          ], [
            "The best line minimizes the mean of the squared errors: an exact formula, no trial and error.",
            "At the optimum, the residuals sum to zero and are no longer correlated with x.",
            "R² measures the share of the variation in y that the line reproduces, not how good the model is.",
            "Errors rarely have constant variance: report robust standard errors (White, Newey–West).",
          ])}
          source={tr(<>Source : Introduction to Machine Learning, séance 2. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/regression">Voir aussi la première fiche de régression</Link></>,
          <>Source: Introduction to Machine Learning, session 2. Simulated data, computed in JavaScript in your browser.{" "}
            <Link to="/regression">See also the first regression entry</Link></>)}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("On cherche α et β qui rendent la moyenne des erreurs au carré la plus petite possible : c'est la minimisation du risque empirique avec une perte quadratique. Pour une droite, la solution a une formule exacte, sans tâtonner.",
              "We look for the α and β that make the mean of the squared errors as small as possible: this is empirical risk minimization with a squared loss. For a line, the solution has an exact formula, no trial and error.")}</p>
            <p>{tr("À l'optimum, les résidus ont une somme nulle et ne sont plus corrélés avec x. R² mesure la part des variations de y que la droite reproduit.",
              "At the optimum, the residuals sum to zero and are no longer correlated with x. R² measures the share of the variation in y that the line reproduces.")}</p>
            <p>{tr("Le modèle est linéaire en ses coefficients : x², un logarithme ou une interaction restent permis. En finance, les erreurs sont rarement de variance constante et indépendantes ; la pratique est alors de publier des erreurs types robustes, Newey–West ou au moins White.",
              "The model is linear in its coefficients: x², a logarithm or an interaction are still allowed. In finance, errors rarely have constant variance and are rarely independent; the usual practice is then to report robust standard errors, Newey–West or at least White.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>β̂ = Cov(x, y) / Var(x)</>} name={tr("pente", "slope")} value={num(best.b)} color={CORAL} />
              <span>,</span>
              <Term expr={<>α̂ = ȳ − β̂ x̄</>} name={tr("ordonnée à l'origine", "intercept")} value={num(best.a)} color={MINT} />
              <span>,</span>
              <Term expr={<>(1/n) Σ (y<sub>i</sub> − α − βx<sub>i</sub>)²</>} name={tr("perte de votre droite", "loss of your line")} value={num(loss)} color={TEXT} />
            </div>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
            <p>{tr(<>Les moyennes valent x̄ = {num(best.xMean)} et ȳ = {num(best.yMean)}. Voici les 5 premières observations ; les sommes portent sur les {best.n}.</>,
              <>The means are x̄ = {num(best.xMean)} and ȳ = {num(best.yMean)}. Here are the first 5 observations; the sums run over all {best.n}.</>)}</p>
            <div className="panel hand">
              <table>
                <thead><tr><th scope="col">x</th><th scope="col">y</th><th scope="col">(x − x̄)(y − ȳ)</th><th scope="col">(x − x̄)²</th><th scope="col">{tr("résidu", "residual")}</th></tr></thead>
                <tbody>
                  {rows.map((p, i) => (
                    <tr key={i}>
                      <td>{num(p.x)}</td><td>{num(p.y)}</td><td>{num((p.x - best.xMean) * (p.y - best.yMean))}</td><td>{num((p.x - best.xMean) ** 2)}</td><td>{num(residuals[i])}</td>
                    </tr>
                  ))}
                  <tr><th scope="row">{tr("Sommes", "Sums")}</th><td /><td>{num(best.sxy)}</td><td>{num(best.sxx)}</td><td>{near(residuals.reduce((s, e) => s + e, 0))}</td></tr>
                  <tr><th scope="row">{tr("Pente", "Slope")}</th><td colSpan={4}>{num(best.sxy)} / {num(best.sxx)} = {num(best.b)}</td></tr>
                  <tr><th scope="row">{tr("Ordonnée", "Intercept")}</th><td colSpan={4}>{num(best.yMean)} − {num(best.b)} × {num(best.xMean)} = {num(best.a)}</td></tr>
                  <tr><th scope="row">R²</th><td colSpan={4}>1 − {num(best.ssr)} / {num(best.sst)} = {num(best.r2)}</td></tr>
                </tbody>
              </table>
            </div>
          </section>
        </CourseSheet>
      )} />
  );
}

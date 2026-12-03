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
import { fr } from "../lib/format";
import { lineReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const RATE = 0.35;
const STEPS = 40;
const GUESS: Line = { a: -0.5, b: -0.4 };
const HANDLES = [-0.7, 0.7];
const PARTS = [{ id: "place", name: "Poser la droite" }, { id: "descent", name: "La descente" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  place: "Tirez la droite par ses deux anneaux, ou réglez α et β. Plus la perte est basse, mieux elle colle aux points.",
  descent: "Chaque endroit de la carte est une droite. Cliquez pour choisir un départ, puis appuyez sur Lecture.",
};

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const near = (v: number) => (Math.abs(v) < 1e-9 ? "0" : fr(v));

/** The points, a line through them, and what each point misses by. */
function Cloud({ points, line, squares, rival, axis, handlers, handles = false }: {
  points: Point[]; line: Line; squares: boolean; rival?: Line; axis?: string; handlers?: SVGProps<SVGSVGElement>; handles?: boolean;
}): JSX.Element {
  const grab = handlers ? "grab" : undefined;
  return (
    <>
      <Plot label="Points et droite de régression" handlers={handlers} xName={axis}>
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
        <span><i style={{ background: CORAL }} /><b>la droite</b></span>
        {rival && <span><i style={{ background: MINT }} /><b>{handles ? "moindres carrés" : "sans le point aberrant"}</b></span>}
        <span><i style={{ background: SKY }} /><b>observations</b></span>
        <span><i style={{ background: squares ? CORAL : AMBER }} /><b>{squares ? "carrés des erreurs" : "erreurs"}</b></span>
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
  useDocumentTitle("Atlas — Régression linéaire");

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
    <ThreeMoments to="/regression-lineaire" title="Régression linéaire"
      lead="Posez la droite à la main, puis laissez les moindres carrés faire mieux : la meilleure droite est celle dont les carrés d'erreur couvrent le moins de surface."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toBreak} ask={ASK[part]}
          result={
            <ResultCard headline={["Perte de votre droite", fr(loss)]} reading={lineReading(loss, floor)}
              figures={[
                ["Perte minimale", fr(floor), "train"],
                ["Pente estimée β̂", fr(best.b)],
                ["R²", fr(best.r2)],
                ["Erreur type classique", fr(best.se)],
                ["Erreur type de White", fr(best.seWhite)],
              ]} />
          }
          controls={part === "place" ? (
            <>
              <Slider question="Quelle hauteur en zéro (α) ?" value={line.a} output={fr(line.a, 2)} min={-2} max={2} step={0.01} ends={["−2", "2"]} onChange={(a) => restart({ ...line, a })} />
              <Slider question="Quelle pente (β) ?" value={line.b} output={fr(line.b, 2)} min={-3} max={3} step={0.01} ends={["−3", "3"]} onChange={(b) => restart({ ...line, b })} />
              <div className="control-block row">
                <button type="button" className="btn small" onClick={() => restart(best)}>Placer sur les moindres carrés</button>
                <button type="button" className="btn small" aria-pressed={answer} onClick={() => setAnswer((v) => !v)}>{answer ? "Cacher la réponse" : "Montrer la réponse"}</button>
              </div>
              <details className="more">
                <summary>Un autre réglage</summary>
                <div className="control-block row">
                  <button type="button" className="btn small" onClick={() => setSquares((v) => !v)}>{squares ? "Voir de simples traits" : "Voir les carrés"}</button>
                  <button type="button" className="btn small" onClick={() => { stepper.stop(); setData({ seed: data.seed + 1, points: lineSample(data.seed + 1, LINE.n) }); setStart(line); stepper.go(1); }}>Nouveau tirage</button>
                  <button type="button" className="btn small" onClick={reset}>Réinitialiser</button>
                </div>
              </details>
            </>
          ) : undefined}>
          {part === "place" ? (
            <>
              <p className="hint">Double-clic pour ajouter ou retirer un point.</p>
              <Cloud points={points} line={line} squares={squares} rival={answer ? best : undefined} handlers={handlers} handles />
            </>
          ) : (
            <>
              <LossMap points={points} path={path} step={stepper.step} onStart={restart} />
              <div className="legend">
                <span><i style={{ background: MINT }} /><b>lignes de même perte</b></span>
                <span><i style={{ background: CORAL }} /><b>descente depuis votre droite</b></span>
              </div>
              <PlayBar playing={stepper.running} onToggle={stepper.toggle} onBack={() => stepper.go(stepper.step - 1)}
                onForward={() => stepper.go(stepper.step + 1)} onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
                label={`pas ${stepper.step - 1} / ${STEPS}`} />
              <p className="muted small-text">À chaque pas, α et β bougent dans la direction qui réduit la perte le plus vite (descente de gradient).</p>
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
                <Choice question="Que faire du point aberrant ?" value={knobs.drop} options={[[false, "le garder"], [true, "le retirer"]]} onChange={(drop) => set({ drop })} />
              )}
              {challenge.offers.includes("height") && (
                <Slider question="À quelle hauteur est-il (y) ?" value={knobs.height} output={fr(knobs.height, 1)} min={-1.9} max={1.9} step={0.1} ends={["très bas", "très haut"]} onChange={(height) => set({ height })} />
              )}
              {challenge.offers.includes("square") && (
                <Choice question="Expliquer y par quoi ?" value={knobs.square} options={[[false, "x"], [true, "x²"]]} onChange={(square) => set({ square })} />
              )}
              {challenge.offers.includes("changes") && (
                <Choice question="Régresser sur quoi ?" value={knobs.changes} options={[[false, "les niveaux"], [true, "les variations"]]} onChange={(changes) => set({ changes })} />
              )}
              {challenge.offers.includes("robust") && (
                <Choice question="Quelles erreurs types ?" value={knobs.robust} options={[[false, "classiques"], [true, "de White"]]} onChange={(robust) => set({ robust })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "La meilleure droite minimise la moyenne des erreurs au carré : une formule exacte, sans tâtonner.",
            "À l’optimum, les résidus ont une somme nulle et ne sont plus corrélés avec x.",
            "R² mesure la part des variations de y que la droite reproduit, pas la qualité du modèle.",
            "Les erreurs sont rarement de variance constante : publiez des erreurs types robustes (White, Newey–West).",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 2. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/regression">Voir aussi la première fiche de régression</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>On cherche α et β qui rendent la moyenne des erreurs au carré la plus petite possible : c'est la minimisation du risque empirique avec une perte quadratique. Pour une droite, la solution a une formule exacte, sans tâtonner.</p>
            <p>À l'optimum, les résidus ont une somme nulle et ne sont plus corrélés avec x. R² mesure la part des variations de y que la droite reproduit.</p>
            <p>Le modèle est linéaire en ses coefficients : x², un logarithme ou une interaction restent permis. En finance, les erreurs sont rarement de variance constante et indépendantes ; la pratique est alors de publier des erreurs types robustes, Newey–West ou au moins White.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>β̂ = Cov(x, y) / Var(x)</>} name="pente" value={fr(best.b)} color={CORAL} />
              <span>,</span>
              <Term expr={<>α̂ = ȳ − β̂ x̄</>} name="ordonnée à l'origine" value={fr(best.a)} color={MINT} />
              <span>,</span>
              <Term expr={<>(1/n) Σ (y<sub>i</sub> − α − βx<sub>i</sub>)²</>} name="perte de votre droite" value={fr(loss)} color={TEXT} />
            </div>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Les moyennes valent x̄ = {fr(best.xMean)} et ȳ = {fr(best.yMean)}. Voici les 5 premières observations ; les sommes portent sur les {best.n}.</p>
            <div className="panel hand">
              <table>
                <thead><tr><th scope="col">x</th><th scope="col">y</th><th scope="col">(x − x̄)(y − ȳ)</th><th scope="col">(x − x̄)²</th><th scope="col">résidu</th></tr></thead>
                <tbody>
                  {rows.map((p, i) => (
                    <tr key={i}>
                      <td>{fr(p.x)}</td><td>{fr(p.y)}</td><td>{fr((p.x - best.xMean) * (p.y - best.yMean))}</td><td>{fr((p.x - best.xMean) ** 2)}</td><td>{fr(residuals[i])}</td>
                    </tr>
                  ))}
                  <tr><th scope="row">Sommes</th><td /><td>{fr(best.sxy)}</td><td>{fr(best.sxx)}</td><td>{near(residuals.reduce((s, e) => s + e, 0))}</td></tr>
                  <tr><th scope="row">Pente</th><td colSpan={4}>{fr(best.sxy)} / {fr(best.sxx)} = {fr(best.b)}</td></tr>
                  <tr><th scope="row">Ordonnée</th><td colSpan={4}>{fr(best.yMean)} − {fr(best.b)} × {fr(best.xMean)} = {fr(best.a)}</td></tr>
                  <tr><th scope="row">R²</th><td colSpan={4}>1 − {fr(best.ssr)} / {fr(best.sst)} = {fr(best.r2)}</td></tr>
                </tbody>
              </table>
            </div>
          </section>
        </CourseSheet>
      )} />
  );
}

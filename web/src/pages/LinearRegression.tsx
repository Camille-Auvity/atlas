import { useMemo, useRef, useState, type JSX, type MouseEvent, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { LabHead } from "../components/lab/LabHead";
import { LossMap } from "../components/lab/LossMap";
import { PlayBar } from "../components/lab/PlayBar";
import { Plot } from "../components/lab/Plot";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { useStepper } from "../components/lab/useStepper";
import { AMBER, BG, CORAL, curve, cx, cy, dataX, dataY, join, MINT, nearestPoint, SKY, TEXT } from "../components/lab/view";
import {
  bellSample, descentPath, fitLine, funnelSample, lineAt, lineLoss, lineSample, missRates, rejectionRate, walkSample, type Line,
} from "../lib/demos/linear";
import type { Point } from "../lib/demos/penalized";
import { fr } from "../lib/format";
import { lineReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const SEED = 3;
const N = 24;
const RATE = 0.35;
const STEPS = 40;
const GUESS: Line = { a: -0.5, b: -0.4 };
const HANDLES = [-0.7, 0.7];

type Kind = "line" | "bell" | "walk" | "funnel";
const SAMPLES: Record<Kind, (seed: number) => Point[]> = {
  line: (seed) => lineSample(seed, N),
  bell: (seed) => bellSample(seed, 30),
  walk: (seed) => walkSample(seed, 60),
  funnel: (seed) => funnelSample(seed, 60),
};

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const near = (v: number) => (Math.abs(v) < 1e-9 ? "0" : fr(v));
const percent = (v: number) => `${fr(v * 100, 1)} %`;

export default function LinearRegression(): JSX.Element {
  useDocumentTitle("Atlas — Régression linéaire");

  const [data, setData] = useState(() => ({ kind: "line" as Kind, seed: SEED, points: SAMPLES.line(SEED) }));
  const [start, setStart] = useState(GUESS);
  const [tab, setTab] = useState<"plane" | "loss">("plane");
  const [squares, setSquares] = useState(true);
  const [answer, setAnswer] = useState(false);
  const [verdict, setVerdict] = useState<string | null>(null);
  const drag = useRef<{ kind: "point" | "handle"; index: number } | null>(null);
  const { points } = data;

  const path = useMemo(() => descentPath(points, start, RATE, STEPS), [points, start]);
  const stepper = useStepper(1, path.length, 160);
  const line = path[stepper.step - 1];
  const best = useMemo(() => fitLine(points), [points]);
  const loss = lineLoss(points, line);
  const floor = lineLoss(points, best);

  const interrupt = () => {
    stepper.stop();
    setVerdict(null);
  };
  /** Makes `next` the line on screen and the start of the next descent. */
  const restart = (next: Line) => {
    setVerdict(null);
    setStart(next);
    stepper.go(1);
  };
  const load = (kind: Kind, seed: number) => {
    const next = SAMPLES[kind](seed);
    setData({ kind, seed, points: next });
    return next;
  };
  const reset = () => {
    load("line", SEED);
    setAnswer(false);
    setSquares(true);
    restart(GUESS);
  };

  const breakWith = (scenario: "outlier" | "bell" | "walk" | "funnel") => {
    setTab("plane");
    if (scenario === "outlier") {
      const next = [...points, { x: 0.97, y: -1.9 }];
      const moved = fitLine(next);
      setData((d) => ({ ...d, points: next }));
      restart(moved);
      setVerdict(
        `Un seul point ajouté sur ${next.length} fait passer la pente de ${fr(best.b)} à ${fr(moved.b)}. Son erreur est élevée au carré : la droite préfère se pencher vers lui.`,
      );
    } else if (scenario === "bell") {
      const fit = fitLine(load("bell", 3));
      setSquares(false);
      restart(fit);
      setVerdict(
        `Ici x détermine presque entièrement y, et pourtant la pente vaut ${fr(fit.b)} et R² = ${fr(fit.r2 < 0.005 ? 0 : fit.r2, 2)}. La relation n'est pas une droite : l'hypothèse de linéarité (A1) ne tient plus.`,
      );
    } else if (scenario === "walk") {
      const fit = fitLine(load("walk", 7));
      setSquares(false);
      restart(fit);
      setVerdict(
        `Ces deux séries sont deux marches aléatoires indépendantes, et la régression annonce t = ${fr(fit.b / fit.se, 1)} et R² = ${fr(fit.r2, 2)}. Sur 1 000 paires simulées de 60 dates, |t| dépasse 1,96 dans ${percent(rejectionRate(true, 1000, 60))} des cas, contre ${percent(rejectionRate(false, 1000, 60))} pour des bruits indépendants. Régressez des rendements, pas des niveaux.`,
      );
    } else {
      const fit = fitLine(load("funnel", 2));
      const rates = missRates(1000, 60);
      setSquares(false);
      restart(fit);
      setVerdict(
        `Le bruit grandit loin du centre. La pente reste ${fr(fit.b)}, mais son erreur type vaut ${fr(fit.se)} en classique et ${fr(fit.seWhite)} avec White. Sur 1 000 tirages, l'intervalle à 95 % manque la vraie pente dans ${percent(rates.classic)} des cas en classique, ${percent(rates.white)} avec White.`,
      );
    }
  };

  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      interrupt();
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
      interrupt();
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
    <>
      <LabHead to="/regression-lineaire" title="Régression linéaire"
        lead="Posez la droite à la main, puis laissez les moindres carrés faire mieux : la meilleure droite est celle dont les carrés d'erreur couvrent le moins de surface." />

      <div className="lab">
        <section className="stage panel" aria-label="Graphique">
          <div className="stage-top">
            <div className="seg" role="tablist" aria-label="Graphique affiché">
              <button type="button" role="tab" aria-selected={tab === "plane"} onClick={() => setTab("plane")}>La droite et les points</button>
              <button type="button" role="tab" aria-selected={tab === "loss"} onClick={() => setTab("loss")}>La carte de la perte</button>
            </div>
            <p className="hint">
              {tab === "plane" ? "Tirez la droite par ses deux anneaux. Double-clic pour ajouter ou retirer un point." : "Chaque endroit de la carte est une droite. Cliquez pour choisir le départ."}
            </p>
          </div>

          {tab === "plane" ? (
            <>
              <Plot label="Points et droite de régression" handlers={handlers}>
                {data.kind === "walk" && <polyline points={join(points.map((p) => [cx(p.x), cy(p.y)]))} fill="none" stroke={SKY} opacity={0.25} />}
                {points.map((p, i) => {
                  const top = Math.min(cy(p.y), cy(lineAt(line, p.x)));
                  const side = Math.abs(cy(p.y) - cy(lineAt(line, p.x)));
                  return squares
                    ? <rect key={i} x={cx(p.x)} y={top} width={side} height={side} fill={CORAL} fillOpacity={0.12} stroke={CORAL} strokeOpacity={0.45} />
                    : <line key={i} x1={cx(p.x)} x2={cx(p.x)} y1={top} y2={top + side} stroke={AMBER} strokeWidth={1.5} />;
                })}
                {answer && <polyline points={curve((x) => lineAt(best, x))} fill="none" stroke={MINT} strokeWidth={2.5} strokeDasharray="7 6" />}
                <polyline points={curve((x) => lineAt(line, x))} fill="none" stroke={CORAL} strokeWidth={3.5} />
                {points.map((p, i) => <circle key={i} cx={cx(p.x)} cy={cy(p.y)} r={data.kind === "line" ? 7 : 5} fill={SKY} stroke={BG} strokeWidth={2} cursor="grab" />)}
                {HANDLES.map((x) => <circle key={x} cx={cx(x)} cy={cy(lineAt(line, x))} r={10} fill={BG} stroke={CORAL} strokeWidth={3.5} cursor="grab" />)}
              </Plot>
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>votre droite</b></span>
                {answer && <span><i style={{ background: MINT }} /><b>moindres carrés</b></span>}
                <span><i style={{ background: SKY }} /><b>observations</b></span>
                <span><i style={{ background: squares ? CORAL : AMBER }} /><b>{squares ? "carrés des erreurs" : "erreurs"}</b></span>
              </div>
            </>
          ) : (
            <>
              <LossMap points={points} path={path} step={stepper.step} onStart={(next) => { stepper.stop(); restart(next); }} />
              <div className="legend">
                <span><i style={{ background: MINT }} /><b>lignes de même perte</b></span>
                <span><i style={{ background: CORAL }} /><b>descente depuis votre droite</b></span>
              </div>
            </>
          )}

          <PlayBar playing={stepper.running} onToggle={() => { setVerdict(null); stepper.toggle(); }} onBack={() => stepper.go(stepper.step - 1)}
            onForward={() => stepper.go(stepper.step + 1)} onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
            label={`pas ${stepper.step - 1} / ${STEPS}`} />
          <p className="muted small-text">La lecture fait descendre la droite : à chaque pas, α et β bougent dans la direction qui réduit la perte le plus vite (descente de gradient).</p>
        </section>

        <aside className="controls side-stack" aria-label="Réglages">
          <div className="panel">
            <label className="slider">
              <span className="slider-label"><span>Quelle hauteur en zéro (α) ?</span><output>{fr(line.a, 2)}</output></span>
              <input type="range" min={-2} max={2} step={0.01} value={line.a} aria-label="Quelle hauteur en zéro (α) ?" onChange={(e) => { stepper.stop(); restart({ ...line, a: Number(e.target.value) }); }} />
              <span className="ends"><span>−2</span><span>2</span></span>
            </label>
            <label className="slider">
              <span className="slider-label"><span>Quelle pente (β) ?</span><output>{fr(line.b, 2)}</output></span>
              <input type="range" min={-3} max={3} step={0.01} value={line.b} aria-label="Quelle pente (β) ?" onChange={(e) => { stepper.stop(); restart({ ...line, b: Number(e.target.value) }); }} />
              <span className="ends"><span>−3</span><span>3</span></span>
            </label>
            <div className="control-block row">
              <button type="button" className="btn small" aria-pressed={answer} onClick={() => setAnswer((v) => !v)}>{answer ? "Cacher la réponse" : "Montrer la réponse"}</button>
              <button type="button" className="btn small" onClick={() => { stepper.stop(); restart(best); }}>Placer sur les moindres carrés</button>
              <button type="button" className="btn small" onClick={() => setSquares((v) => !v)}>{squares ? "Voir de simples traits" : "Voir les carrés"}</button>
            </div>

            <div className="row control-block">
              <button type="button" className="btn small" onClick={() => { interrupt(); load(data.kind, data.seed + 1); setStart(line); stepper.go(1); }}>Nouveau tirage</button>
            </div>
          </div>

          <ResultCard headline={["Perte de votre droite", fr(loss)]} reading={lineReading(loss, floor)}
            figures={[
              ["Perte minimale", fr(floor), "train"],
              ["Pente estimée β̂", fr(best.b)],
              ["R²", fr(best.r2)],
              ["Erreur type classique", fr(best.se)],
              ["Erreur type de White", fr(best.seWhite)],
            ]} />

          <div className="panel">
            <h3>Casse le modèle</h3>
            <div className="breaks">
              <button type="button" className="btn primary" onClick={() => breakWith("outlier")}>Ajouter un point aberrant</button>
              <button type="button" className="btn" onClick={() => breakWith("bell")}>Une relation en cloche</button>
              <button type="button" className="btn" onClick={() => breakWith("walk")}>Deux marches aléatoires</button>
              <button type="button" className="btn" onClick={() => breakWith("funnel")}>Un bruit qui grandit avec x</button>
            </div>
            {verdict && <p className="verdict" role="status">{verdict}</p>}
          </div>
        </aside>
      </div>

      <div className="explain">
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
        <p className="source">
          Source : Introduction to Machine Learning, séance 2. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
          <Link to="/regression">Voir aussi la première fiche de régression</Link>
        </p>
      </div>
    </>
  );
}

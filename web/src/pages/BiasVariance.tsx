import { useMemo, useRef, useState, type JSX, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { LabHead } from "../components/lab/LabHead";
import { PlayBar } from "../components/lab/PlayBar";
import { Plot } from "../components/lab/Plot";
import { ResultCard } from "../components/lab/ResultCard";
import { SemiLog } from "../components/lab/SemiLog";
import { Term } from "../components/lab/Term";
import { useStepper } from "../components/lab/useStepper";
import { AMBER, BG, CORAL, cx, cy, dataX, MINT, MUTED, SKY, TEXT, curve } from "../components/lab/view";
import { decomposeAt, errorByDegree, repeatedFits } from "../lib/demos/foundations";
import { truth } from "../lib/demos/penalized";
import { fr } from "../lib/format";
import { biasReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const DRAWS = 60;
const SHOWN_AT_START = 8;
const REFERENCE_DRAWS = 200;
const DEGREES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const START = { degree: 3, n: 15, noise: 0.27, x0: 0.55 };

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

export default function BiasVariance(): JSX.Element {
  useDocumentTitle("Atlas — Biais et variance");

  const [settings, setSettings] = useState(START);
  const [tab, setTab] = useState<"curves" | "degree">("curves");
  const [verdict, setVerdict] = useState<string | null>(null);
  const stepper = useStepper(SHOWN_AT_START, DRAWS, 450);
  const dragging = useRef(false);
  const { degree, n, noise, x0 } = settings;

  const fits = useMemo(() => repeatedFits(DRAWS, n, noise, degree), [n, noise, degree]);
  const shown = fits.slice(0, stepper.step);
  const latest = shown[shown.length - 1];
  const parts = decomposeAt(shown, x0, noise);
  const byDegree = useMemo(
    () => (tab === "degree" ? errorByDegree(DEGREES, REFERENCE_DRAWS, n, noise) : null),
    [tab, n, noise],
  );

  const set = (change: Partial<typeof START>) => {
    stepper.stop();
    setVerdict(null);
    setSettings((s) => ({ ...s, ...change }));
  };
  const reset = () => {
    set(START);
    stepper.go(SHOWN_AT_START);
  };
  const toggle = () => {
    setVerdict(null);
    setTab("curves");
    stepper.toggle();
  };
  const goTo = (step: number) => {
    setVerdict(null);
    setTab("curves");
    stepper.go(step);
  };

  const breakWith = (change: Partial<typeof START>, intro: string) => {
    const next = { ...settings, ...change };
    const before = decomposeAt(fits, x0, noise);
    const after = decomposeAt(repeatedFits(DRAWS, next.n, next.noise, next.degree), x0, next.noise);
    set(change);
    stepper.go(DRAWS);
    setTab("curves");
    setVerdict(
      `${intro} En x = ${fr(x0, 2)}, sur ${DRAWS} tirages : biais² ${fr(before.bias2, 4)} → ${fr(after.bias2, 4)}, variance ${fr(before.variance, 4)} → ${fr(after.variance, 4)}. ${
        after.bias2 > after.variance
          ? "Le biais domine : les courbes se ressemblent, mais passent à côté de la vraie relation."
          : "La variance domine : la courbe change beaucoup d'un échantillon à l'autre."
      }`,
    );
  };

  const moveTo = (event: PointerEvent<SVGSVGElement>) => {
    const [px] = svgPoint(event.currentTarget, event);
    set({ x0: clamp(dataX(px), -0.95, 0.95) });
  };
  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      dragging.current = true;
      moveTo(event);
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      if (dragging.current) moveTo(event);
    },
    onPointerUp: () => {
      dragging.current = false;
    },
  };

  const byHand = decomposeAt(fits.slice(0, Math.min(5, stepper.step)), x0, noise);
  const f0 = truth(x0);

  return (
    <>
      <LabHead to="/biais-variance" title="Biais et variance"
        lead="Refaites la même expérience avec d'autres données. Ce que le modèle rate toujours, c'est le biais. Ce qui change d'une fois à l'autre, c'est la variance." />

      <div className="lab">
        <section className="stage panel" aria-label="Graphique">
          <div className="stage-top">
            <div className="seg" role="tablist" aria-label="Graphique affiché">
              <button type="button" role="tab" aria-selected={tab === "curves"} onClick={() => setTab("curves")}>Les courbes, tirage après tirage</button>
              <button type="button" role="tab" aria-selected={tab === "degree"} onClick={() => setTab("degree")}>L'erreur selon le degré</button>
            </div>
            <p className="hint">
              {tab === "curves" ? "Glissez sur le graphique pour déplacer la verticale x₀." : "Cliquez pour choisir un degré. Échelle logarithmique."}
            </p>
          </div>

          {tab === "curves" || !byDegree ? (
            <>
              <Plot label="Courbes ajustées sur des échantillons successifs" handlers={handlers}>
                {shown.slice(0, -1).map((r, i) => <polyline key={i} points={curve(r.f)} fill="none" stroke={CORAL} strokeWidth={1.2} opacity={0.22} />)}
                {latest.sample.map((p, i) => <circle key={i} cx={cx(p.x)} cy={cy(p.y)} r={4.5} fill={SKY} stroke={BG} strokeWidth={1.5} />)}
                <polyline points={curve(latest.f)} fill="none" stroke={CORAL} strokeWidth={2.5} />
                <polyline points={curve((x) => shown.reduce((s, r) => s + r.f(x), 0) / shown.length)} fill="none" stroke={TEXT} strokeWidth={3.5} />
                <polyline points={curve(truth)} fill="none" stroke={MINT} strokeWidth={2.5} strokeDasharray="7 6" />
                <line x1={cx(x0)} x2={cx(x0)} y1={0} y2={430} stroke={AMBER} strokeWidth={1.5} />
                {parts.predictions.map((v, i) => <circle key={i} cx={cx(x0)} cy={clamp(cy(v), -999, 999)} r={3} fill={AMBER} opacity={0.65} />)}
                <circle cx={cx(x0)} cy={clamp(cy(parts.mean), -999, 999)} r={6} fill={TEXT} stroke={BG} strokeWidth={2} />
                <circle cx={cx(x0)} cy={cy(f0)} r={6} fill={MINT} stroke={BG} strokeWidth={2} />
              </Plot>
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>un ajustement par échantillon</b></span>
                <span><i style={{ background: TEXT }} /><b>leur moyenne</b></span>
                <span><i style={{ background: MINT }} /><b>vraie relation</b></span>
                <span><i style={{ background: SKY }} /><b>dernier échantillon</b></span>
                <span><i style={{ background: AMBER }} /><b>prédictions en x₀</b></span>
              </div>
            </>
          ) : (
            <>
              <SemiLog degrees={DEGREES} selected={degree} label="Biais, variance et erreur en fonction du degré" onSelect={(d) => set({ degree: d })}
                series={[
                  { name: "erreur attendue", color: CORAL, values: byDegree.map((r) => r.total) },
                  { name: "biais²", color: SKY, values: byDegree.map((r) => r.bias2) },
                  { name: "variance", color: AMBER, values: byDegree.map((r) => r.variance) },
                  { name: "entraînement", color: MINT, values: byDegree.map((r) => r.training) },
                  { name: "bruit", color: MUTED, values: byDegree.map((r) => r.noise2), dashed: true },
                ]} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>erreur attendue sur du neuf</b></span>
                <span><i style={{ background: SKY }} /><b>biais²</b></span>
                <span><i style={{ background: AMBER }} /><b>variance</b></span>
                <span><i style={{ background: MINT }} /><b>erreur d'entraînement</b></span>
                <span><i style={{ background: MUTED }} /><b>bruit σ² (pointillés)</b></span>
              </div>
              <p className="muted small-text">Moyennes sur {REFERENCE_DRAWS} échantillons et sur x entre −0,9 et 0,9.</p>
            </>
          )}

          <PlayBar playing={stepper.running} onToggle={toggle} onBack={() => goTo(stepper.step - 1)} onForward={() => goTo(stepper.step + 1)}
            onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed} label={`tirage ${stepper.step} / ${DRAWS}`} />

          <h3>L'erreur attendue en x₀ = {fr(x0, 2)}, en trois morceaux</h3>
          <div className="stack" role="img" aria-label={`Bruit ${fr(parts.noise2, 4)}, biais au carré ${fr(parts.bias2, 4)}, variance ${fr(parts.variance, 4)}`}>
            {([["bruit", parts.noise2, MUTED], ["biais²", parts.bias2, SKY], ["variance", parts.variance, AMBER]] as const).map(([name, value, color]) => (
              <i key={name} style={{ flexGrow: value / parts.total, background: color }} />
            ))}
          </div>
          <div className="legend">
            <span><i style={{ background: MUTED }} /><b>bruit {fr(parts.noise2, 4)}</b></span>
            <span><i style={{ background: SKY }} /><b>biais² {fr(parts.bias2, 4)}</b></span>
            <span><i style={{ background: AMBER }} /><b>variance {fr(parts.variance, 4)}</b></span>
          </div>
        </section>

        <aside className="controls side-stack" aria-label="Réglages">
          <div className="panel">
            <label className="slider">
              <span className="slider-label"><span>Quel degré pour la courbe ?</span><output>{degree}</output></span>
              <input type="range" min={1} max={10} step={1} value={degree} aria-label="Quel degré pour la courbe ?" onChange={(e) => set({ degree: Number(e.target.value) })} />
              <span className="ends"><span>rigide</span><span>souple</span></span>
            </label>
            <label className="slider">
              <span className="slider-label"><span>Combien de points par échantillon ?</span><output>{n}</output></span>
              <input type="range" min={12} max={60} step={1} value={n} aria-label="Combien de points par échantillon ?" onChange={(e) => set({ n: Number(e.target.value) })} />
              <span className="ends"><span>peu</span><span>beaucoup</span></span>
            </label>
            <label className="slider">
              <span className="slider-label"><span>Quel niveau de bruit ?</span><output>{fr(noise, 2)}</output></span>
              <input type="range" min={0.05} max={0.6} step={0.01} value={noise} aria-label="Quel niveau de bruit ?" onChange={(e) => set({ noise: Number(e.target.value) })} />
              <span className="ends"><span>net</span><span>très bruité</span></span>
            </label>
            <label className="slider">
              <span className="slider-label"><span>Où mesurer l’erreur (x₀) ?</span><output>{fr(x0, 2)}</output></span>
              <input type="range" min={-0.95} max={0.95} step={0.01} value={x0} aria-label="Où mesurer l’erreur (x₀) ?" onChange={(e) => set({ x0: Number(e.target.value) })} />
            </label>
          </div>

          <ResultCard headline={["Erreur attendue en x₀", fr(parts.total, 4)]} reading={biasReading(shown.length, parts.bias2, parts.variance, parts.noise2)}
            figures={[
              ["Biais² en x₀", fr(parts.bias2, 4), "train"],
              ["Variance en x₀", fr(parts.variance, 4), "test"],
              ["Bruit σ²", fr(parts.noise2, 4)],
            ]} />

          <div className="panel">
            <h3>Casse le modèle</h3>
            <div className="breaks">
              <button type="button" className="btn primary" onClick={() => breakWith({ degree: 1 }, "Modèle trop rigide (degré 1).")}>Trop rigide</button>
              <button type="button" className="btn" onClick={() => breakWith({ degree: 10 }, "Modèle trop souple (degré 10).")}>Trop souple</button>
              <button type="button" className="btn" onClick={() => breakWith({ n: 12 }, "Échantillons de 12 points.")}>Très peu de données</button>
              <button type="button" className="btn" onClick={() => breakWith({ n: 60 }, "Échantillons de 60 points.")}>Beaucoup de données</button>
            </div>
            {verdict && <p className="verdict" role="status">{verdict}</p>}
          </div>
        </aside>
      </div>

      <div className="explain">
        <section>
          <h2>L'idée en mots simples</h2>
          <p>Un jeu de données n'est qu'un tirage parmi d'autres. Si l'on recommençait, on ajusterait une courbe un peu différente.</p>
          <p>Le biais mesure l'écart entre la courbe moyenne et la vraie relation : le modèle est trop rigide pour la représenter. La variance mesure l'agitation autour de cette moyenne : elle grandit avec la souplesse et diminue quand on a plus de points.</p>
          <p>Il reste le bruit, qu'aucun modèle ne peut battre. En finance, il forme la plus grande part de la variance des rendements, d'où l'avantage fréquent des modèles simples.</p>
        </section>
        <section>
          <h2>La formule, en direct</h2>
          <div className="formula panel">
            <Term expr={<>E(y<sub>0</sub> − f̂(x<sub>0</sub>))<sup>2</sup></>} name="erreur attendue" value={fr(parts.total, 4)} color={TEXT} />
            <span>=</span>
            <Term expr={<>σ<sup>2</sup></>} name="bruit" value={fr(parts.noise2, 4)} color={MUTED} />
            <span>+</span>
            <Term expr={<>(f(x<sub>0</sub>) − E f̂(x<sub>0</sub>))<sup>2</sup></>} name="biais²" value={fr(parts.bias2, 4)} color={SKY} />
            <span>+</span>
            <Term expr={<>E(f̂(x<sub>0</sub>) − E f̂(x<sub>0</sub>))<sup>2</sup></>} name="variance" value={fr(parts.variance, 4)} color={AMBER} />
          </div>
          <p className="muted small-text">Les espérances sont estimées par la moyenne sur les {stepper.step} tirages affichés. Le bruit est connu, puisque les données sont simulées.</p>
        </section>
        <section>
          <h2>Refaire le calcul à la main</h2>
          <p>Prenez les {byHand.predictions.length} premiers tirages et leurs prédictions en x₀ = {fr(x0, 2)}, où la vraie valeur est f(x₀) = {fr(f0)}.</p>
          <div className="panel hand">
            <table>
              <thead><tr><th scope="col">Tirage</th><th scope="col">f̂(x₀)</th><th scope="col">écart à la moyenne</th><th scope="col">écart au carré</th></tr></thead>
              <tbody>
                {byHand.predictions.map((v, i) => (
                  <tr key={i}><th scope="row">{i + 1}</th><td>{fr(v)}</td><td>{fr(v - byHand.mean)}</td><td>{fr((v - byHand.mean) ** 2, 4)}</td></tr>
                ))}
                <tr><th scope="row">Moyenne</th><td>{fr(byHand.mean)}</td><td colSpan={2}>variance = moyenne des carrés = {fr(byHand.variance, 4)}</td></tr>
                <tr><th scope="row">Biais²</th><td colSpan={3}>({fr(f0)} − {fr(byHand.mean)})² = {fr(byHand.bias2, 4)}</td></tr>
                <tr><th scope="row">Total</th><td colSpan={3}>{fr(byHand.noise2, 4)} + {fr(byHand.bias2, 4)} + {fr(byHand.variance, 4)} = {fr(byHand.total, 4)}</td></tr>
              </tbody>
            </table>
          </div>
        </section>
        <p className="source">
          Source : Introduction to Machine Learning, séance 1. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
          <Link to="/validation-croisee">Comment choisir le degré : la validation croisée</Link>
        </p>
      </div>
    </>
  );
}

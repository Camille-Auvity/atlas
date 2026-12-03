import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { ResultCard } from "../components/lab/ResultCard";
import { BowlPlot, LogLines, ParabolaPlot } from "../components/lab/descentCharts";
import { LabHead } from "../components/lab/LabHead";
import { PlayBar } from "../components/lab/PlayBar";
import { Term } from "../components/lab/Term";
import { useStepper } from "../components/lab/useStepper";
import { AMBER, CORAL, MINT, MUTED, SKY, TEXT } from "../components/lab/view";
import {
  descend, distance, eigen, gradient, makeDesign, parabola, parabolaPath, regime, stepsToShrink, stochastic, TARGET, worstFactor, type Beta,
} from "../lib/demos/descent";
import { fr } from "../lib/format";
import { batchReading, parabolaReading, planeReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

type Tab = "one" | "two" | "sgd";

const END = Number.MAX_SAFE_INTEGER;
const STEPS = { one: 30, two: 80 };
const FRAMES = 100;
const EPOCHS = 10;
const START = {
  eta: { one: 0.1, two: 0.45, sgd: 0.1 },
  start1: 0,
  start2: [-1.5, 2] as Beta,
  rho: 0.9,
  scale: 1,
  batch: 1,
  decay: false,
  sorted: false,
};
const HINTS: Record<Tab, string> = {
  one: "Cliquez ou glissez pour changer le point de départ.",
  two: "Cliquez ou glissez pour changer le point de départ. L'étoile est la solution MCO.",
  sgd: "En gris, la descente sur les 400 observations ; en corail, par paquets.",
};
/** The two correlation settings worked in the course, from their eigenvalues. */
const COURSE = [
  { name: "Variables peu corrélées", big: 1.17, small: 0.83 },
  { name: "Variables corrélées à 0,9", big: 1.9, small: 1.9 / 19.8 },
];

const pair = (b: Beta, digits = 2) => `(${fr(b[0], digits)} ; ${fr(b[1], digits)})`;
/** A loss or a distance, or the word for a path that has run away. */
const size = (v: number) => (Number.isFinite(v) && v < 1e6 ? fr(v) : "explose");
const steps = (n: number) => (Number.isFinite(n) ? `${n} pas` : "jamais");
/** The largest step that stays stable, taken at 85 %, as in the course. */
const comfortable = (big: number) => Math.round((0.85 / big) * 1000) / 1000;

export default function DescentLab(): JSX.Element {
  useDocumentTitle("Atlas — Descente de gradient");

  const [tab, setTab] = useState<Tab>("one");
  const [settings, setSettings] = useState(START);
  const [verdict, setVerdict] = useState<string | null>(null);
  const { start1, start2, rho, scale, batch, decay, sorted } = settings;
  const eta = settings.eta[tab];

  const design = useMemo(() => makeDesign(rho, scale), [rho, scale]);
  const axes = useMemo(() => eigen(design.A), [design]);
  const line = useMemo(() => parabolaPath(start1, settings.eta.one, STEPS.one), [start1, settings.eta.one]);
  const plane = useMemo(() => descend(design, start2, settings.eta.two, STEPS.two), [design, start2, settings.eta.two]);
  const noisy = useMemo(
    () => stochastic(design, start2, { batch, eta: settings.eta.sgd, epochs: EPOCHS, decay, sorted }),
    [design, start2, batch, settings.eta.sgd, decay, sorted],
  );
  const full = useMemo(() => stochastic(design, start2, { batch: design.x.length, eta: settings.eta.sgd, epochs: EPOCHS }), [design, start2, settings.eta.sgd]);

  const stepper = useStepper(END, tab === "sgd" ? FRAMES + 1 : STEPS[tab] + 1, tab === "one" ? 450 : tab === "two" ? 160 : 90);
  const frame = stepper.step - 1;
  const taken = tab === "sgd" ? Math.round((frame / FRAMES) * (noisy.path.length - 1)) : frame;
  const epoch = taken / noisy.perEpoch;
  const wholeEpoch = Math.min(EPOCHS, Math.floor(epoch + 1e-9));
  const b = line[Math.min(frame, STEPS.one)];
  const beta = tab === "sgd" ? noisy.path[taken] : plane[Math.min(frame, STEPS.two)];
  const slope = tab === "one" ? [2 * (b - TARGET)] : gradient(design, beta);

  const interrupt = () => {
    stepper.stop();
    setVerdict(null);
  };
  const open = (next: Tab) => {
    setTab(next);
    stepper.end();
  };
  const change = (next: Partial<typeof START>) => {
    interrupt();
    setSettings((s) => ({ ...s, ...next }));
    stepper.end();
  };
  const setEta = (value: number) => change({ eta: { ...settings.eta, [tab]: value } });
  const reset = () => {
    interrupt();
    setSettings(START);
    open("one");
  };

  const breakWith = (scenario: "big" | "small" | "valley" | "scale" | "constant" | "sorted") => {
    stepper.stop();
    const apply = (next: Tab, values: Partial<typeof START>) => {
      setSettings((s) => ({ ...s, ...values }));
      open(next);
    };
    if (scenario === "big" && tab === "one") {
      const path = parabolaPath(start1, 1.1, STEPS.one);
      apply("one", { eta: { ...settings.eta, one: 1.1 } });
      setVerdict(`Avec η = 1,1, chaque pas saute par-dessus le minimum et retombe 1,2 fois plus loin. Après ${STEPS.one} pas : b = ${fr(path[STEPS.one], 1)}, au lieu de 3.`);
    } else if (scenario === "big") {
      const value = Math.ceil((1.05 / axes.big) * 1000) / 1000;
      const path = descend(design, start2, value, STEPS.two);
      apply("two", { eta: { ...settings.eta, two: value } });
      setVerdict(
        `Le plafond est 1/λmax = ${fr(1 / axes.big)}. À η = ${fr(value)}, juste au-dessus, la direction raide explose : après ${STEPS.two} pas, la distance à la solution passe de ${fr(distance(start2, design.best), 1)} à ${fr(distance(path[STEPS.two], design.best), 1)}.`,
      );
    } else if (scenario === "small" && tab === "one") {
      const path = parabolaPath(start1, 0.01, STEPS.one);
      apply("one", { eta: { ...settings.eta, one: 0.01 } });
      setVerdict(`Avec η = 0,01, après ${STEPS.one} pas b n'est qu'à ${fr(path[STEPS.one], 2)}. Il faudrait ${steps(stepsToShrink(0.01, { big: 1, small: 1 }))} pour être 1 000 fois plus près du minimum.`);
    } else if (scenario === "small") {
      apply("two", { eta: { ...settings.eta, two: 0.02 } });
      setVerdict(`Avec η = 0,02, il faut ${steps(stepsToShrink(0.02, axes))} pour être 1 000 fois plus près de la solution, contre ${steps(stepsToShrink(comfortable(axes.big), axes))} avec η = ${fr(comfortable(axes.big))}.`);
    } else if (scenario === "valley") {
      const [round, narrow] = [0, 0.95].map((r) => eigen(makeDesign(r).A));
      apply("two", { rho: 0.95, scale: 1, eta: { ...settings.eta, two: comfortable(narrow.big) } });
      setVerdict(
        `À ρ = 0,95, la vallée est étroite : κ = ${fr(narrow.big / narrow.small, 1)}. Même au plus grand pas raisonnable, il faut ${steps(stepsToShrink(comfortable(narrow.big), narrow))} pour être 1 000 fois plus près, contre ${steps(stepsToShrink(comfortable(round.big), round))} sans corrélation.`,
      );
    } else if (scenario === "scale") {
      const [fair, raw] = [1, 5].map((s) => eigen(makeDesign(0.3, s).A));
      apply("two", { rho: 0.3, scale: 5, eta: { ...settings.eta, two: comfortable(raw.big) } });
      setVerdict(
        `La même relation, x₂ multiplié par 5 : κ passe de ${fr(fair.big / fair.small, 1)} à ${fr(raw.big / raw.small, 1)}, et le plus grand pas raisonnable de ${fr(comfortable(fair.big))} à ${fr(comfortable(raw.big))}. Il faut ${steps(stepsToShrink(comfortable(raw.big), raw))} au lieu de ${steps(stepsToShrink(comfortable(fair.big), fair))}. Standardisez avant de descendre.`,
      );
    } else if (scenario === "constant") {
      const [flat, shrinking] = [false, true].map((d) => stochastic(makeDesign(START.rho), START.start2, { batch: 1, eta: 0.1, epochs: EPOCHS, decay: d }));
      const late = flat.gaps.slice(-5);
      apply("sgd", { ...START, decay: false, eta: { ...settings.eta, sgd: 0.1 } });
      setVerdict(
        `Une observation par pas et η constant : sur les 5 dernières époques, l'écart au minimum saute entre ${fr(Math.min(...late))} et ${fr(Math.max(...late))}, le bruit ne s'éteint jamais. Avec un pas décroissant, il finit à ${fr(shrinking.gaps[EPOCHS])}. Essayez « décroissant ».`,
      );
    } else {
      const [shuffled, ordered] = [false, true].map((s) => stochastic(makeDesign(START.rho), START.start2, { batch: 32, eta: 0.1, epochs: EPOCHS, sorted: s }));
      apply("sgd", { ...START, batch: 32, sorted: true, eta: { ...settings.eta, sgd: 0.1 } });
      setVerdict(
        `Observations triées selon y et jamais mélangées : après ${EPOCHS} époques, l'écart au minimum vaut ${fr(ordered.gaps[EPOCHS])}, contre ${fr(shuffled.gaps[EPOCHS])} avec des paquets tirés au hasard. Un paquet trié n'est pas représentatif.`,
      );
    }
  };

  const factor = 1 - 2 * settings.eta.one;
  const label = tab === "sgd" ? `époque ${fr(epoch, 1)} / ${EPOCHS}` : `pas ${frame} / ${STEPS[tab]}`;
  const rows = tab === "one" ? line.slice(0, 4) : plane.slice(0, 4);

  return (
    <>
      <LabHead to="/descente-de-gradient" title="Descente de gradient"
        lead="Pas de formule pour le minimum : on descend la pente, un pas à la fois. Réglez la taille du pas et regardez-le converger, osciller ou exploser." />

      <div className="lab">
        <section className="stage panel" aria-label="Graphique">
          <div className="stage-top">
            <div className="seg" role="tablist" aria-label="Graphique affiché">
              <button type="button" role="tab" aria-selected={tab === "one"} onClick={() => open("one")}>Une variable</button>
              <button type="button" role="tab" aria-selected={tab === "two"} onClick={() => open("two")}>Deux coefficients</button>
              <button type="button" role="tab" aria-selected={tab === "sgd"} onClick={() => open("sgd")}>Par paquets</button>
            </div>
            <p className="hint">{HINTS[tab]}</p>
          </div>

          {tab === "one" && (
            <>
              <ParabolaPlot path={line} count={frame} onStart={(value) => change({ start1: value })} />
              <div className="legend">
                <span><i style={{ background: MINT }} /><b>perte (b − 3)²</b></span>
                <span><i style={{ background: CORAL }} /><b>pas successifs</b></span>
                <span><i style={{ background: AMBER }} /><b>pente sous le point</b></span>
              </div>
            </>
          )}
          {tab === "two" && (
            <>
              <BowlPlot design={design} axes={axes} onStart={(value) => change({ start2: value })}
                trails={[{ name: "descente", points: plane.slice(0, frame + 1), color: CORAL, dots: true }]} />
              <h3>La distance à la solution</h3>
              <LogLines label="Distance à la solution selon le pas" xName="pas" span={STEPS.two} count={frame}
                series={[{ name: "distance", color: CORAL, values: plane.map((p) => distance(p, design.best)) }]} />
            </>
          )}
          {tab === "sgd" && (
            <>
              <BowlPlot design={design} axes={axes} onStart={(value) => change({ start2: value })}
                trails={[
                  { name: "complète", points: full.path.slice(0, wholeEpoch + 1), color: MUTED, width: 3, dots: true },
                  { name: "paquets", points: noisy.path.slice(0, taken + 1), color: CORAL, width: batch === 1 ? 1 : 2 },
                ]} />
              <h3>La perte au-dessus de son minimum, après chaque époque</h3>
              <LogLines label="Écart au minimum selon l'époque" xName="époque" span={EPOCHS} count={wholeEpoch}
                series={[
                  { name: "paquets", color: CORAL, values: noisy.gaps },
                  { name: "complète", color: MUTED, values: full.gaps, dashed: true },
                ]} />
            </>
          )}

          <PlayBar playing={stepper.running} onToggle={() => { setVerdict(null); stepper.toggle(); }}
            onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
            onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed} label={label} />
        </section>

        <aside className="controls side-stack" aria-label="Réglages">
          <div className="panel">
            <label className="slider">
              <span className="slider-label"><span>Quelle taille de pas (η) ?</span><output>{fr(eta)}</output></span>
              <input type="range" min={0.005} max={1.2} step={0.001} value={eta} aria-label="Quelle taille de pas (η) ?" onChange={(e) => setEta(Number(e.target.value))} />
              <span className="ends"><span>prudent</span><span>trop grand</span></span>
            </label>
            {tab !== "one" && (
              <>
                <label className="slider control-block">
                  <span className="slider-label"><span>Quelle corrélation entre x₁ et x₂ (ρ) ?</span><output>{fr(rho, 2)}</output></span>
                  <input type="range" min={-0.95} max={0.95} step={0.05} value={rho} aria-label="Quelle corrélation entre x₁ et x₂ (ρ) ?" onChange={(e) => change({ rho: Number(e.target.value) })} />
                  <span className="ends"><span>−0,95</span><span>0,95</span></span>
                </label>
                <div className="control-block">
                  <span className="slider-label">Quelle échelle pour x₂ ?</span>
                  <div className="seg" role="group" aria-label="Quelle échelle pour x₂ ?">
                    {[1, 3, 5].map((s) => <button key={s} type="button" aria-pressed={scale === s} onClick={() => change({ scale: s })}>{s === 1 ? "standardisée" : `× ${s}`}</button>)}
                  </div>
                </div>
              </>
            )}
            {tab === "sgd" && (
              <>
                <div className="control-block">
                  <span className="slider-label">Combien d’observations par pas ?</span>
                  <div className="seg" role="group" aria-label="Combien d’observations par pas ?">
                    {[1, 32, 400].map((s) => <button key={s} type="button" aria-pressed={batch === s} onClick={() => change({ batch: s })}>{s === 400 ? "les 400" : s}</button>)}
                  </div>
                </div>
                <div className="control-block">
                  <span className="slider-label">Et le pas, au fil des époques ?</span>
                  <div className="seg" role="group" aria-label="Et le pas, au fil des époques ?">
                    <button type="button" aria-pressed={!decay} onClick={() => change({ decay: false })}>constant</button>
                    <button type="button" aria-pressed={decay} onClick={() => change({ decay: true })}>décroissant</button>
                  </div>
                </div>
                <div className="control-block">
                  <span className="slider-label">Dans quel ordre les observations ?</span>
                  <div className="seg" role="group" aria-label="Dans quel ordre les observations ?">
                    <button type="button" aria-pressed={!sorted} onClick={() => change({ sorted: false })}>mélangées</button>
                    <button type="button" aria-pressed={sorted} onClick={() => change({ sorted: true })}>triées selon y</button>
                  </div>
                </div>
              </>
            )}
          </div>

          {tab === "one" && (
            <ResultCard headline={[`b après ${frame} pas`, fr(b, 3)]} reading={parabolaReading(b, factor)}
              figures={[
                ["Perte (b − 3)²", fr(parabola(b)), "train"],
                ["Facteur 1 − 2η", fr(factor)],
                ["Descente", regime(factor)],
              ]} />
          )}
          {tab === "two" && (
            <ResultCard wide headline={["Distance à la solution", size(distance(beta, design.best))]}
              reading={planeReading(settings.eta.two, 1 / axes.big, distance(beta, design.best), distance(start2, design.best))}
              figures={[
                ["Pas maximal 1/λmax", fr(1 / axes.big)],
                ["Conditionnement κ", fr(axes.big / axes.small, 1)],
                ["Pour être 1 000 fois plus près", steps(stepsToShrink(settings.eta.two, axes)), "test"],
              ]} />
          )}
          {tab === "sgd" && (
            <ResultCard headline={["Écart au minimum, par paquets", size(noisy.gaps[wholeEpoch])]}
              reading={batchReading(wholeEpoch, batch, noisy.gaps[wholeEpoch], full.gaps[wholeEpoch])}
              figures={[
                ["Écart, sur les 400", size(full.gaps[wholeEpoch])],
                ["Pas par époque", noisy.perEpoch],
                ["Pas effectués", taken],
                ["Pas maximal, sur les 400", fr(1 / axes.big)],
              ]} />
          )}

          <div className="panel">
            <h3>Casse le modèle</h3>
            <div className="breaks">
              <button type="button" className="btn primary" onClick={() => breakWith("big")}>Un pas trop grand</button>
              <button type="button" className="btn" onClick={() => breakWith("small")}>Un pas trop petit</button>
              <button type="button" className="btn" onClick={() => breakWith("valley")}>Une vallée étroite</button>
              <button type="button" className="btn" onClick={() => breakWith("scale")}>Oublier de standardiser</button>
              <button type="button" className="btn" onClick={() => breakWith("constant")}>Garder un pas constant</button>
              <button type="button" className="btn" onClick={() => breakWith("sorted")}>Ne pas mélanger les données</button>
            </div>
            {verdict && <p className="verdict" role="status">{verdict}</p>}
          </div>
        </aside>
      </div>

      <div className="explain">
        <section>
          <h2>L'idée en mots simples</h2>
          <p>On descend une vallée dans le brouillard : on ne voit que la pente sous ses pieds. On fait un pas vers le bas, on regarde à nouveau, on recommence. La taille du pas, η, décide de tout.</p>
          <p>Avec plusieurs coefficients, la direction la plus raide limite la taille du pas et la direction la plus plate fixe la vitesse. Des variables corrélées ou mal mises à l'échelle creusent une vallée longue et étroite.</p>
          <p>La descente par paquets estime la pente sur un échantillon tiré au hasard : chaque pas coûte bien moins cher, mais il est bruité. Les réseaux de neurones s'entraînent avec Adam, une variante qui adapte le pas de chaque paramètre.</p>
        </section>
        <section>
          <h2>La formule, en direct</h2>
          <div className="formula panel">
            <Term expr={<>β<sub>k+1</sub></>} name="point suivant" color={CORAL}
              value={tab === "one" ? fr(b - eta * slope[0]) : pair([beta[0] - eta * slope[0], beta[1] - eta * slope[1]])} />
            <span>=</span>
            <Term expr={<>β<sub>k</sub></>} name="point actuel" value={tab === "one" ? fr(b) : pair(beta)} color={TEXT} />
            <span>−</span>
            <Term expr={<>η</>} name="taille du pas" value={fr(eta)} color={AMBER} />
            <span>×</span>
            <Term expr={<>∇L(β<sub>k</sub>)</>} name="pente" value={tab === "one" ? fr(slope[0]) : pair([slope[0], slope[1]])} color={SKY} />
          </div>
          <p className="muted small-text">
            {tab === "one"
              ? "Ici L(b) = (b − 3)², de pente 2(b − 3)."
              : "Ici L(β) = (1/n)‖y − Xβ‖², de pente −(2/n)Xᵀ(y − Xβ), calculée sur les 400 observations."}
          </p>
        </section>
        <section>
          <h2>Refaire le calcul à la main</h2>
          <p>Les trois premiers pas depuis votre point de départ{tab === "one" ? "" : ", sur les 400 observations"}.</p>
          <div className="panel hand">
            <table aria-label="Les trois premiers pas">
              <thead><tr><th scope="col">Pas</th><th scope="col">point</th><th scope="col">pente</th><th scope="col">point − η × pente</th></tr></thead>
              <tbody>
                {rows.slice(0, 3).map((point, k) => (
                  <tr key={k}>
                    <th scope="row">{k + 1}</th>
                    <td>{typeof point === "number" ? fr(point) : pair(point)}</td>
                    <td>{typeof point === "number" ? fr(2 * (point - TARGET)) : pair(gradient(design, point))}</td>
                    <td>{typeof point === "number" ? fr(rows[k + 1] as number) : pair(rows[k + 1] as Beta)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>La vitesse se lit dans les valeurs propres de XᵀX/n. Avec un pas égal à 85 % de 1/λmax, les deux cas du cours donnent :</p>
          <div className="panel hand">
            <table aria-label="Vitesse selon les valeurs propres">
              <thead><tr><th scope="col">Cas</th><th scope="col">λmax, λmin</th><th scope="col">κ</th><th scope="col">facteur le plus lent</th><th scope="col">pour ÷ 1 000</th></tr></thead>
              <tbody>
                {COURSE.map((c) => (
                  <tr key={c.name}>
                    <th scope="row">{c.name}</th>
                    <td>{fr(c.big, 2)} ; {fr(c.small, 2)}</td>
                    <td>{fr(c.big / c.small, 1)}</td>
                    <td>{fr(worstFactor(0.85 / c.big, c))}</td>
                    <td>{steps(stepsToShrink(0.85 / c.big, c))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <p className="source">
          Source : Introduction to Machine Learning, séance 5. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
          <Link to="/gradient-et-neurones">Voir aussi la première fiche sur la descente de gradient</Link>
        </p>
      </div>
    </>
  );
}

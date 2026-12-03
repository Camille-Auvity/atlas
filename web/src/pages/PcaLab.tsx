import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Curves } from "../components/lab/Curves";
import { LabHead } from "../components/lab/LabHead";
import { ResultCard } from "../components/lab/ResultCard";
import { CloudPlot, LoadingsPlot, MonthPlot, ScorePlot, ShareBars } from "../components/lab/pcaCharts";
import { PlayBar } from "../components/lab/PlayBar";
import { Term } from "../components/lab/Term";
import { useStepper } from "../components/lab/useStepper";
import { AMBER, CORAL, LOADING_COLORS, MINT, SKY, TEXT } from "../components/lab/view";
import {
  correlation, MATURITIES, pca, planePca, rateCloud, rebuild, rebuildError, scoreOf, standardizePlane, varianceAlong, yieldChanges, yieldLevels,
  type Pca, type Point2,
} from "../lib/demos/pca";
import { fr } from "../lib/format";
import { angleReading, componentsReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

type Tab = "two" | "curve";
type Curve = { data: "changes" | "levels"; era: "usual" | "new"; weights: "old" | "own" };

const ANGLES = Array.from({ length: 61 }, (_, i) => i * 3);
const CRISIS: Point2 = [150, -150];
const USUAL: Curve = { data: "changes", era: "usual", weights: "old" };
const HINTS: Record<Tab, string> = {
  two: "Faites tourner la droite ambre, glissez un mois, double-clic pour en ajouter ou en retirer.",
  curve: "Glissez un point pour dessiner votre propre mouvement de courbe.",
};

const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;
const degrees = (v: number) => `${fr(v, 0)}°`;

/** The cloud as it is analysed: possibly with the 2-year rate in % and standardized. */
function analysed(raw: Point2[], mixed: boolean, standard: boolean): Point2[] {
  const units: Point2[] = mixed ? raw.map(([a, b]) => [a / 100, b]) : raw;
  return standard ? standardizePlane(units) : units;
}

function curveData(seed: number) {
  const changes = yieldChanges(seed);
  return { changes, levels: yieldLevels(changes), later: yieldChanges(seed + 100, 200, "new"), usual: pca(changes) };
}

/** Share of the variance of `rows` found along each of the first components of `model`. */
function sharesOn(model: Pca, rows: number[][], count = 8): number[] {
  const total = pca(rows).values.reduce((t, v) => t + v, 0);
  return Array.from({ length: count }, (_, k) => {
    const scores = rows.map((r) => scoreOf(model, r, k));
    const mean = scores.reduce((t, v) => t + v, 0) / scores.length;
    return scores.reduce((t, v) => t + (v - mean) ** 2, 0) / (scores.length - 1) / total;
  });
}

/** The month whose shape the first component alone misses the most. */
function shapiest(model: Pca, rows: number[][]): number {
  const missed = rows.map((r) => rebuild(model, r, 1).reduce((t, v, j) => t + Math.abs(v - rebuild(model, r, 3)[j]), 0));
  return missed.indexOf(Math.max(...missed));
}

const monthError = (row: number[], back: number[]) => row.reduce((t, v, j) => t + Math.abs(v - back[j]), 0) / row.length;

function chosen(sets: ReturnType<typeof curveData>, curve: Curve) {
  const rows = curve.data === "levels" ? sets.levels : curve.era === "new" ? sets.later : sets.changes;
  const own = rows === sets.changes ? sets.usual : pca(rows);
  const model = curve.data === "changes" && curve.era === "new" && curve.weights === "old" ? sets.usual : own;
  return { rows, model };
}

export default function PcaLab(): JSX.Element {
  useDocumentTitle("Atlas — Analyse en composantes");

  const [tab, setTab] = useState<Tab>("two");
  const [raw, setRaw] = useState(() => rateCloud());
  const [mixed, setMixed] = useState(false);
  const [standard, setStandard] = useState(false);
  const [seed, setSeed] = useState(1);
  const [cloudSeed, setCloudSeed] = useState(4);
  const sets = useMemo(() => curveData(seed), [seed]);
  const [curve, setCurve] = useState(USUAL);
  const [month, setMonth] = useState(() => shapiest(sets.usual, sets.changes));
  const [drawn, setDrawn] = useState<number[] | null>(null);
  const [verdict, setVerdict] = useState<string | null>(null);

  const spin = useStepper(16, ANGLES.length, 90);
  const build = useStepper(4, 9, 700);
  const stepper = tab === "two" ? spin : build;
  const angle = ANGLES[spin.step - 1];
  const kept = build.step - 1;

  const points = useMemo(() => analysed(raw, mixed, standard), [raw, mixed, standard]);
  const plane = useMemo(() => planePca(points), [points]);
  const reach = standard ? 3.5 : Math.max(100, ...points.map((p) => Math.abs(p[1]) * 1.08));

  const { rows, model } = useMemo(() => chosen(sets, curve), [sets, curve]);
  const shares = useMemo(() => sharesOn(model, rows), [model, rows]);
  const at = Math.min(month, rows.length - 1);
  const actual = drawn ?? rows[at];
  const rebuilt = rebuild(model, actual, kept);
  const overall = useMemo(() => rebuildError(model, rows, kept), [model, rows, kept]);
  const typical = useMemo(() => Math.sqrt(pca(rows).values.reduce((t, v) => t + v, 0) / MATURITIES.length), [rows]);
  const scores = useMemo(() => rows.map((r) => scoreOf(model, r, 0)), [model, rows]);
  const dated = useMemo(() => correlation(scores, scores.map((_, i) => i)), [scores]);
  const range = useMemo(() => {
    const row = rows[at];
    if (curve.data === "levels") return { low: Math.floor(Math.min(...row) / 100 - 1) * 100, high: Math.ceil(Math.max(...row) / 100 + 1) * 100 };
    const high = Math.max(80, Math.ceil((1.4 * Math.max(...row.map(Math.abs))) / 20) * 20);
    return { low: -high, high };
  }, [rows, at, curve.data]);

  /** The course's own figures, on the 30 Treasury yields, next to ours. */
  const ours = useMemo(() => ({ shares: sets.usual.shares.slice(0, 3), error: rebuildError(sets.usual, sets.changes, 3) }), [sets]);

  const interrupt = () => {
    spin.stop();
    build.stop();
    setVerdict(null);
  };
  const turn = (value: number) => {
    interrupt();
    spin.go(Math.round(value / 3) + 1);
  };
  const keep = (k: number) => {
    interrupt();
    build.go(Math.min(8, k) + 1);
  };
  const pickMonth = (m: number) => {
    interrupt();
    setDrawn(null);
    setMonth(m);
  };
  const changeCurve = (next: Partial<Curve>) => {
    interrupt();
    setDrawn(null);
    setCurve((c) => ({ ...c, ...next }));
  };
  const move = (index: number, x: number, y: number) => {
    interrupt();
    setRaw((data) => {
      const units: Point2[] = mixed ? data.map(([a, b]) => [a / 100, b]) : data;
      let [ux, uy] = [x, y];
      if (standard) {
        const stats = planePca(units);
        [ux, uy] = [stats.mean[0] + x * Math.sqrt(stats.a), stats.mean[1] + y * Math.sqrt(stats.d)];
      }
      return data.map((p, i) => (i === index ? [mixed ? ux * 100 : ux, uy] : p));
    });
  };
  const toggle = (index: number, x: number, y: number) => {
    interrupt();
    if (index >= 0) setRaw((data) => (data.length > 10 ? data.filter((_, i) => i !== index) : data));
    else if (!standard) setRaw((data) => [...data, [mixed ? x * 100 : x, y]]);
  };
  const reset = () => {
    interrupt();
    setTab("two");
    setRaw(rateCloud());
    setCloudSeed(4);
    setMixed(false);
    setStandard(false);
    setSeed(1);
    const fresh = curveData(1);
    setCurve(USUAL);
    setDrawn(null);
    setMonth(shapiest(fresh.usual, fresh.changes));
    spin.go(16);
    build.go(4);
  };

  const breakWith = (scenario: "units" | "crisis" | "single" | "levels" | "era") => {
    spin.stop();
    build.stop();
    if (scenario === "units" || scenario === "crisis") {
      const base = rateCloud(cloudSeed);
      const next: Point2[] = scenario === "crisis" ? [...base, CRISIS] : base;
      const units = scenario === "units";
      const found = planePca(analysed(next, units, false));
      setTab("two");
      setRaw(next);
      setMixed(units);
      setStandard(false);
      spin.go(Math.round(found.angle / 3) + 1);
      if (units) {
        const fair = planePca(analysed(next, true, true));
        setVerdict(`Le taux à 2 ans passe en % : ses nombres deviennent 100 fois plus petits. PC1 se couche à ${degrees(found.angle)}, sur le seul 10 ans, et « explique » ${percent(found.share)}. Choisissez « standardisées » : PC1 revient à ${degrees(fair.angle)} avec ${percent(fair.share)}.`);
      } else {
        const calm = planePca(base);
        setVerdict(`Un seul mois de crise ajouté aux ${base.length} (2 ans +150 pb, 10 ans −150 pb) : la variance le long de PC2 passe de ${fr(calm.small, 0)} à ${fr(found.small, 0)} pb², et la part de PC1 tombe de ${percent(calm.share)} à ${percent(found.share)}.`);
      }
      return;
    }
    setTab("curve");
    setDrawn(null);
    if (scenario === "single") {
      const m = shapiest(sets.usual, sets.changes);
      const row = sets.changes[m];
      setCurve(USUAL);
      setMonth(m);
      build.go(2);
      setVerdict(`Mois ${m + 1} : avec le seul niveau, l'erreur moyenne vaut ${fr(monthError(row, rebuild(sets.usual, row, 1)), 1)} pb ; avec le niveau, la pente et la courbure, ${fr(monthError(row, rebuild(sets.usual, row, 3)), 1)} pb. Ajoutez les composantes une à une.`);
    } else if (scenario === "levels") {
      const next: Curve = { ...USUAL, data: "levels" };
      const found = chosen(sets, next);
      const time = found.rows.map((_, i) => i);
      setCurve(next);
      setMonth(0);
      build.go(2);
      setVerdict(`Sur les niveaux, PC1 « explique » ${percent(found.model.shares[0])}, contre ${percent(sets.usual.shares[0])} sur les variations. Son score a une corrélation de ${fr(correlation(found.rows.map((r) => scoreOf(found.model, r, 0)), time), 2)} avec la date : il décrit surtout la dérive des taux. Travaillez sur les variations.`);
    } else {
      const next: Curve = { data: "changes", era: "new", weights: "old" };
      setCurve(next);
      setMonth(shapiest(sets.usual, sets.later));
      build.go(4);
      setVerdict(`Les poids appris sur l'époque habituelle reconstruisent la nouvelle (taux courts bloqués, très long terme autonome) avec ${fr(rebuildError(sets.usual, sets.later, 3), 1)} pb d'erreur moyenne, contre ${fr(rebuildError(pca(sets.later), sets.later, 3), 1)} pb avec des poids réestimés. Les poids ne sont pas éternels.`);
    }
  };

  const radians = (angle * Math.PI) / 180;
  const names: [string, string] = standard ? ["2 ans (écarts-types)", "10 ans (écarts-types)"] : [mixed ? "variation du 2 ans (%)" : "variation du 2 ans (pb)", "variation du 10 ans (pb)"];

  return (
    <>
      <LabHead to="/acp" title="Analyse en composantes (PCA)"
        lead="Trente taux qui bougent ensemble, résumés par trois nombres. Cherchez la direction où les données varient le plus, puis reconstruisez la courbe." />

      <div className="lab">
        <section className="stage panel" aria-label="Graphique">
          <div className="stage-top">
            <div className="seg" role="tablist" aria-label="Graphique affiché">
              <button type="button" role="tab" aria-selected={tab === "two"} onClick={() => { interrupt(); setTab("two"); }}>Deux taux</button>
              <button type="button" role="tab" aria-selected={tab === "curve"} onClick={() => { interrupt(); setTab("curve"); }}>La courbe entière</button>
            </div>
            <p className="hint">{HINTS[tab]}</p>
          </div>

          {tab === "two" ? (
            <>
              <CloudPlot points={points} mean={plane.mean} angle={angle} first={plane.angle} reach={reach} names={names}
                onTurn={turn} onMove={move} onToggle={toggle} />
              <div className="legend">
                <span><i style={{ background: SKY }} /><b>un mois</b></span>
                <span><i style={{ background: AMBER }} /><b>direction choisie et projections</b></span>
                <span><i style={{ background: CORAL }} /><b>PC1 (pointillés)</b></span>
              </div>
            </>
          ) : (
            <>
              <MonthPlot actual={actual} rebuilt={rebuilt} low={range.low} high={range.high}
                onDrag={(j, value) => { interrupt(); setDrawn((d) => (d ?? rows[at]).map((v, i) => (i === j ? value : v))); }} />
              <div className="legend">
                <span><i style={{ background: SKY }} /><b>{drawn ? "votre courbe" : curve.data === "levels" ? "niveaux du mois (pb)" : "variations du mois (pb)"}</b></span>
                <span><i style={{ background: CORAL }} /><b>reconstruite avec {kept} composante{kept > 1 ? "s" : ""}</b></span>
              </div>
            </>
          )}

          <PlayBar playing={stepper.running} onToggle={() => { setVerdict(null); stepper.toggle(); }}
            onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
            onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
            label={tab === "two" ? `direction à ${degrees(angle)}` : `${kept} composante${kept > 1 ? "s" : ""} sur 30`} />

          {tab === "two" ? (
            <>
              <h3>La variance des projections, direction par direction</h3>
              <Curves xs={ANGLES} selected={angle} xName="angle (°)" label="Variance selon l'angle de la direction" format={(v) => fr(v, plane.big > 20 ? 0 : 1)}
                onSelect={turn} marks={[{ x: ANGLES[Math.round(plane.angle / 3)], text: `maximum : PC1 à ${degrees(plane.angle)}` }]}
                lines={[{ name: "variance", color: AMBER, values: ANGLES.map((d) => varianceAlong(plane, d)) }]} />
            </>
          ) : (
            <>
              <h3>Part de variance de chaque composante</h3>
              <ShareBars shares={shares} kept={kept} onPick={keep} />
              <div className="legend"><span><i style={{ background: MINT }} /><b>part cumulée (pointillés)</b></span></div>
              <h3>Les poids, maturité par maturité</h3>
              <LoadingsPlot vectors={model.vectors} kept={kept} />
              <div className="legend">
                {["PC1 : niveau", "PC2 : pente", "PC3 : courbure"].map((name, k) => (
                  <span key={name}><i style={{ background: LOADING_COLORS[k] }} /><b>{curve.data === "levels" ? `PC${k + 1}` : name}</b></span>
                ))}
              </div>
              <h3>Le score de PC1, mois après mois</h3>
              <ScorePlot scores={scores} month={at} onPick={pickMonth} />
            </>
          )}
        </section>

        <aside className="controls side-stack" aria-label="Réglages">
          <div className="panel">
            {tab === "two" ? (
              <>
                <label className="slider">
                  <span className="slider-label"><span>Dans quelle direction regarder ?</span><output>{degrees(angle)}</output></span>
                  <input type="range" min={0} max={180} step={3} value={angle} aria-label="Dans quelle direction regarder ?" onChange={(e) => turn(Number(e.target.value))} />
                  <span className="ends"><span>2 ans seul</span><span>180°</span></span>
                </label>
                <div className="control-block">
                  <span className="slider-label">Quelle unité pour le taux à 2 ans ?</span>
                  <div className="seg" role="group" aria-label="Quelle unité pour le taux à 2 ans ?">
                    <button type="button" aria-pressed={!mixed} onClick={() => { interrupt(); setMixed(false); }}>points de base</button>
                    <button type="button" aria-pressed={mixed} onClick={() => { interrupt(); setMixed(true); }}>%</button>
                  </div>
                </div>
                <div className="control-block">
                  <span className="slider-label">Brutes ou standardisées ?</span>
                  <div className="seg" role="group" aria-label="Brutes ou standardisées ?">
                    <button type="button" aria-pressed={!standard} onClick={() => { interrupt(); setStandard(false); }}>brutes</button>
                    <button type="button" aria-pressed={standard} onClick={() => { interrupt(); setStandard(true); }}>standardisées</button>
                  </div>
                </div>
                <button type="button" className="btn small control-block" onClick={() => turn(plane.angle)}>Aller sur PC1</button>
              </>
            ) : (
              <>
                <label className="slider">
                  <span className="slider-label"><span>Combien de composantes garder ?</span><output>{kept}</output></span>
                  <input type="range" min={0} max={8} step={1} value={kept} aria-label="Combien de composantes garder ?" onChange={(e) => keep(Number(e.target.value))} />
                  <span className="ends"><span>la moyenne seule</span><span>8</span></span>
                </label>
                <label className="slider control-block">
                  <span className="slider-label"><span>Quel mois regarder ?</span><output>{at + 1} / {rows.length}</output></span>
                  <input type="range" min={1} max={rows.length} step={1} value={at + 1} aria-label="Quel mois regarder ?" onChange={(e) => pickMonth(Number(e.target.value) - 1)} />
                </label>
                <div className="control-block">
                  <span className="slider-label">Quelles données analyser ?</span>
                  <div className="seg" role="group" aria-label="Quelles données analyser ?">
                    <button type="button" aria-pressed={curve.data === "changes"} onClick={() => changeCurve({ data: "changes" })}>variations</button>
                    <button type="button" aria-pressed={curve.data === "levels"} onClick={() => changeCurve({ data: "levels", era: "usual" })}>niveaux</button>
                  </div>
                </div>
                {curve.data === "changes" && (
                  <div className="control-block">
                    <span className="slider-label">Quelle époque ?</span>
                    <div className="seg" role="group" aria-label="Quelle époque ?">
                      <button type="button" aria-pressed={curve.era === "usual"} onClick={() => changeCurve({ era: "usual" })}>habituelle</button>
                      <button type="button" aria-pressed={curve.era === "new"} onClick={() => changeCurve({ era: "new" })}>nouvelle</button>
                    </div>
                  </div>
                )}
                {curve.data === "changes" && curve.era === "new" && (
                  <div className="control-block">
                    <span className="slider-label">Quels poids ?</span>
                    <div className="seg" role="group" aria-label="Quels poids ?">
                      <button type="button" aria-pressed={curve.weights === "old"} onClick={() => changeCurve({ weights: "old" })}>appris avant</button>
                      <button type="button" aria-pressed={curve.weights === "own"} onClick={() => changeCurve({ weights: "own" })}>réestimés</button>
                    </div>
                  </div>
                )}
                {drawn && <button type="button" className="btn small control-block" onClick={() => pickMonth(at)}>Revenir au mois observé</button>}
              </>
            )}

            <div className="row control-block">
              <button type="button" className="btn small" onClick={() => {
                interrupt();
                if (tab === "two") {
                  setCloudSeed(cloudSeed + 1);
                  setRaw(rateCloud(cloudSeed + 1));
                } else {
                  setDrawn(null);
                  setSeed(seed + 1);
                }
              }}>Nouveau tirage</button>
            </div>
          </div>

          {tab === "two" ? (
            <ResultCard headline={["Part de la variance totale", percent(varianceAlong(plane, angle) / (plane.a + plane.d))]}
              reading={angleReading(varianceAlong(plane, angle) / (plane.a + plane.d), plane.share, 1 - plane.share)}
              figures={[
                ["Variance le long de l'angle", fr(varianceAlong(plane, angle), plane.big > 20 ? 0 : 2), "test"],
                ["Angle de PC1", degrees(plane.angle)],
                ["Part de PC1", percent(plane.share), "train"],
              ]} />
          ) : (
            <ResultCard headline={["Variance gardée", percent(shares.slice(0, kept).reduce((t, v) => t + v, 0))]}
              reading={componentsReading(kept, overall, typical, curve.data === "changes" && curve.era === "new" && curve.weights === "old")}
              figures={[
                ["Erreur sur ce mois (pb)", fr(monthError(actual, rebuilt), 1), "test"],
                ["Erreur sur tous les mois (pb)", fr(overall, 1)],
                ["Écart-type typique (pb)", fr(typical, 1)],
                ["Score PC1 contre la date", fr(dated, 2)],
              ]} />
          )}

          <div className="panel">
            <h3>Casse le modèle</h3>
            <div className="breaks">
              <button type="button" className="btn primary" onClick={() => breakWith("units")}>Mélanger les unités</button>
              <button type="button" className="btn" onClick={() => breakWith("crisis")}>Ajouter un mois de crise</button>
              <button type="button" className="btn" onClick={() => breakWith("single")}>Garder une seule composante</button>
              <button type="button" className="btn" onClick={() => breakWith("levels")}>Analyser les niveaux</button>
              <button type="button" className="btn" onClick={() => breakWith("era")}>Changer d'époque</button>
            </div>
            {verdict && <p className="verdict" role="status">{verdict}</p>}
          </div>
        </aside>
      </div>

      <div className="explain">
        <section>
          <h2>L'idée en mots simples</h2>
          <p>Quand des variables bougent ensemble, elles répètent la même information. L'ACP cherche la direction le long de laquelle les données varient le plus, puis la meilleure direction perpendiculaire, et ainsi de suite.</p>
          <p>Pour la courbe des taux, les trois premières directions se lisent : toute la courbe monte ou descend (niveau), elle se pentifie (pente), son milieu bouge contre ses extrémités (courbure).</p>
          <p>Il n'y a pas de cible, donc pas d'erreur de test pour trancher : on garde les composantes avant que les barres deviennent plates, ou assez pour atteindre une part de variance voulue. C'est un jugement.</p>
        </section>
        <section>
          <h2>La formule, en direct</h2>
          <div className="formula panel">
            {tab === "two" ? (
              <>
                <Term expr={<>Var(φ<sup>⊤</sup>x)</>} name="variance des projections" value={fr(varianceAlong(plane, angle), plane.big > 20 ? 0 : 2)} color={AMBER} />
                <span>=</span>
                <Term expr={<>φ<sup>⊤</sup>Σ φ</>} name="direction φ" value={`(${fr(Math.cos(radians), 2)} ; ${fr(Math.sin(radians), 2)})`} color={TEXT} />
                <span>≤</span>
                <Term expr={<>λ<sub>1</sub></>} name="plus grande valeur propre" value={fr(plane.big, plane.big > 20 ? 0 : 2)} color={CORAL} />
              </>
            ) : (
              <>
                <Term expr={<>x̂<sub>t</sub></>} name="courbe reconstruite" value={`mois ${at + 1}`} color={CORAL} />
                <span>= x̄ +</span>
                {[0, 1, 2].map((k) => (
                  <Term key={k} expr={<>z<sub>t{k + 1}</sub> φ<sub>{k + 1}</sub></>} name={`score ${k + 1}${k < kept ? "" : ", écarté"}`} value={fr(scoreOf(model, actual, k), 1)} color={LOADING_COLORS[k]} />
                ))}
              </>
            )}
          </div>
          <p className="muted small-text">{tab === "two" ? "Les poids φ ont une somme des carrés égale à 1, sinon on gonflerait la variance à volonté." : "Chaque score est la somme des écarts du mois à la moyenne, pondérée par les poids de la composante."}</p>
        </section>
        <section>
          <h2>Refaire le calcul à la main</h2>
          <p>Avec deux variables, tout se calcule à partir de la matrice de covariance du nuage affiché.</p>
          <div className="panel hand">
            <table aria-label="Composantes à la main">
              <thead><tr><th scope="col">Étape</th><th scope="col">calcul</th><th scope="col">résultat</th></tr></thead>
              <tbody>
                <tr><th scope="row">Matrice Σ</th><td>variances a et d, covariance b</td><td>a = {fr(plane.a, 2)} ; d = {fr(plane.d, 2)} ; b = {fr(plane.b, 2)}</td></tr>
                <tr><th scope="row">Valeurs propres</th><td>(a + d)/2 ± √(((a − d)/2)² + b²)</td><td>λ₁ = {fr(plane.big, 2)} ; λ₂ = {fr(plane.small, 2)}</td></tr>
                <tr><th scope="row">Poids de PC1</th><td>(cos θ ; sin θ), θ = {degrees(plane.angle)}</td><td>({fr(Math.cos((plane.angle * Math.PI) / 180), 2)} ; {fr(Math.sin((plane.angle * Math.PI) / 180), 2)})</td></tr>
                <tr><th scope="row">Part de PC1</th><td>λ₁ / (λ₁ + λ₂)</td><td>{percent(plane.share)}</td></tr>
              </tbody>
            </table>
          </div>
          <p>Sur les 30 maturités, les parts du cours, mesurées sur les vrais taux américains de 1985 à 2026, face à celles de notre courbe simulée :</p>
          <div className="panel hand">
            <table aria-label="Cours et simulation">
              <thead><tr><th scope="col">Mesure</th><th scope="col">cours</th><th scope="col">simulation</th></tr></thead>
              <tbody>
                {["89,0 %", "7,6 %", "2,2 %"].map((course, k) => <tr key={course}><th scope="row">Part de PC{k + 1}</th><td>{course}</td><td>{percent(ours.shares[k])}</td></tr>)}
                <tr><th scope="row">Erreur avec 3 composantes</th><td>2,8 pb</td><td>{fr(ours.error, 1)} pb</td></tr>
              </tbody>
            </table>
          </div>
        </section>
        <p className="source">
          Source : Introduction to Machine Learning, séance 6. Taux simulés pour ressembler à ceux du cours, calculs en JavaScript dans votre navigateur.{" "}
          <Link to="/k-means">Fiche suivante : k-means</Link>
          {" · "}
          <Link to="/non-supervise">Voir aussi la première fiche sur le non supervisé</Link>
        </p>
      </div>
    </>
  );
}

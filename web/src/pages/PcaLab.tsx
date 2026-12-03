import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { Curves } from "../components/lab/Curves";
import { ResultCard } from "../components/lab/ResultCard";
import { CloudPlot, LoadingsPlot, MonthPlot, ScorePlot, ShareBars } from "../components/lab/pcaCharts";
import { PlayBar } from "../components/lab/PlayBar";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, LOADING_COLORS, MINT, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  chosen, cloudRun, curveData, curveRun, dated, monthError, monthRange, PCA_CHALLENGES, sharesOn, shapiest, USUAL,
  type PcaChallenge, type PcaKnobs,
} from "../lib/challenges/pca";
import {
  MATURITIES, pca, planePca, rateCloud, rebuild, rebuildError, scoreOf, varianceAlong,
  type Point2,
} from "../lib/demos/pca";
import { fr } from "../lib/format";
import { angleReading, componentsReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "two", name: "Deux taux" },
  { id: "curve", name: "Reconstruire la courbe" },
  { id: "weights", name: "Lire les composantes" },
] as const;
type Part = (typeof PARTS)[number]["id"];

const ANGLES = Array.from({ length: 61 }, (_, i) => i * 3);
const ASK: Record<Part, string> = {
  two: "Faites tourner la droite ambre : la variance des projections est la plus grande sur PC1. Glissez un mois, double-clic pour en ajouter ou en retirer.",
  curve: "Gardez de plus en plus de composantes : la courbe corail se rapproche du mois observé. Glissez un point pour dessiner votre propre mouvement de courbe.",
  weights: "Les poids disent ce que fait chaque composante : le niveau, la pente, la courbure. Cliquez un mois sur le score pour le suivre.",
};

const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;
const degrees = (v: number) => `${fr(v, 0)}°`;

/** The chart of a challenge: the cloud of two rates, a month and its rebuilding, or the score over time. */
function Challenged({ challenge, knobs }: { challenge: PcaChallenge; knobs: PcaKnobs }): JSX.Element {
  if (challenge.id === "units" || challenge.id === "crisis") {
    const { points, plane, mixed, standard } = cloudRun(challenge.id, knobs);
    const reach = standard ? 3.5 : Math.max(100, ...points.map((p) => Math.abs(p[1]) * 1.08));
    const names: [string, string] = standard ? ["2 ans (écarts-types)", "10 ans (écarts-types)"] : [mixed ? "variation du 2 ans (%)" : "variation du 2 ans (pb)", "variation du 10 ans (pb)"];
    return (
      <>
        <CloudPlot points={points} mean={plane.mean} angle={plane.angle} first={plane.angle} reach={reach} names={names} />
        <div className="legend">
          <span><i style={{ background: SKY }} /><b>un mois</b></span>
          <span><i style={{ background: AMBER }} /><b>PC1 et projections</b></span>
        </div>
      </>
    );
  }
  const { rows, model, kept, month, curve } = curveRun(challenge.id, knobs);
  if (challenge.id === "levels") {
    const scores = rows.map((r) => scoreOf(model, r, 0));
    return (
      <>
        <h3>Le score de PC1, mois après mois</h3>
        <ScorePlot scores={scores} month={0} />
        <p className="muted small-text">Un score qui monte ou descend avec les mois décrit la dérive des taux, pas un mouvement de la courbe.</p>
      </>
    );
  }
  const actual = rows[month];
  const range = monthRange(actual, curve.data === "levels");
  return (
    <>
      <MonthPlot actual={actual} rebuilt={rebuild(model, actual, kept)} low={range.low} high={range.high} />
      <div className="legend">
        <span><i style={{ background: SKY }} /><b>variations du mois {month + 1} (pb)</b></span>
        <span><i style={{ background: CORAL }} /><b>reconstruite avec {kept} composante{kept > 1 ? "s" : ""}</b></span>
      </div>
      {challenge.id === "single" && (
        <>
          <h3>Part de variance de chaque composante</h3>
          <ShareBars shares={sharesOn(model, rows)} kept={kept} />
        </>
      )}
    </>
  );
}

export default function PcaLab(): JSX.Element {
  useDocumentTitle("Atlas — Analyse en composantes");

  const [part, setPart] = useState<Part>("two");
  const [raw, setRaw] = useState(() => rateCloud());
  const [seed, setSeed] = useState(1);
  const [cloudSeed, setCloudSeed] = useState(4);
  const sets = useMemo(() => curveData(seed), [seed]);
  const [month, setMonth] = useState(() => shapiest(sets.usual, sets.changes));
  const [drawn, setDrawn] = useState<number[] | null>(null);
  const [broken, setBroken] = useState(() => untouched(PCA_CHALLENGES));

  const spin = useStepper(16, ANGLES.length, 90);
  const build = useStepper(4, 9, 700);
  const stepper = part === "two" ? spin : build;
  const angle = ANGLES[spin.step - 1];
  const kept = build.step - 1;

  const plane = useMemo(() => planePca(raw), [raw]);
  const reach = Math.max(100, ...raw.map((p) => Math.abs(p[1]) * 1.08));

  const { rows, model } = useMemo(() => chosen(sets, USUAL), [sets]);
  const shares = useMemo(() => sharesOn(model, rows), [model, rows]);
  const at = Math.min(month, rows.length - 1);
  const actual = drawn ?? rows[at];
  const rebuilt = rebuild(model, actual, kept);
  const overall = useMemo(() => rebuildError(model, rows, kept), [model, rows, kept]);
  const typical = useMemo(() => Math.sqrt(pca(rows).values.reduce((t, v) => t + v, 0) / MATURITIES.length), [rows]);
  const scores = useMemo(() => rows.map((r) => scoreOf(model, r, 0)), [model, rows]);
  const drift = useMemo(() => dated(rows, model), [rows, model]);
  const range = useMemo(() => monthRange(rows[at], false), [rows, at]);

  /** The course's own figures, on the 30 Treasury yields, next to ours. */
  const ours = useMemo(() => ({ shares: sets.usual.shares.slice(0, 3), error: rebuildError(sets.usual, sets.changes, 3) }), [sets]);

  const interrupt = () => {
    spin.stop();
    build.stop();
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
  const move = (index: number, x: number, y: number) => {
    interrupt();
    setRaw((data) => data.map((p, i) => (i === index ? [x, y] : p)));
  };
  const toggle = (index: number, x: number, y: number) => {
    interrupt();
    if (index >= 0) setRaw((data) => (data.length > 10 ? data.filter((_, i) => i !== index) : data));
    else setRaw((data) => [...data, [x, y] as Point2]);
  };
  const open = (next: Part) => {
    interrupt();
    setPart(next);
  };
  const reset = () => {
    interrupt();
    setPart("two");
    setRaw(rateCloud());
    setCloudSeed(4);
    setSeed(1);
    const fresh = curveData(1);
    setDrawn(null);
    setMonth(shapiest(fresh.usual, fresh.changes));
    spin.go(16);
    build.go(4);
  };
  const redraw = () => {
    interrupt();
    if (part === "two") {
      setCloudSeed(cloudSeed + 1);
      setRaw(rateCloud(cloudSeed + 1));
    } else {
      setDrawn(null);
      setSeed(seed + 1);
    }
  };

  const radians = (angle * Math.PI) / 180;
  const names: [string, string] = ["variation du 2 ans (pb)", "variation du 10 ans (pb)"];
  const curveControls = (
    <>
      <Slider question="Combien de composantes garder ?" value={kept} min={0} max={8} ends={["la moyenne seule", "8"]} onChange={keep} />
      {part === "curve" && <Slider question="Quel mois regarder ?" value={at + 1} output={`${at + 1} / ${rows.length}`} min={1} max={rows.length} onChange={(v) => pickMonth(v - 1)} />}
    </>
  );

  return (
    <ThreeMoments to="/acp" title="Analyse en composantes (PCA)"
      lead="Trente taux qui bougent ensemble, résumés par trois nombres. Cherchez la direction où les données varient le plus, puis reconstruisez la courbe."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toBreak} ask={ASK[part]}
          controls={
            <>
              {part === "two" ? (
                <>
                  <Slider question="Dans quelle direction regarder ?" value={angle} output={degrees(angle)} min={0} max={180} step={3} ends={["2 ans seul", "180°"]} onChange={turn} />
                  <button type="button" className="btn small control-block" onClick={() => turn(plane.angle)}>Aller sur PC1</button>
                </>
              ) : curveControls}
              <details className="more">
                <summary>Un autre réglage</summary>
                {part === "weights" && <Slider question="Quel mois regarder ?" value={at + 1} output={`${at + 1} / ${rows.length}`} min={1} max={rows.length} onChange={(v) => pickMonth(v - 1)} />}
                {drawn && <button type="button" className="btn small control-block" onClick={() => pickMonth(at)}>Revenir au mois observé</button>}
                <div className="row control-block">
                  <button type="button" className="btn small" onClick={redraw}>Nouveau tirage</button>
                </div>
              </details>
            </>
          }
          result={part === "two" ? (
            <ResultCard headline={["Part de la variance totale", percent(varianceAlong(plane, angle) / (plane.a + plane.d))]}
              reading={angleReading(varianceAlong(plane, angle) / (plane.a + plane.d), plane.share, 1 - plane.share)}
              figures={[
                ["Variance le long de l'angle", fr(varianceAlong(plane, angle), plane.big > 20 ? 0 : 2), "test"],
                ["Angle de PC1", degrees(plane.angle)],
                ["Part de PC1", percent(plane.share), "train"],
              ]} />
          ) : (
            <ResultCard headline={["Variance gardée", percent(shares.slice(0, kept).reduce((t, v) => t + v, 0))]}
              reading={componentsReading(kept, overall, typical, false)}
              figures={[
                ["Erreur sur ce mois (pb)", fr(monthError(actual, rebuilt), 1), "test"],
                ["Erreur sur tous les mois (pb)", fr(overall, 1)],
                ["Écart-type typique (pb)", fr(typical, 1)],
                ["Score PC1 contre la date", fr(drift, 2)],
              ]} />
          )}>
          {part === "two" && (
            <>
              <CloudPlot points={raw} mean={plane.mean} angle={angle} first={plane.angle} reach={reach} names={names}
                onTurn={turn} onMove={move} onToggle={toggle} />
              <div className="legend">
                <span><i style={{ background: SKY }} /><b>un mois</b></span>
                <span><i style={{ background: AMBER }} /><b>direction choisie et projections</b></span>
                <span><i style={{ background: CORAL }} /><b>PC1 (pointillés)</b></span>
              </div>
            </>
          )}
          {part === "curve" && (
            <>
              <MonthPlot actual={actual} rebuilt={rebuilt} low={range.low} high={range.high}
                onDrag={(j, value) => { interrupt(); setDrawn((d) => (d ?? rows[at]).map((v, i) => (i === j ? value : v))); }} />
              <div className="legend">
                <span><i style={{ background: SKY }} /><b>{drawn ? "votre courbe" : "variations du mois (pb)"}</b></span>
                <span><i style={{ background: CORAL }} /><b>reconstruite avec {kept} composante{kept > 1 ? "s" : ""}</b></span>
              </div>
            </>
          )}
          {part === "weights" && (
            <>
              <h3>Les poids, maturité par maturité</h3>
              <LoadingsPlot vectors={model.vectors} kept={kept} />
              <div className="legend">
                {["PC1 : niveau", "PC2 : pente", "PC3 : courbure"].map((name, k) => (
                  <span key={name}><i style={{ background: LOADING_COLORS[k] }} /><b>{name}</b></span>
                ))}
              </div>
              <h3>Le score de PC1, mois après mois</h3>
              <ScorePlot scores={scores} month={at} onPick={pickMonth} />
            </>
          )}

          {part !== "weights" && (
            <PlayBar playing={stepper.running} onToggle={stepper.toggle}
              onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
              onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
              label={part === "two" ? `direction à ${degrees(angle)}` : `${kept} composante${kept > 1 ? "s" : ""} sur 30`} />
          )}

          {part === "two" && (
            <>
              <h3>La variance des projections, direction par direction</h3>
              <Curves xs={ANGLES} selected={angle} xName="angle (°)" label="Variance selon l'angle de la direction" format={(v) => fr(v, plane.big > 20 ? 0 : 1)}
                onSelect={turn} marks={[{ x: ANGLES[Math.round(plane.angle / 3)], text: `maximum : PC1 à ${degrees(plane.angle)}` }]}
                lines={[{ name: "variance", color: AMBER, values: ANGLES.map((d) => varianceAlong(plane, d)) }]} />
            </>
          )}
          {part === "curve" && (
            <>
              <h3>Part de variance de chaque composante</h3>
              <ShareBars shares={shares} kept={kept} onPick={keep} />
              <div className="legend"><span><i style={{ background: MINT }} /><b>part cumulée (pointillés)</b></span></div>
            </>
          )}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={PCA_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("mixed") && (
                <Choice question="Quelle unité pour le taux à 2 ans ?" value={knobs.mixed} options={[[false, "points de base"], [true, "%"]]} onChange={(mixed) => set({ mixed })} />
              )}
              {challenge.offers.includes("standard") && (
                <Choice question="Brutes ou standardisées ?" value={knobs.standard} options={[[false, "brutes"], [true, "standardisées"]]} onChange={(standard) => set({ standard })} />
              )}
              {challenge.offers.includes("crisis") && (
                <Choice question="Garder le mois de crise ?" value={knobs.crisis} options={[[true, "oui, le garder"], [false, "non, le retirer"]]} onChange={(crisis) => set({ crisis })} />
              )}
              {challenge.offers.includes("kept") && (
                <Slider question="Combien de composantes garder ?" value={knobs.kept} min={0} max={8} ends={["la moyenne seule", "8"]} onChange={(k) => set({ kept: k })} />
              )}
              {challenge.offers.includes("data") && (
                <Choice question="Quelles données analyser ?" value={knobs.data} options={[["changes", "variations"], ["levels", "niveaux"]]} onChange={(data) => set({ data })} />
              )}
              {challenge.offers.includes("weights") && (
                <Choice question="Quels poids ?" value={knobs.weights} options={[["old", "appris avant"], ["own", "réestimés"]]} onChange={(weights) => set({ weights })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "L’ACP cherche la direction où les données varient le plus, puis la meilleure direction perpendiculaire, et ainsi de suite.",
            "Sur une courbe de taux, trois composantes se lisent : le niveau, la pente et la courbure.",
            "Standardisez avant de comparer des variables d’unités différentes, et travaillez sur les variations, pas sur les niveaux.",
            "Il n’y a pas de cible pour trancher : on garde les composantes avant que les barres deviennent plates. Les poids appartiennent à une époque.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 6. Taux simulés pour ressembler à ceux du cours, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/k-means">Fiche suivante : k-means</Link>
            {" · "}
            <Link to="/non-supervise">Voir aussi la première fiche sur le non supervisé</Link></>}>
        <section>
          <h2>L'idée en mots simples</h2>
          <p>Quand des variables bougent ensemble, elles répètent la même information. L'ACP cherche la direction le long de laquelle les données varient le plus, puis la meilleure direction perpendiculaire, et ainsi de suite.</p>
          <p>Pour la courbe des taux, les trois premières directions se lisent : toute la courbe monte ou descend (niveau), elle se pentifie (pente), son milieu bouge contre ses extrémités (courbure).</p>
          <p>Il n'y a pas de cible, donc pas d'erreur de test pour trancher : on garde les composantes avant que les barres deviennent plates, ou assez pour atteindre une part de variance voulue. C'est un jugement.</p>
        </section>
        <section>
          <h2>La formule, en direct</h2>
          <div className="formula panel">
            {part === "two" ? (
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
          <p className="muted small-text">{part === "two" ? "Les poids φ ont une somme des carrés égale à 1, sinon on gonflerait la variance à volonté." : "Chaque score est la somme des écarts du mois à la moyenne, pondérée par les poids de la composante."}</p>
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
        </CourseSheet>
      )} />
  );
}

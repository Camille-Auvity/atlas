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
import { num, percentOf } from "../lib/format";
import { tr } from "../lib/i18n";
import { angleReading, componentsReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "two", name: tr("Deux taux", "Two rates") },
  { id: "curve", name: tr("Reconstruire la courbe", "Rebuilding the curve") },
  { id: "weights", name: tr("Lire les composantes", "Reading the components") },
] as const;
type Part = (typeof PARTS)[number]["id"];

const ANGLES = Array.from({ length: 61 }, (_, i) => i * 3);
const ASK: Record<Part, string> = {
  two: tr(
    "Faites tourner la droite ambre : la variance des projections est la plus grande sur PC1. Glissez un mois, double-clic pour en ajouter ou en retirer.",
    "Rotate the amber line: the variance of the projections is greatest along PC1. Drag a month, double-click to add or remove one.",
  ),
  curve: tr(
    "Gardez de plus en plus de composantes : la courbe corail se rapproche du mois observé. Glissez un point pour dessiner votre propre mouvement de courbe.",
    "Keep more and more components: the coral curve gets closer to the observed month. Drag a point to draw your own curve movement.",
  ),
  weights: tr(
    "Les poids disent ce que fait chaque composante : le niveau, la pente, la courbure. Cliquez un mois sur le score pour le suivre.",
    "The weights say what each component does: the level, the slope, the curvature. Click a month on the score to follow it.",
  ),
};

const percent = (v: number, digits = 1) => percentOf(v, digits);
const degrees = (v: number) => `${num(v, 0)}°`;

/** The chart of a challenge: the cloud of two rates, a month and its rebuilding, or the score over time. */
function Challenged({ challenge, knobs }: { challenge: PcaChallenge; knobs: PcaKnobs }): JSX.Element {
  if (challenge.id === "units" || challenge.id === "crisis") {
    const { points, plane, mixed, standard } = cloudRun(challenge.id, knobs);
    const reach = standard ? 3.5 : Math.max(100, ...points.map((p) => Math.abs(p[1]) * 1.08));
    const names: [string, string] = standard ? [tr("2 ans (écarts-types)", "2-year (standard deviations)"), tr("10 ans (écarts-types)", "10-year (standard deviations)")]
      : [mixed ? tr("variation du 2 ans (%)", "2-year change (%)") : tr("variation du 2 ans (pb)", "2-year change (bp)"), tr("variation du 10 ans (pb)", "10-year change (bp)")];
    return (
      <>
        <CloudPlot points={points} mean={plane.mean} angle={plane.angle} first={plane.angle} reach={reach} names={names} />
        <div className="legend">
          <span><i style={{ background: SKY }} /><b>{tr("un mois", "one month")}</b></span>
          <span><i style={{ background: AMBER }} /><b>{tr("PC1 et projections", "PC1 and projections")}</b></span>
        </div>
      </>
    );
  }
  const { rows, model, kept, month, curve } = curveRun(challenge.id, knobs);
  if (challenge.id === "levels") {
    const scores = rows.map((r) => scoreOf(model, r, 0));
    return (
      <>
        <h3>{tr("Le score de PC1, mois après mois", "The PC1 score, month after month")}</h3>
        <ScorePlot scores={scores} month={0} />
        <p className="muted small-text">{tr("Un score qui monte ou descend avec les mois décrit la dérive des taux, pas un mouvement de la courbe.", "A score that rises or falls over the months describes the drift of rates, not a movement of the curve.")}</p>
      </>
    );
  }
  const actual = rows[month];
  const range = monthRange(actual, curve.data === "levels");
  return (
    <>
      <MonthPlot actual={actual} rebuilt={rebuild(model, actual, kept)} low={range.low} high={range.high} />
      <div className="legend">
        <span><i style={{ background: SKY }} /><b>{tr(`variations du mois ${month + 1} (pb)`, `changes in month ${month + 1} (bp)`)}</b></span>
        <span><i style={{ background: CORAL }} /><b>{tr(`reconstruite avec ${kept} composante${kept > 1 ? "s" : ""}`, `rebuilt with ${kept} component${kept === 1 ? "" : "s"}`)}</b></span>
      </div>
      {challenge.id === "single" && (
        <>
          <h3>{tr("Part de variance de chaque composante", "Share of variance of each component")}</h3>
          <ShareBars shares={sharesOn(model, rows)} kept={kept} />
        </>
      )}
    </>
  );
}

export default function PcaLab(): JSX.Element {
  useDocumentTitle(tr("Atlas — Analyse en composantes", "Atlas — Principal component analysis"));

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
  const names: [string, string] = [tr("variation du 2 ans (pb)", "2-year change (bp)"), tr("variation du 10 ans (pb)", "10-year change (bp)")];
  const curveControls = (
    <>
      <Slider question={tr("Combien de composantes garder ?", "How many components to keep?")} value={kept} min={0} max={8} ends={[tr("la moyenne seule", "the mean only"), "8"]} onChange={keep} />
      {part === "curve" && <Slider question={tr("Quel mois regarder ?", "Which month to look at?")} value={at + 1} output={`${at + 1} / ${rows.length}`} min={1} max={rows.length} onChange={(v) => pickMonth(v - 1)} />}
    </>
  );

  return (
    <ThreeMoments to="/acp" title={tr("Analyse en composantes (PCA)", "Principal component analysis (PCA)")}
      lead={tr("Trente taux qui bougent ensemble, résumés par trois nombres. Cherchez la direction où les données varient le plus, puis reconstruisez la courbe.", "Thirty rates that move together, summed up by three numbers. Look for the direction where the data vary the most, then rebuild the curve.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toBreak} ask={ASK[part]}
          controls={
            <>
              {part === "two" ? (
                <>
                  <Slider question={tr("Dans quelle direction regarder ?", "Which direction to look along?")} value={angle} output={degrees(angle)} min={0} max={180} step={3} ends={[tr("2 ans seul", "2-year only"), "180°"]} onChange={turn} />
                  <button type="button" className="btn small control-block" onClick={() => turn(plane.angle)}>{tr("Aller sur PC1", "Go to PC1")}</button>
                </>
              ) : curveControls}
              <details className="more">
                <summary>{tr("Un autre réglage", "Another setting")}</summary>
                {part === "weights" && <Slider question={tr("Quel mois regarder ?", "Which month to look at?")} value={at + 1} output={`${at + 1} / ${rows.length}`} min={1} max={rows.length} onChange={(v) => pickMonth(v - 1)} />}
                {drawn && <button type="button" className="btn small control-block" onClick={() => pickMonth(at)}>{tr("Revenir au mois observé", "Back to the observed month")}</button>}
                <div className="row control-block">
                  <button type="button" className="btn small" onClick={redraw}>{tr("Nouveau tirage", "New draw")}</button>
                </div>
              </details>
            </>
          }
          result={part === "two" ? (
            <ResultCard headline={[tr("Part de la variance totale", "Share of total variance"), percent(varianceAlong(plane, angle) / (plane.a + plane.d))]}
              reading={angleReading(varianceAlong(plane, angle) / (plane.a + plane.d), plane.share, 1 - plane.share)}
              figures={[
                [tr("Variance le long de l'angle", "Variance along the angle"), num(varianceAlong(plane, angle), plane.big > 20 ? 0 : 2), "test"],
                [tr("Angle de PC1", "PC1 angle"), degrees(plane.angle)],
                [tr("Part de PC1", "PC1 share"), percent(plane.share), "train"],
              ]} />
          ) : (
            <ResultCard headline={[tr("Variance gardée", "Variance kept"), percent(shares.slice(0, kept).reduce((t, v) => t + v, 0))]}
              reading={componentsReading(kept, overall, typical, false)}
              figures={[
                [tr("Erreur sur ce mois (pb)", "Error on this month (bp)"), num(monthError(actual, rebuilt), 1), "test"],
                [tr("Erreur sur tous les mois (pb)", "Error over all months (bp)"), num(overall, 1)],
                [tr("Écart-type typique (pb)", "Typical standard deviation (bp)"), num(typical, 1)],
                [tr("Score PC1 contre la date", "PC1 score vs. date"), num(drift, 2)],
              ]} />
          )}>
          {part === "two" && (
            <>
              <CloudPlot points={raw} mean={plane.mean} angle={angle} first={plane.angle} reach={reach} names={names}
                onTurn={turn} onMove={move} onToggle={toggle} />
              <div className="legend">
                <span><i style={{ background: SKY }} /><b>{tr("un mois", "one month")}</b></span>
                <span><i style={{ background: AMBER }} /><b>{tr("direction choisie et projections", "chosen direction and projections")}</b></span>
                <span><i style={{ background: CORAL }} /><b>{tr("PC1 (pointillés)", "PC1 (dashed)")}</b></span>
              </div>
            </>
          )}
          {part === "curve" && (
            <>
              <MonthPlot actual={actual} rebuilt={rebuilt} low={range.low} high={range.high}
                onDrag={(j, value) => { interrupt(); setDrawn((d) => (d ?? rows[at]).map((v, i) => (i === j ? value : v))); }} />
              <div className="legend">
                <span><i style={{ background: SKY }} /><b>{drawn ? tr("votre courbe", "your curve") : tr("variations du mois (pb)", "changes in the month (bp)")}</b></span>
                <span><i style={{ background: CORAL }} /><b>{tr(`reconstruite avec ${kept} composante${kept > 1 ? "s" : ""}`, `rebuilt with ${kept} component${kept === 1 ? "" : "s"}`)}</b></span>
              </div>
            </>
          )}
          {part === "weights" && (
            <>
              <h3>{tr("Les poids, maturité par maturité", "The weights, maturity by maturity")}</h3>
              <LoadingsPlot vectors={model.vectors} kept={kept} />
              <div className="legend">
                {[tr("PC1 : niveau", "PC1: level"), tr("PC2 : pente", "PC2: slope"), tr("PC3 : courbure", "PC3: curvature")].map((name, k) => (
                  <span key={name}><i style={{ background: LOADING_COLORS[k] }} /><b>{name}</b></span>
                ))}
              </div>
              <h3>{tr("Le score de PC1, mois après mois", "The PC1 score, month after month")}</h3>
              <ScorePlot scores={scores} month={at} onPick={pickMonth} />
            </>
          )}

          {part !== "weights" && (
            <PlayBar playing={stepper.running} onToggle={stepper.toggle}
              onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
              onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
              label={part === "two" ? tr(`direction à ${degrees(angle)}`, `direction at ${degrees(angle)}`) : tr(`${kept} composante${kept > 1 ? "s" : ""} sur 30`, `${kept} component${kept === 1 ? "" : "s"} of 30`)} />
          )}

          {part === "two" && (
            <>
              <h3>{tr("La variance des projections, direction par direction", "The variance of the projections, direction by direction")}</h3>
              <Curves xs={ANGLES} selected={angle} xName="angle (°)" label={tr("Variance selon l'angle de la direction", "Variance by angle of the direction")} format={(v) => num(v, plane.big > 20 ? 0 : 1)}
                onSelect={turn} marks={[{ x: ANGLES[Math.round(plane.angle / 3)], text: tr(`maximum : PC1 à ${degrees(plane.angle)}`, `maximum: PC1 at ${degrees(plane.angle)}`) }]}
                lines={[{ name: "variance", color: AMBER, values: ANGLES.map((d) => varianceAlong(plane, d)) }]} />
            </>
          )}
          {part === "curve" && (
            <>
              <h3>{tr("Part de variance de chaque composante", "Share of variance of each component")}</h3>
              <ShareBars shares={shares} kept={kept} onPick={keep} />
              <div className="legend"><span><i style={{ background: MINT }} /><b>{tr("part cumulée (pointillés)", "cumulative share (dashed)")}</b></span></div>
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
                <Choice question={tr("Quelle unité pour le taux à 2 ans ?", "Which unit for the 2-year rate?")} value={knobs.mixed} options={[[false, tr("points de base", "basis points")], [true, "%"]]} onChange={(mixed) => set({ mixed })} />
              )}
              {challenge.offers.includes("standard") && (
                <Choice question={tr("Brutes ou standardisées ?", "Raw or standardized?")} value={knobs.standard} options={[[false, tr("brutes", "raw")], [true, tr("standardisées", "standardized")]]} onChange={(standard) => set({ standard })} />
              )}
              {challenge.offers.includes("crisis") && (
                <Choice question={tr("Garder le mois de crise ?", "Keep the crisis month?")} value={knobs.crisis} options={[[true, tr("oui, le garder", "yes, keep it")], [false, tr("non, le retirer", "no, remove it")]]} onChange={(crisis) => set({ crisis })} />
              )}
              {challenge.offers.includes("kept") && (
                <Slider question={tr("Combien de composantes garder ?", "How many components to keep?")} value={knobs.kept} min={0} max={8} ends={[tr("la moyenne seule", "the mean only"), "8"]} onChange={(k) => set({ kept: k })} />
              )}
              {challenge.offers.includes("data") && (
                <Choice question={tr("Quelles données analyser ?", "Which data to analyze?")} value={knobs.data} options={[["changes", tr("variations", "changes")], ["levels", tr("niveaux", "levels")]]} onChange={(data) => set({ data })} />
              )}
              {challenge.offers.includes("weights") && (
                <Choice question={tr("Quels poids ?", "Which weights?")} value={knobs.weights} options={[["old", tr("appris avant", "learned before")], ["own", tr("réestimés", "re-estimated")]]} onChange={(weights) => set({ weights })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "L’ACP cherche la direction où les données varient le plus, puis la meilleure direction perpendiculaire, et ainsi de suite.",
            "Sur une courbe de taux, trois composantes se lisent : le niveau, la pente et la courbure.",
            "Standardisez avant de comparer des variables d’unités différentes, et travaillez sur les variations, pas sur les niveaux.",
            "Il n’y a pas de cible pour trancher : on garde les composantes avant que les barres deviennent plates. Les poids appartiennent à une époque.",
          ], [
            "PCA looks for the direction where the data vary the most, then the best perpendicular direction, and so on.",
            "On a yield curve, three components can be read: the level, the slope and the curvature.",
            "Standardize before comparing variables in different units, and work on changes, not on levels.",
            "There is no target to settle the question: keep the components before the bars go flat. The weights belong to an era.",
          ])}
          source={tr(<>Source : Introduction to Machine Learning, séance 6. Taux simulés pour ressembler à ceux du cours, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/k-means">Fiche suivante : k-means</Link>
            {" · "}
            <Link to="/non-supervise">Voir aussi la première fiche sur le non supervisé</Link></>,
          <>Source: Introduction to Machine Learning, session 6. Rates simulated to look like those of the course, computed in JavaScript in your browser.{" "}
            <Link to="/k-means">Next entry: k-means</Link>
            {" · "}
            <Link to="/non-supervise">See also the first entry on unsupervised learning</Link></>)}>
        <section>
          <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
          <p>{tr("Quand des variables bougent ensemble, elles répètent la même information. L'ACP cherche la direction le long de laquelle les données varient le plus, puis la meilleure direction perpendiculaire, et ainsi de suite.", "When variables move together, they repeat the same information. PCA looks for the direction along which the data vary the most, then the best perpendicular direction, and so on.")}</p>
          <p>{tr("Pour la courbe des taux, les trois premières directions se lisent : toute la courbe monte ou descend (niveau), elle se pentifie (pente), son milieu bouge contre ses extrémités (courbure).", "For the yield curve, the first three directions can be read: the whole curve moves up or down (level), it steepens (slope), its middle moves against its ends (curvature).")}</p>
          <p>{tr("Il n'y a pas de cible, donc pas d'erreur de test pour trancher : on garde les composantes avant que les barres deviennent plates, ou assez pour atteindre une part de variance voulue. C'est un jugement.", "There is no target, so no test error to settle the question: keep the components before the bars go flat, or enough to reach a wanted share of variance. It is a judgment call.")}</p>
        </section>
        <section>
          <h2>{tr("La formule, en direct", "The formula, live")}</h2>
          <div className="formula panel">
            {part === "two" ? (
              <>
                <Term expr={<>Var(φ<sup>⊤</sup>x)</>} name={tr("variance des projections", "variance of the projections")} value={num(varianceAlong(plane, angle), plane.big > 20 ? 0 : 2)} color={AMBER} />
                <span>=</span>
                <Term expr={<>φ<sup>⊤</sup>Σ φ</>} name="direction φ" value={`(${num(Math.cos(radians), 2)}${tr(" ; ", ", ")}${num(Math.sin(radians), 2)})`} color={TEXT} />
                <span>≤</span>
                <Term expr={<>λ<sub>1</sub></>} name={tr("plus grande valeur propre", "largest eigenvalue")} value={num(plane.big, plane.big > 20 ? 0 : 2)} color={CORAL} />
              </>
            ) : (
              <>
                <Term expr={<>x̂<sub>t</sub></>} name={tr("courbe reconstruite", "rebuilt curve")} value={tr(`mois ${at + 1}`, `month ${at + 1}`)} color={CORAL} />
                <span>= x̄ +</span>
                {[0, 1, 2].map((k) => (
                  <Term key={k} expr={<>z<sub>t{k + 1}</sub> φ<sub>{k + 1}</sub></>} name={tr(`score ${k + 1}${k < kept ? "" : ", écarté"}`, `score ${k + 1}${k < kept ? "" : ", discarded"}`)} value={num(scoreOf(model, actual, k), 1)} color={LOADING_COLORS[k]} />
                ))}
              </>
            )}
          </div>
          <p className="muted small-text">{part === "two"
            ? tr("Les poids φ ont une somme des carrés égale à 1, sinon on gonflerait la variance à volonté.", "The weights φ have a sum of squares equal to 1, otherwise you could inflate the variance at will.")
            : tr("Chaque score est la somme des écarts du mois à la moyenne, pondérée par les poids de la composante.", "Each score is the sum of the month’s deviations from the mean, weighted by the component’s weights.")}</p>
        </section>
        <section>
          <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
          <p>{tr("Avec deux variables, tout se calcule à partir de la matrice de covariance du nuage affiché.", "With two variables, everything is computed from the covariance matrix of the cloud shown.")}</p>
          <div className="panel hand">
            <table aria-label={tr("Composantes à la main", "Components by hand")}>
              <thead><tr><th scope="col">{tr("Étape", "Step")}</th><th scope="col">{tr("calcul", "calculation")}</th><th scope="col">{tr("résultat", "result")}</th></tr></thead>
              <tbody>
                <tr><th scope="row">{tr("Matrice Σ", "Matrix Σ")}</th><td>{tr("variances a et d, covariance b", "variances a and d, covariance b")}</td><td>a = {num(plane.a, 2)}{tr(" ; ", ", ")}d = {num(plane.d, 2)}{tr(" ; ", ", ")}b = {num(plane.b, 2)}</td></tr>
                <tr><th scope="row">{tr("Valeurs propres", "Eigenvalues")}</th><td>(a + d)/2 ± √(((a − d)/2)² + b²)</td><td>λ₁ = {num(plane.big, 2)}{tr(" ; ", ", ")}λ₂ = {num(plane.small, 2)}</td></tr>
                <tr><th scope="row">{tr("Poids de PC1", "PC1 weights")}</th><td>(cos θ{tr(" ; ", ", ")}sin θ), θ = {degrees(plane.angle)}</td><td>({num(Math.cos((plane.angle * Math.PI) / 180), 2)}{tr(" ; ", ", ")}{num(Math.sin((plane.angle * Math.PI) / 180), 2)})</td></tr>
                <tr><th scope="row">{tr("Part de PC1", "PC1 share")}</th><td>λ₁ / (λ₁ + λ₂)</td><td>{percent(plane.share)}</td></tr>
              </tbody>
            </table>
          </div>
          <p>{tr("Sur les 30 maturités, les parts du cours, mesurées sur les vrais taux américains de 1985 à 2026, face à celles de notre courbe simulée :", "Across the 30 maturities, the course’s shares, measured on real US rates from 1985 to 2026, next to those of our simulated curve:")}</p>
          <div className="panel hand">
            <table aria-label={tr("Cours et simulation", "Course and simulation")}>
              <thead><tr><th scope="col">{tr("Mesure", "Measure")}</th><th scope="col">{tr("cours", "course")}</th><th scope="col">simulation</th></tr></thead>
              <tbody>
                {[tr("89,0 %", "89.0%"), tr("7,6 %", "7.6%"), tr("2,2 %", "2.2%")].map((course, k) => <tr key={course}><th scope="row">{tr(`Part de PC${k + 1}`, `PC${k + 1} share`)}</th><td>{course}</td><td>{percent(ours.shares[k])}</td></tr>)}
                <tr><th scope="row">{tr("Erreur avec 3 composantes", "Error with 3 components")}</th><td>{tr("2,8 pb", "2.8 bp")}</td><td>{num(ours.error, 1)} {tr("pb", "bp")}</td></tr>
              </tbody>
            </table>
          </div>
        </section>
        </CourseSheet>
      )} />
  );
}

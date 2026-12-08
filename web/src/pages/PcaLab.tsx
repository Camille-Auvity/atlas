import { useMemo, useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { Curves } from "../components/lab/Curves";
import { ResultCard } from "../components/lab/ResultCard";
import { CloudPlot, LoadingsPlot, MonthPlot, ScorePlot, ShareBars } from "../components/lab/pcaCharts";
import { PlayBar } from "../components/lab/PlayBar";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, LOADING_COLORS, MINT, SKY } from "../components/lab/view";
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
import { PcaLesson } from "./pca/Lesson";
import { PcaMemo } from "./pca/Memo";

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

  const names: [string, string] = [tr("variation du 2 ans (pb)", "2-year change (bp)"), tr("variation du 10 ans (pb)", "10-year change (bp)")];
  const curveControls = (
    <>
      <Slider question={tr("Combien de composantes garder ?", "How many components to keep?")} value={kept} min={0} max={8} ends={[tr("la moyenne seule", "the mean only"), "8"]} onChange={keep} />
      {part === "curve" && <Slider question={tr("Quel mois regarder ?", "Which month to look at?")} value={at + 1} output={`${at + 1} / ${rows.length}`} min={1} max={rows.length} onChange={(v) => pickMonth(v - 1)} />}
    </>
  );

  return (
    <FicheLayers to="/acp" title={tr("Analyse en composantes (PCA)", "Principal component analysis (PCA)")} minutes={22}
      lead={tr("Trente taux qui bougent ensemble, résumés par trois nombres. Cherchez la direction où les données varient le plus, puis reconstruisez la courbe.", "Thirty rates that move together, summed up by three numbers. Look for the direction where the data vary the most, then rebuild the curve.")}
      goals={[
        tr("trouver la direction de plus grande variance et dire ce que porte PC1 ;", "find the direction of greatest variance and say what PC1 carries;"),
        tr("reconstruire une courbe avec quelques composantes et lire le niveau, la pente, la courbure ;", "rebuild a curve with a few components and read the level, the slope, the curvature;"),
        tr("reconnaître ce qui trompe l’analyse : unités, mois extrême, niveaux, autre époque.", "recognize what fools the analysis: units, an extreme month, levels, another era."),
      ]}
      needs={[{ to: "/mise-a-l-echelle", name: tr("Mise à l’échelle des variables", "Feature scaling") }]}
      lesson={(go) => <PcaLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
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
      challenges={() => (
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
      memo={() => <PcaMemo />} />
  );
}

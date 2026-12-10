import { useMemo, useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { bandOf, CROSS_SIZES, freshOf, PART_SIZES, pointsOf, QUANTILE, QUANTILE_CHALLENGES, thirds, type Method } from "../lib/challenges/quantile";
import { fitLine } from "../lib/demos/linear";
import { fitQuantile, pinballLoss, shareUnder, trueLine as trueLineOf } from "../lib/demos/quantile";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { bandReading, quantileReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { QuantileLesson } from "./quantile/Lesson";
import { QuantileMemo } from "./quantile/Memo";
import { ASK, BAND_OPTIONS, BAND_Q, LOW_TAILS, METHOD_OPTIONS, METHOD_Q, meanLine, PARTS, percent, POINTS_Q, QUANTILE_Q, quantileLine, TAIL_Q, TAILS, TAU_Q, TAUS, trueLine, type Part } from "./quantile/settings";
import { BandLegend, Challenged, LineLegend, Scatter } from "./quantile/views";

export default function Quantile(): JSX.Element {
  useDocumentTitle(tr("Atlas — Régression quantile", "Atlas — Quantile regression"));

  const [part, setPart] = useState<Part>("line");
  const [seed, setSeed] = useState(QUANTILE.seed);
  const [tau, setTau] = useState(0.9);
  const [showMean, setShowMean] = useState(true);
  const [showTruth, setShowTruth] = useState(false);
  const [method, setMethod] = useState<Method>("quantile");
  const [tail, setTail] = useState(0.1);
  const [n, setN] = useState(PART_SIZES[2]);
  const [broken, setBroken] = useState(() => untouched(QUANTILE_CHALLENGES));

  const points = useMemo(() => pointsOf(seed, QUANTILE.n), [seed]);
  const line = useMemo(() => fitQuantile(points, tau), [points, tau]);
  const mean = useMemo(() => fitLine(points), [points]);
  const fresh = useMemo(() => freshOf(seed), [seed]);
  const wide = useMemo(() => pointsOf(seed, n), [seed, n]);
  const band = useMemo(() => bandOf(method, wide, tail), [wide, method, tail]);
  const shares = useMemo(() => thirds(band, seed), [band, seed]);
  const reset = () => {
    setSeed(QUANTILE.seed);
    setTau(0.9);
    setShowMean(true);
    setShowTruth(false);
    setMethod("quantile");
    setTail(0.1);
    setN(PART_SIZES[2]);
  };

  const entries = [quantileLine(line, tr(`droite à ${percent(tau)}`, `${percent(tau)} line`)), ...(showMean ? [meanLine(mean)] : []), ...(showTruth ? [trueLine(trueLineOf(tau))] : [])];
  const under = shareUnder(line, fresh);

  return (
    <FicheLayers to="/regression-quantile" title={tr("Régression quantile", "Quantile regression")} minutes={14}
      lead={tr("Ajustez non la moyenne mais un quantile : la droite qui laisse une part τ des points sous elle. La médiane ne se laisse pas tirer par quelques points aberrants, et deux quantiles font une bande qui suit le bruit.",
        "Fit not the mean but a quantile: the line that leaves a share τ of the points under it. The median is not pulled by a few outliers, and two quantiles make a band that follows the noise.")}
      goals={[
        tr("comprendre la perte en V, qui coûte τ d’un côté de la droite et 1 − τ de l’autre ;", "understand the V-shaped loss, which costs τ on one side of the line and 1 − τ on the other;"),
        tr("voir pourquoi la médiane résiste aux valeurs aberrantes et pas la moyenne ;", "see why the median resists outliers and the mean does not;"),
        tr("construire une bande de prévision dont la largeur suit le bruit.", "build a prediction band whose width follows the noise."),
      ]}
      needs={[{ to: "/regression-lineaire", name: tr("Régression linéaire", "Linear regression") }, { to: "/fonctions-de-perte", name: tr("Fonctions de perte", "Loss functions") }]}
      lesson={(go) => <QuantileLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
          result={part === "line" ? (
            <ResultCard headline={[tr("Part des points neufs sous la droite", "Share of fresh points under the line"), percent(under)]}
              reading={quantileReading({ tau, under, slope: line.b, meanSlope: mean.b })}
              figures={[
                [tr("Part visée (τ)", "Share aimed at (τ)"), percent(tau)],
                [tr("Pente de la droite", "Slope of the line"), num(line.b, 2)],
                [tr("Pente des moindres carrés", "Least squares slope"), num(mean.b, 2)],
                [tr("Perte en V", "V-shaped loss"), num(pinballLoss(points, line, tau))],
              ]} />
          ) : (
            <ResultCard headline={[tr("Part des points neufs dans la bande, au pire tiers", "Share of fresh points inside the band, in the worst third"), percent(shares.reduce((a, b) => (Math.abs(b - (1 - 2 * tail)) > Math.abs(a - (1 - 2 * tail)) ? b : a)))]}
              reading={bandReading({ method, target: 1 - 2 * tail, shares })}
              figures={[
                [tr("Tiers de gauche", "Left third"), percent(shares[0])],
                [tr("Tiers du milieu", "Middle third"), percent(shares[1])],
                [tr("Tiers de droite", "Right third"), percent(shares[2])],
                [tr("Part visée", "Share aimed at"), percent(1 - 2 * tail)],
              ]} />
          )}
          controls={part === "line" ? (
            <>
              <Slider question={TAU_Q} value={tau} output={percent(tau)} min={0.05} max={0.95} step={0.05} ends={["5 %", "95 %"]} onChange={setTau} />
              <details className="more">
                <summary>{tr("Un autre réglage", "More settings")}</summary>
                <div className="control-block row">
                  <button type="button" className="btn small" aria-pressed={showMean} onClick={() => setShowMean((v) => !v)}>{showMean ? tr("Cacher les moindres carrés", "Hide least squares") : tr("Montrer les moindres carrés", "Show least squares")}</button>
                  <button type="button" className="btn small" aria-pressed={showTruth} onClick={() => setShowTruth((v) => !v)}>{showTruth ? tr("Cacher la vraie droite", "Hide the true line") : tr("Montrer la vraie droite", "Show the true line")}</button>
                  <button type="button" className="btn small" onClick={() => setSeed((s) => s + 1)}>{tr("Nouveau tirage", "New draw")}</button>
                  <button type="button" className="btn small" onClick={reset}>{tr("Réinitialiser", "Reset")}</button>
                </div>
              </details>
            </>
          ) : (
            <>
              <Choice question={BAND_Q} value={method} options={BAND_OPTIONS} onChange={setMethod} />
              <Choice question={TAIL_Q} value={tail} options={TAILS} onChange={setTail} />
              <Choice question={POINTS_Q} value={n} options={PART_SIZES.map((v): [number, string] => [v, String(v)])} onChange={setN} />
              <details className="more">
                <summary>{tr("Un autre réglage", "More settings")}</summary>
                <div className="control-block row">
                  <button type="button" className="btn small" onClick={() => setSeed((s) => s + 1)}>{tr("Nouveau tirage", "New draw")}</button>
                  <button type="button" className="btn small" onClick={reset}>{tr("Réinitialiser", "Reset")}</button>
                </div>
              </details>
            </>
          )}>
          {part === "line"
            ? <><Scatter points={points} lines={entries} split={line} /><LineLegend entries={entries} /></>
            : <><Scatter points={wide} band={band} thirds /><BandLegend /></>}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={QUANTILE_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("method") && <Choice question={challenge.id === "band" ? BAND_Q : METHOD_Q} value={knobs.method} options={challenge.id === "band" ? BAND_OPTIONS : METHOD_OPTIONS} onChange={(next) => set({ method: next })} />}
              {challenge.offers.includes("tau") && challenge.id === "outlier" && knobs.method === "quantile" && <Choice question={QUANTILE_Q} value={knobs.tau} options={TAUS} onChange={(next) => set({ tau: next })} />}
              {challenge.offers.includes("tau") && challenge.id === "cross" && <Choice question={TAIL_Q} value={knobs.tau} options={LOW_TAILS} onChange={(next) => set({ tau: next })} />}
              {challenge.offers.includes("n") && <Choice question={POINTS_Q} value={knobs.n} options={CROSS_SIZES.map((v): [number, string] => [v, String(v)])} onChange={(next) => set({ n: next })} />}
            </>
          )} />
      )}
      memo={() => <QuantileMemo />} />
  );
}

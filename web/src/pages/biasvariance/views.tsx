import type { JSX, SVGProps } from "react";
import { Plot } from "../../components/lab/Plot";
import { SemiLog } from "../../components/lab/SemiLog";
import { AMBER, BG, CORAL, cx, cy, MINT, MUTED, SKY, TEXT, curve } from "../../components/lab/view";
import { decomposeAt, type errorByDegree, type repeatedFits } from "../../lib/demos/foundations";
import { truth } from "../../lib/demos/penalized";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { DEGREES, NOISE, REFERENCE_DRAWS, clamp } from "./settings";

export type Fits = ReturnType<typeof repeatedFits>;
export type ByDegree = ReturnType<typeof errorByDegree>;

/** The curves fitted on successive samples, their mean, the truth, and the predictions at x₀. */
export function Curves({ fits, x0, handlers, withSample = true }: {
  fits: Fits; x0: number; handlers?: SVGProps<SVGSVGElement>; withSample?: boolean;
}): JSX.Element {
  const latest = fits[fits.length - 1];
  const parts = decomposeAt(fits, x0, NOISE);
  return (
    <>
      <Plot label={tr("Courbes ajustées sur des échantillons successifs", "Curves fitted on successive samples")} handlers={handlers}>
        {fits.slice(0, -1).map((r, i) => <polyline key={i} points={curve(r.f)} fill="none" stroke={CORAL} strokeWidth={1.2} opacity={0.22} />)}
        {withSample && latest.sample.map((p, i) => <circle key={i} cx={cx(p.x)} cy={cy(p.y)} r={4.5} fill={SKY} stroke={BG} strokeWidth={1.5} />)}
        <polyline points={curve(latest.f)} fill="none" stroke={CORAL} strokeWidth={2.5} />
        <polyline points={curve((x) => fits.reduce((s, r) => s + r.f(x), 0) / fits.length)} fill="none" stroke={TEXT} strokeWidth={3.5} />
        <polyline points={curve(truth)} fill="none" stroke={MINT} strokeWidth={2.5} strokeDasharray="7 6" />
        <line x1={cx(x0)} x2={cx(x0)} y1={0} y2={430} stroke={AMBER} strokeWidth={1.5} />
        {parts.predictions.map((v, i) => <circle key={i} cx={cx(x0)} cy={clamp(cy(v), -999, 999)} r={3} fill={AMBER} opacity={0.65} />)}
        <circle cx={cx(x0)} cy={clamp(cy(parts.mean), -999, 999)} r={6} fill={TEXT} stroke={BG} strokeWidth={2} />
        <circle cx={cx(x0)} cy={cy(truth(x0))} r={6} fill={MINT} stroke={BG} strokeWidth={2} />
      </Plot>
      <div className="legend">
        <span><i style={{ background: CORAL }} /><b>{tr("un ajustement par échantillon", "one fit per sample")}</b></span>
        <span><i style={{ background: TEXT }} /><b>{tr("leur moyenne", "their average")}</b></span>
        <span><i className="dashed" style={{ background: MINT }} /><b>{tr("vraie relation", "true relationship")}</b></span>
        {withSample && <span><i style={{ background: SKY }} /><b>{tr("dernier échantillon", "latest sample")}</b></span>}
        <span><i style={{ background: AMBER }} /><b>{tr("prédictions en x₀", "predictions at x₀")}</b></span>
      </div>
    </>
  );
}

/** The expected error at x₀ in its three pieces, side by side. */
export function Pieces({ parts, x0 }: { parts: ReturnType<typeof decomposeAt>; x0: number }): JSX.Element {
  return (
    <>
      <h3>{tr(`L'erreur attendue en x₀ = ${num(x0, 2)}, en trois morceaux`, `The expected error at x₀ = ${num(x0, 2)}, in three pieces`)}</h3>
      <div className="stack" role="img" aria-label={tr(`Bruit ${num(parts.noise2, 4)}, biais au carré ${num(parts.bias2, 4)}, variance ${num(parts.variance, 4)}`, `Noise ${num(parts.noise2, 4)}, squared bias ${num(parts.bias2, 4)}, variance ${num(parts.variance, 4)}`)}>
        {([[tr("bruit", "noise"), parts.noise2, MUTED], [tr("biais²", "bias²"), parts.bias2, SKY], ["variance", parts.variance, AMBER]] as const).map(([name, value, color]) => (
          <i key={name} style={{ flexGrow: value / parts.total, background: color }} />
        ))}
      </div>
      <div className="legend">
        <span><i style={{ background: MUTED }} /><b>{tr("bruit", "noise")} {num(parts.noise2, 4)}</b></span>
        <span><i style={{ background: SKY }} /><b>{tr("biais²", "bias²")} {num(parts.bias2, 4)}</b></span>
        <span><i style={{ background: AMBER }} /><b>variance {num(parts.variance, 4)}</b></span>
      </div>
    </>
  );
}

/** Bias, variance, error on new data and training error for each degree, on a log scale. */
export function DegreeChart({ byDegree, degree, onSelect }: { byDegree: ByDegree; degree: number; onSelect: (d: number) => void }): JSX.Element {
  return (
    <>
      <p className="hint">{tr("Cliquez pour choisir un degré. Échelle logarithmique.", "Click to choose a degree. Logarithmic scale.")}</p>
      <SemiLog degrees={DEGREES} selected={degree} label={tr("Biais, variance et erreur en fonction du degré", "Bias, variance and error as a function of degree")} onSelect={onSelect}
        series={[
          { name: tr("erreur attendue", "expected error"), color: CORAL, values: byDegree.map((r) => r.total) },
          { name: tr("biais²", "bias²"), color: SKY, values: byDegree.map((r) => r.bias2) },
          { name: "variance", color: AMBER, values: byDegree.map((r) => r.variance) },
          { name: tr("entraînement", "training"), color: MINT, values: byDegree.map((r) => r.training) },
          { name: tr("bruit", "noise"), color: MUTED, values: byDegree.map((r) => r.noise2), dashed: true },
        ]} />
      <div className="legend">
        <span><i style={{ background: CORAL }} /><b>{tr("erreur attendue sur du neuf", "expected error on new data")}</b></span>
        <span><i className="dotted" style={{ background: SKY }} /><b>{tr("biais²", "bias²")}</b></span>
        <span><i className="dashdot" style={{ background: AMBER }} /><b>variance</b></span>
        <span><i className="dashdotdot" style={{ background: MINT }} /><b>{tr("erreur d'entraînement", "training error")}</b></span>
        <span><i className="dashed" style={{ background: MUTED }} /><b>{tr("bruit σ² (pointillés)", "noise σ² (dotted)")}</b></span>
      </div>
      <p className="muted small-text">{tr(`Moyennes sur ${REFERENCE_DRAWS} échantillons et sur x entre −0,9 et 0,9.`, `Averages over ${REFERENCE_DRAWS} samples and over x between −0.9 and 0.9.`)}</p>
    </>
  );
}

import type { JSX, SVGProps } from "react";
import { Plot } from "../../components/lab/Plot";
import { legendKeys } from "../../components/lab/patterns";
import { SemiLog, type Series } from "../../components/lab/SemiLog";
import { AMBER, BG, CORAL, curve, cx, cy, MINT, MUTED, SKY } from "../../components/lab/view";
import { byCoefficients, COEFFICIENTS, curveRun, type CurveKnobs } from "../../lib/challenges/splines";
import type { Point } from "../../lib/demos/penalized";
import { REACH, wave, type Fitted, type Kind } from "../../lib/demos/splines";
import { tr } from "../../lib/i18n";
import { KIND_COLORS, KIND_NAMES } from "./settings";

/** The points, the curve fitted on them, the true curve, the knots, and the stretch where no point lies. */
export function Fit({ points, fit, truth = true, handlers }: { points: Point[]; fit: Fitted; truth?: boolean; handlers?: SVGProps<SVGSVGElement> }): JSX.Element {
  return (
    <>
      <Plot label={tr("Points, courbe ajustée et vraie courbe", "Points, fitted curve and true curve")} handlers={handlers}>
        <rect x={cx(-1.08)} y={0} width={cx(-REACH) - cx(-1.08)} height={430} fill={MUTED} fillOpacity={0.08} />
        <rect x={cx(REACH)} y={0} width={cx(1.08) - cx(REACH)} height={430} fill={MUTED} fillOpacity={0.08} />
        <text x={cx(-1.05)} y={cy(1.85)} fill={MUTED} fontSize={12}>{tr("pas de points", "no points")}</text>
        <text x={cx(1.05)} y={cy(1.85)} fill={MUTED} fontSize={12} textAnchor="end">{tr("pas de points", "no points")}</text>
        {truth && <polyline points={curve(wave)} fill="none" stroke={MINT} strokeWidth={2.5} strokeDasharray="7 6" />}
        {fit.knots.map((k) => <line key={k} x1={cx(k)} x2={cx(k)} y1={cy(-2.1)} y2={cy(-1.8)} stroke={AMBER} strokeWidth={3} />)}
        <polyline points={curve(fit.f)} fill="none" stroke={CORAL} strokeWidth={3.5} />
        {points.map((p, i) => <circle key={i} cx={cx(p.x)} cy={cy(p.y)} r={points.length > 30 ? 4.5 : 6} fill={SKY} stroke={BG} strokeWidth={2} />)}
      </Plot>
      <div className="legend">
        <span><i style={{ background: CORAL }} /><b>{tr("courbe ajustée", "fitted curve")}</b></span>
        {truth && <span><i className="dashed" style={{ background: MINT }} /><b>{tr("vraie courbe", "true curve")}</b></span>}
        <span><i style={{ background: SKY }} /><b>{tr("points d’entraînement", "training points")}</b></span>
        {fit.knots.length > 0 && <span><i style={{ background: AMBER }} /><b>{tr("nœuds", "knots")}</b></span>}
      </div>
    </>
  );
}

/** The error on fresh points of each family, and the training error of one of them, for every number of coefficients, on a log scale. */
export function ErrorChart({ kind, size, n, seed, onSelect }: { kind: Kind; size: number; n?: number; seed?: number; onSelect: (size: number) => void }): JSX.Element {
  const all = byCoefficients(seed, n);
  const series: Series[] = [
    ...(["polynomial", "cubic", "natural"] as const).map((k) => ({ name: tr(`${KIND_NAMES[k]}, points neufs`, `${KIND_NAMES[k]}, fresh points`), color: KIND_COLORS[k], values: all[k].fresh })),
    { name: tr(`${KIND_NAMES[kind]}, entraînement`, `${KIND_NAMES[kind]}, training`), color: SKY, values: all[kind].train },
  ];
  const keys = legendKeys(series);
  return (
    <>
      <p className="hint">{tr("Cliquez pour choisir le nombre de coefficients. Échelle logarithmique.", "Click to choose the number of coefficients. Logarithmic scale.")}</p>
      <SemiLog degrees={COEFFICIENTS} selected={size} series={series} xName={tr("coefficients", "coefficients")} onSelect={onSelect}
        label={tr("Erreur des trois familles selon le nombre de coefficients", "Error of the three families by number of coefficients")} />
      <div className="legend">
        {series.map((s, i) => <span key={s.name}><i className={keys[i]} style={{ background: s.color }} /><b>{s.name}</b></span>)}
      </div>
    </>
  );
}

/** The chart of a challenge: the data and the curve as the knobs leave them. */
export function Challenged({ knobs }: { knobs: CurveKnobs }): JSX.Element {
  const run = curveRun(knobs.kind, knobs.size, knobs.points);
  return <Fit points={run.points} fit={run.fit} />;
}

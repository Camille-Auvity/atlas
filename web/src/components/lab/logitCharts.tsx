import type { JSX, PointerEvent } from "react";
import { confusion, probability, type Logit, type Obs } from "../../lib/demos/logit";
import { LANG, tr } from "../../lib/i18n";
import { svgPoint } from "../../lib/svg";
import { B, H, height, HIGH, L, LOW, py, R, sx, T, W } from "./logitView";
import type { SvgHandlers } from "./Plot";
import { AMBER, BG, CORAL, join, LINE, MINT, MUTED, SKY, TEXT } from "./view";
import { dashOf, type PatternName } from "./patterns";
import { dmath } from "../../lib/dmath";

/** A number written with the decimal mark of the language. */
const point = (text: string) => (LANG === "en" ? text : text.replace(".", ","));
const SPREADS = Array.from({ length: 201 }, (_, i) => LOW + ((HIGH - LOW) * i) / 200);
const trace = (f: (s: number) => number) => join(SPREADS.map((s) => [sx(s), Math.max(-999, Math.min(999, py(f(s))))]));

/** Outcomes against the term spread, with the fitted probability and the alarm threshold. */
export function LogitChart({ obs, model, threshold, truth, straight, handlers }: {
  obs: Obs[]; model: Logit; threshold: number; truth: Logit | null; straight: { a: number; b: number } | null; handlers: SvgHandlers;
}): JSX.Element {
  // The spread where the probability equals the threshold; alarms lie on one side of it.
  const cut = model.b1 === 0 ? Number.NaN : (dmath.log(threshold / (1 - threshold)) - model.b0) / model.b1;
  const edge = sx(Math.max(LOW, Math.min(HIGH, cut)));
  const alarm = model.b1 < 0 ? { x: sx(LOW), width: edge - sx(LOW) } : { x: edge, width: sx(HIGH) - edge };

  return (
    <svg className="viz draggable" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("Récessions observées et probabilité estimée selon l'écart de taux", "Observed recessions and estimated probability by rate spread")}
      {...handlers} onPointerCancel={handlers.onPointerUp}>
      <defs><clipPath id="logit-area"><rect x={L} y={T} width={W - L - R} height={H - T - B} /></clipPath></defs>
      {Number.isFinite(cut) && <rect x={alarm.x} y={T} width={Math.max(0, alarm.width)} height={H - T - B} fill={AMBER} opacity={0.07} />}
      {[0, 0.25, 0.5, 0.75, 1].map((p) => (
        <g key={p}>
          <line x1={L} y1={py(p)} x2={W - R} y2={py(p)} stroke={LINE} />
          <text x={L - 8} y={py(p) + 4} fill={MUTED} fontSize={12} textAnchor="end">{point(String(p))}</text>
        </g>
      ))}
      {[-2, -1, 0, 1, 2, 3, 4].map((s) => <text key={s} x={sx(s)} y={H - 22} fill={MUTED} fontSize={12} textAnchor="middle">{s}</text>)}
      <text x={W - R} y={H - 5} fill={MUTED} fontSize={12} textAnchor="end">{tr("écart de taux 10 ans − 3 mois, en points", "10-year minus 3-month rate spread, in points")}</text>
      <g clipPath="url(#logit-area)">
        <line x1={L} x2={W - R} y1={py(threshold)} y2={py(threshold)} stroke={TEXT} strokeDasharray="3 6" />
        {Number.isFinite(cut) && <line x1={sx(cut)} x2={sx(cut)} y1={T} y2={H - B} stroke={TEXT} strokeDasharray="3 6" />}
        {truth && <polyline points={trace((s) => probability(truth, s))} fill="none" stroke={MINT} strokeWidth={2} strokeDasharray="6 6" opacity={0.85} />}
        {straight && <polyline points={trace((s) => straight.a + straight.b * s)} fill="none" stroke={SKY} strokeWidth={2.5} />}
        <polyline points={trace((s) => probability(model, s))} fill="none" stroke={CORAL} strokeWidth={3.5} strokeLinejoin="round" />
        {obs.map((o, i) => {
          const wrong = probability(model, o.s) > threshold !== (o.y === 1);
          const x = sx(o.s);
          const y = height(o, i);
          const stroke = wrong ? TEXT : BG;
          return o.y === 1
            ? <path key={i} d={`M${x} ${y - 8}l8 8l-8 8l-8 -8z`} fill={AMBER} stroke={stroke} strokeWidth={2} cursor="grab" />
            : <circle key={i} cx={x} cy={y} r={6} fill={SKY} stroke={stroke} strokeWidth={2} cursor="grab" />;
        })}
      </g>
      <text x={L + 6} y={T + 12} fill={MUTED} fontSize={12}>{tr("probabilité de récession dans 12 mois", "probability of a recession within 12 months")}</text>
    </svg>
  );
}

const CUTS = Array.from({ length: 97 }, (_, i) => 0.02 + i / 100);
const tx = (t: number) => L + t * (W - L - R);
const ry = (v: number) => T + (1 - v) * (H - T - B);

/** What each alarm threshold costs, for one fitted model; a click picks the threshold. */
export function RatesChart({ obs, model, threshold, onSelect }: {
  obs: Obs[]; model: Logit; threshold: number; onSelect: (threshold: number) => void;
}): JSX.Element {
  const results = CUTS.map((t) => confusion(obs, model, t));
  // The patterns are kept off the dashes of the baseline, and the legend beside the chart draws the same ones.
  const series: [string, number[], PatternName | undefined][] = [
    [SKY, results.map((r) => r.falsePositiveRate), undefined],
    [AMBER, results.map((r) => r.falseNegativeRate), "dotted"],
    [MINT, results.map((r) => r.accuracy), "dashdot"],
  ];
  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const [x] = svgPoint(event.currentTarget, event);
    onSelect(Math.round(Math.max(0.02, Math.min(0.98, (x - L) / (W - L - R))) * 100) / 100);
  };

  return (
    <svg className="viz clickable" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("Taux d'erreur et exactitude selon le seuil d'alerte", "Error rates and accuracy by alert threshold")} onPointerDown={pick}>
      {[0, 0.25, 0.5, 0.75, 1].map((v) => (
        <g key={v}>
          <line x1={L} y1={ry(v)} x2={W - R} y2={ry(v)} stroke={LINE} />
          <text x={L - 8} y={ry(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{v * 100}</text>
        </g>
      ))}
      {[0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => <text key={t} x={tx(t)} y={H - 22} fill={MUTED} fontSize={12} textAnchor="middle">{point(String(t))}</text>)}
      <text x={W - R} y={H - 5} fill={MUTED} fontSize={12} textAnchor="end">{tr("seuil d'alerte", "alert threshold")}</text>
      <line x1={L} x2={W - R} y1={ry(results[0].baseline)} y2={ry(results[0].baseline)} stroke={MUTED} strokeDasharray="6 6" />
      {series.map(([color, values, pattern]) => (
        <polyline key={color} points={join(CUTS.map((t, i) => [tx(t), ry(values[i])]))} fill="none" stroke={color} strokeWidth={2.5} strokeDasharray={dashOf(pattern)} />
      ))}
      <line x1={tx(threshold)} x2={tx(threshold)} y1={T} y2={H - B} stroke={TEXT} strokeWidth={2} strokeDasharray="4 5" />
    </svg>
  );
}

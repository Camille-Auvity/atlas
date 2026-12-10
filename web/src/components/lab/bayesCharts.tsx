import type { JSX } from "react";
import { density, type Bell, type Bin, type Verdict } from "../../lib/demos/bayes";
import { num, percentOf } from "../../lib/format";
import { LOCALE, tr } from "../../lib/i18n";
import { chartWidth as W, isNarrow } from "./frame";
import { PLANE_B, PLANE_T, TICKS, unitPlane } from "./unitPlane";
import { AMBER, BG, CORAL, join, LINE, MUTED, SKY, TEXT } from "./view";
import { dmath } from "../../lib/dmath";

const decimal = (v: number) => v.toLocaleString(LOCALE);
/** The log-odds shown at each side of the evidence chart; anything beyond sits on the edge. */
const EDGE = 6;
const MARKS = [0.01, 0.1, 0.5, 0.9, 0.99];
const ROW = 36;

/** How each word moves the log-odds of bad news, from the prior to the verdict. */
export function EvidenceChart({ words, verdict }: { words: string[]; verdict: Verdict }): JSX.Element {
  const L = isNarrow() ? 92 : 140;
  const R = 16;
  const T = 24;
  const height = T + (words.length + 2) * ROW + 34;
  const clip = (z: number) => Math.max(-EDGE, Math.min(EDGE, z));
  const x = (z: number) => L + ((clip(z) + EDGE) / (2 * EDGE)) * (W - L - R);
  const row = (i: number) => T + i * ROW + ROW / 2;
  const after = verdict.weights.reduce<number[]>((sums, w) => [...sums, sums[sums.length - 1] + w], [verdict.prior]);
  const name = (i: number, text: string, strong = false) => (
    <text x={L - 12} y={row(i) + 4} fill={strong ? TEXT : MUTED} fontSize={13} textAnchor="end" fontWeight={strong ? 700 : 400}>{text}</text>
  );

  return (
    <svg className="viz" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={tr("Le poids de chaque mot, de l’a priori au verdict", "The weight of each word, from the prior to the verdict")}>
      <text x={L} y={13} fill={SKY} fontSize={12}>{isNarrow() ? tr("← bonne", "← good") : tr("← bonne nouvelle", "← good news")}</text>
      <text x={W - R} y={13} fill={CORAL} fontSize={12} textAnchor="end">{isNarrow() ? tr("mauvaise →", "bad →") : tr("mauvaise nouvelle →", "bad news →")}</text>
      {MARKS.map((p) => {
        const at = x(dmath.log(p / (1 - p)));
        return (
          <g key={p}>
            <line x1={at} x2={at} y1={T} y2={height - 30} stroke={p === 0.5 ? MUTED : LINE} strokeDasharray={p === 0.5 ? "5 5" : undefined} />
            <text x={at} y={height - 12} fill={MUTED} fontSize={12} textAnchor="middle">{percentOf(p)}</text>
          </g>
        );
      })}
      {name(0, tr("a priori", "prior"))}
      <circle cx={x(verdict.prior)} cy={row(0)} r={6} fill={AMBER} stroke={BG} strokeWidth={1.5} />
      {words.map((word, i) => {
        const from = after[i];
        const to = after[i + 1];
        const weight = verdict.weights[i];
        const known = !Number.isNaN(from) && !Number.isNaN(to);
        const rises = weight > 0;
        const factor = dmath.exp(Math.abs(weight));
        const left = known ? Math.min(x(from), x(to)) : 0;
        const wide = known ? Math.max(2, Math.abs(x(to) - x(from))) : 0;
        // The factor is written past the end of the bar, or before it when there is no room left.
        const room = left + wide + 56 < W;
        return (
          <g key={`${word}-${i}`}>
            {name(i + 1, word)}
            {known ? (
              <>
                <rect x={left} y={row(i + 1) - 9} width={wide} height={18} rx={3} fill={rises ? CORAL : SKY} />
                <text x={room ? left + wide + 6 : left - 6} y={row(i + 1) + 4} fill={TEXT} fontSize={12} textAnchor={room ? "start" : "end"}>
                  {weight < 0 ? "÷" : "×"} {Number.isFinite(factor) ? num(factor, 1) : "∞"}
                </text>
              </>
            ) : <text x={x(0)} y={row(i + 1) + 4} fill={MUTED} fontSize={12} textAnchor="middle">{tr("indécidable", "undecidable")}</text>}
          </g>
        );
      })}
      {name(words.length + 1, tr("verdict", "verdict"), true)}
      {Number.isNaN(verdict.p)
        ? <text x={x(0)} y={row(words.length + 1) + 4} fill={TEXT} fontSize={13} textAnchor="middle">{tr("aucune classe possible", "no class possible")}</text>
        : <path d={`M${x(verdict.total)} ${row(words.length + 1) - 10}l10 10l-10 10l-10 -10z`} fill={verdict.p > 0.5 ? CORAL : SKY} stroke={TEXT} strokeWidth={1.5} />}
    </svg>
  );
}

const XS = Array.from({ length: 241 }, (_, i) => i / 240);

/** One column seen through each class: two bell curves, and where the new client falls. */
export function BellChart({ feature, bells, value }: { feature: string; bells: [Bell, Bell]; value: number }): JSX.Element {
  const height = isNarrow() ? 150 : 160;
  const L = 36;
  const R = 16;
  const T = 12;
  const B = 28;
  const top = Math.max(...bells.flatMap((b) => [density(b, b.mean), density(b, value)])) * 1.08;
  const x = (v: number) => L + v * (W - L - R);
  const y = (v: number) => T + (1 - v / top) * (height - T - B);
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={tr(`Les deux cloches de ${feature}, et la valeur du nouveau client`, `The two bell curves of ${feature}, and the new client’s value`)}>
      <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} stroke={MUTED} />
      {[0, 0.25, 0.5, 0.75, 1].map((v) => <text key={v} x={x(v)} y={height - 9} fill={MUTED} fontSize={12} textAnchor="middle">{decimal(v)}</text>)}
      <text x={L + 2} y={T + 10} fill={MUTED} fontSize={12}>{feature}</text>
      {bells.map((bell, c) => {
        const color = c === 1 ? CORAL : SKY;
        const line = join(XS.map((v) => [x(v), y(density(bell, v))]));
        return (
          <g key={c}>
            <polygon points={`${x(0)},${y(0)} ${line} ${x(1)},${y(0)}`} fill={color} opacity={0.14} />
            <polyline points={line} fill="none" stroke={color} strokeWidth={2.5} />
          </g>
        );
      })}
      <line x1={x(value)} x2={x(value)} y1={T} y2={y(0)} stroke={AMBER} strokeWidth={2} strokeDasharray="5 4" />
      {bells.map((bell, c) => <circle key={c} cx={x(value)} cy={y(density(bell, value))} r={5} fill={c === 1 ? CORAL : SKY} stroke={TEXT} strokeWidth={1.5} />)}
    </svg>
  );
}

/** What was announced against what happened, group by group; a disc is as large as its group. */
export function ReliabilityChart({ bins }: { bins: Bin[] }): JSX.Element {
  const { side, x, y } = unitPlane();
  const total = bins.reduce((t, b) => t + b.n, 0);
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${PLANE_T + side + PLANE_B}`} role="img" aria-label={tr("Part observée de défauts selon la probabilité annoncée", "Observed share of defaults by announced probability")}>
      {TICKS.map((v) => (
        <g key={v}>
          <line x1={x(0)} y1={y(v)} x2={x(1)} y2={y(v)} stroke={LINE} />
          <line x1={x(v)} y1={y(0)} x2={x(v)} y2={y(1)} stroke={LINE} />
          <text x={x(0) - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{decimal(v)}</text>
          <text x={x(v)} y={y(0) + 18} fill={MUTED} fontSize={12} textAnchor="middle">{decimal(v)}</text>
        </g>
      ))}
      <text x={x(1)} y={y(0) + 36} fill={MUTED} fontSize={12} textAnchor="end">{tr("probabilité annoncée", "announced probability")}</text>
      <text x={x(0) + 8} y={y(1) + 16} fill={MUTED} fontSize={12}>{tr("part observée de défauts", "observed share of defaults")}</text>
      <line x1={x(0)} y1={y(0)} x2={x(1)} y2={y(1)} stroke={MUTED} strokeDasharray="6 6" />
      {bins.map((b, i) => <line key={`gap${i}`} x1={x(b.mean)} x2={x(b.mean)} y1={y(b.mean)} y2={y(b.share)} stroke={AMBER} strokeWidth={2} />)}
      <polyline points={join(bins.map((b) => [x(b.mean), y(b.share)]))} fill="none" stroke={CORAL} strokeWidth={2} />
      {bins.map((b, i) => <circle key={i} cx={x(b.mean)} cy={y(b.share)} r={3.5 + 14 * Math.sqrt(b.n / total)} fill={CORAL} fillOpacity={0.75} stroke={BG} strokeWidth={1.5} />)}
    </svg>
  );
}

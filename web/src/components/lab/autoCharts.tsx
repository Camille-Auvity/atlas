import { useId, type JSX } from "react";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { chartWidth as W, isNarrow } from "./frame";
import { AMBER, BG, CORAL, join, LINE, MINT, MUTED, SKY, TEXT } from "./view";

const L = 44;
const R = 16;
const T = 16;
const B = 32;

/** The part of the plane every cloud of this fiche fits in. */
const MIDDLE = 0.18;
const HALF_HEIGHT = 1.12;

export type Line = { through: number[]; along: number[] };

/**
 * Points of the plane, each tied to the version the network rebuilds, with the
 * path of everything a one-number bottleneck can rebuild. Both axes share a unit.
 */
export function RebuildPlot({ points, rebuilt, path = null, line = null, odd = [] }: {
  points: number[][]; rebuilt: number[][]; path?: number[][] | null; line?: Line | null;
  /** Points apart from the data, tied to their rebuilt version too, and ringed when the alarm goes off. */
  odd?: { point: number[]; rebuilt: number[]; alarm: boolean }[];
}): JSX.Element {
  const H = isNarrow() ? 330 : 430;
  const clip = useId();
  // The unit is the largest that holds the cloud in both directions.
  const unit = Math.min((H - T - B) / (2 * HALF_HEIGHT), (W - L - R) / 2.9);
  const x = (v: number) => L + (W - L - R) / 2 + v * unit;
  const y = (v: number) => T + (H - T - B) / 2 - (v - MIDDLE) * unit;
  const wide = (W - L - R) / 2 / unit;
  const high = (H - T - B) / 2 / unit;
  const steps = (low: number, up: number) => [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2].filter((v) => v >= low && v <= up);
  const xs = steps(-wide, wide);
  const tie = (from: number[], to: number[], key: number, color: string) => <line key={key} x1={x(from[0])} y1={y(from[1])} x2={x(to[0])} y2={y(to[1])} stroke={color} opacity={0.55} />;

  return (
    <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("Les points et leur reconstruction par l’autoencodeur", "The points and their reconstruction by the autoencoder")}>
      <defs><clipPath id={clip}><rect x={L} y={T} width={W - L - R} height={H - T - B} /></clipPath></defs>
      {steps(MIDDLE - high, MIDDLE + high).map((v) => (
        <g key={v}>
          <line x1={L} y1={y(v)} x2={W - R} y2={y(v)} stroke={LINE} />
          <text x={L - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{num(v, 1)}</text>
        </g>
      ))}
      {xs.map((v) => <text key={v} x={x(v)} y={H - 12} fill={MUTED} fontSize={12} textAnchor="middle">{num(v, 1)}</text>)}
      <g clipPath={`url(#${clip})`}>
        {line && (
          <line x1={x(line.through[0] - 5 * line.along[0])} y1={y(line.through[1] - 5 * line.along[1])}
            x2={x(line.through[0] + 5 * line.along[0])} y2={y(line.through[1] + 5 * line.along[1])} stroke={MINT} strokeWidth={2} strokeDasharray="7 6" />
        )}
        {points.map((p, i) => tie(p, rebuilt[i], i, MUTED))}
        {odd.map((o, i) => tie(o.point, o.rebuilt, i, AMBER))}
        {path && <polyline points={join(path.map((p) => [x(p[0]), y(p[1])]))} fill="none" stroke={CORAL} strokeWidth={3.5} strokeLinejoin="round" />}
        {rebuilt.map((p, i) => <circle key={i} cx={x(p[0])} cy={y(p[1])} r={2.5} fill={CORAL} />)}
        {points.map((p, i) => <circle key={i} cx={x(p[0])} cy={y(p[1])} r={4} fill={SKY} stroke={BG} strokeWidth={1.2} />)}
        {odd.map((o, i) => (
          <g key={i}>
            {o.alarm && <circle cx={x(o.point[0])} cy={y(o.point[1])} r={12} fill="none" stroke={TEXT} strokeWidth={1.5} />}
            <path d={`M${x(o.point[0])} ${y(o.point[1]) - 7}l7 7l-7 7l-7 -7z`} fill={AMBER} stroke={BG} strokeWidth={1.2} />
            <circle cx={x(o.rebuilt[0])} cy={y(o.rebuilt[1])} r={2.5} fill={AMBER} />
          </g>
        ))}
      </g>
    </svg>
  );
}

/** One month of yield changes, maturity by maturity, and the two versions rebuilt from 3 numbers. */
export function RatePlot({ real, pca, autoencoder, reach }: { real: number[]; pca: number[]; autoencoder: number[]; reach: number }): JSX.Element {
  const H = 340;
  const x = (m: number) => L + 4 + ((m - 1) / 29) * (W - L - R - 8);
  const y = (v: number) => T + ((reach - v) / (2 * reach)) * (H - T - B - 12);
  const trace = (values: number[]) => join(values.map((v, j) => [x(j + 1), y(v)]));
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("Un nouveau mois : les 30 variations de taux et leurs deux reconstructions", "A new month: the 30 yield changes and their two reconstructions")}>
      {[-1, -0.5, 0, 0.5, 1].map((share) => (
        <g key={share}>
          <line x1={L} y1={y(share * reach)} x2={W - R} y2={y(share * reach)} stroke={share === 0 ? MUTED : LINE} />
          <text x={L - 8} y={y(share * reach) + 4} fill={MUTED} fontSize={12} textAnchor="end">{num(share * reach, 0)}</text>
        </g>
      ))}
      <text x={L + 6} y={T + 10} fill={MUTED} fontSize={12}>{tr("variation du mois (points de base)", "change over the month (basis points)")}</text>
      {[1, 5, 10, 15, 20, 25, 30].map((m) => <text key={m} x={x(m)} y={H - 20} fill={MUTED} fontSize={12} textAnchor="middle">{m}</text>)}
      <text x={W - R} y={H - 4} fill={MUTED} fontSize={12} textAnchor="end">{tr("maturité (années)", "maturity (years)")}</text>
      <polyline points={trace(pca)} fill="none" stroke={MINT} strokeWidth={2.5} strokeDasharray="7 5" />
      <polyline points={trace(autoencoder)} fill="none" stroke={CORAL} strokeWidth={2.5} />
      {real.map((v, j) => <circle key={j} cx={x(j + 1)} cy={y(v)} r={4} fill={SKY} stroke={BG} strokeWidth={1.2} />)}
    </svg>
  );
}

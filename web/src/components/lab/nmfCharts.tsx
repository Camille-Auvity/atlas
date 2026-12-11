import type { JSX } from "react";
import { SIDE } from "../../lib/demos/nmf";
import { tr } from "../../lib/i18n";
import { num } from "../../lib/format";
import { chartWidth as W } from "./frame";
import { BG, CORAL, LINE, MUTED, SKY } from "./view";

const GAP = 12;
const CAPTION = 22;

/**
 * A row of small images of 6 × 6 pixels. A pixel is blue in proportion to its value; when `signed`, a negative value is coral:
 * the values are expected between −1 and 1, and are clipped there.
 */
export function TileRow({ tiles, captions = [], signed = false, label }: { tiles: number[][]; captions?: string[]; signed?: boolean; label: string }): JSX.Element {
  const n = tiles.length;
  const tile = Math.min(112, (W - GAP * (n + 1)) / n);
  const cell = tile / SIDE;
  const left = (W - (n * tile + (n - 1) * GAP)) / 2;
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${tile + CAPTION + 8}`} role="img" aria-label={label}>
      {tiles.map((values, t) => (
        <g key={t} className="tile" transform={`translate(${left + t * (tile + GAP)} 4)`}>
          <rect width={tile} height={tile} fill={BG} stroke={LINE} />
          {values.map((v, i) => {
            const shown = Math.max(-1, Math.min(1, v));
            return <rect key={i} x={(i % SIDE) * cell} y={Math.floor(i / SIDE) * cell} width={cell} height={cell} fill={shown < 0 ? CORAL : SKY} opacity={signed || shown >= 0 ? Math.abs(shown) : 0} />;
          })}
          {captions[t] && <text x={tile / 2} y={tile + 17} fill={MUTED} fontSize={12} textAnchor="middle">{captions[t]}</text>}
        </g>
      ))}
    </svg>
  );
}

/** What the colours of a signed row mean. */
export function SignKey(): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: SKY }} /><b>{tr("bleu : poids positif", "blue: positive weight")}</b></span>
      <span><i style={{ background: CORAL }} /><b>{tr("corail : poids négatif", "coral: negative weight")}</b></span>
    </div>
  );
}

const CURVE_H = 220;

/** The reconstruction error of NMF and of PCA for each number of components, and the one looked at. */
export function ErrorCurve({ ranks, nmf, pca, at, label }: { ranks: number[]; nmf: number[]; pca: number[]; at: number; label: string }): JSX.Element {
  const left = 46;
  const base = CURVE_H - 32;
  const top = 0.6;
  const x = (r: number) => left + ((r - ranks[0]) / (ranks[ranks.length - 1] - ranks[0])) * (W - left - 24);
  const y = (v: number) => base - (Math.min(v, top) / top) * (base - 14);
  const line = (values: number[]) => values.map((v, i) => `${x(ranks[i])},${y(v)}`).join(" ");
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${CURVE_H}`} role="img" aria-label={label}>
      {[0, 0.2, 0.4, 0.6].map((v) => (
        <g key={v}>
          <line x1={left} y1={y(v)} x2={W - 24} y2={y(v)} stroke={v === 0 ? MUTED : LINE} />
          <text x={left - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{num(v, 1)}</text>
        </g>
      ))}
      {ranks.map((r) => <text key={r} x={x(r)} y={CURVE_H - 10} fill={MUTED} fontSize={12} textAnchor="middle">{r}</text>)}
      <line x1={x(at)} y1={12} x2={x(at)} y2={base} stroke={MUTED} strokeDasharray="4 4" />
      <polyline className="pca-line" points={line(pca)} fill="none" stroke={SKY} strokeWidth={2} strokeDasharray="6 5" />
      <polyline className="nmf-line" points={line(nmf)} fill="none" stroke={CORAL} strokeWidth={2.6} />
      {ranks.map((r, i) => <circle key={r} cx={x(r)} cy={y(nmf[i])} r={r === at ? 6 : 3.6} fill={CORAL} stroke={BG} strokeWidth={1.4} />)}
    </svg>
  );
}

/** What the lines of the error curve are. */
export function CurveKey(): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: CORAL }} /><b>{tr("NMF", "NMF")}</b></span>
      <span><i style={{ background: SKY }} /><b>{tr("pointillés : PCA", "dashes: PCA")}</b></span>
    </div>
  );
}

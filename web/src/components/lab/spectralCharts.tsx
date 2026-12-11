import type { JSX } from "react";
import type { Link } from "../../lib/challenges/spectral";
import { NEAR_ZERO } from "../../lib/challenges/spectral";
import { LANG, tr } from "../../lib/i18n";
import { num } from "../../lib/format";
import { chartWidth as W } from "./frame";
import { PLANE_B, PLANE_T, TICKS, unitPlane } from "./unitPlane";
import { BG, CORAL, LINE, MINT, MUTED, SKY } from "./view";

const decimal = (v: number) => (LANG === "en" ? String(v) : String(v).replace(".", ","));

/**
 * Points on the unit square joined by the links of the graph: the heavier, the darker. A link that joins two points
 * of different true groups is drawn in coral, so that the bridges can be seen.
 */
export function GraphPlane({ points, links, truth, colour, label }: { points: number[][]; links: Link[]; truth: number[]; colour: (i: number) => string; label: string }): JSX.Element {
  const { side, x, y } = unitPlane();
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${PLANE_T + side + PLANE_B}`} role="img" aria-label={label}>
      {TICKS.map((v) => (
        <g key={v}>
          <text x={x(0) - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{decimal(v)}</text>
          <text x={x(v)} y={y(0) + 18} fill={MUTED} fontSize={12} textAnchor="middle">{decimal(v)}</text>
        </g>
      ))}
      <rect x={x(0)} y={y(1)} width={side} height={side} fill="none" stroke={LINE} />
      <g className="links">
        {links.map(([i, j, w]) => (
          <line key={`${i}-${j}`} className={truth[i] === truth[j] ? "link" : "bridge"} x1={x(points[i][0])} y1={y(points[i][1])} x2={x(points[j][0])} y2={y(points[j][1])}
            stroke={truth[i] === truth[j] ? MUTED : CORAL} strokeWidth={truth[i] === truth[j] ? 0.8 : 1.6} strokeOpacity={truth[i] === truth[j] ? 0.15 + 0.3 * w : 0.9} />
        ))}
      </g>
      {points.map((p, i) => <circle key={i} cx={x(p[0])} cy={y(p[1])} r={3.6} fill={colour(i)} stroke={BG} strokeWidth={1} />)}
      <text x={x(1)} y={y(0) + 36} fill={MUTED} fontSize={12} textAnchor="end">x₁</text>
      <text x={x(0) - 8} y={y(0.625) + 4} fill={MUTED} fontSize={12} textAnchor="end">x₂</text>
    </svg>
  );
}

const BARS_H = 210;

/** The smallest eigenvalues of the Laplacian, as bars: the almost null ones in green. */
export function SpectrumChart({ values, label }: { values: number[]; label: string }): JSX.Element {
  const left = 42;
  const base = BARS_H - 34;
  const top = Math.max(...values, 0.02);
  const slot = (W - left - 12) / values.length;
  const y = (v: number) => base - (v / top) * (base - 26);
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${BARS_H}`} role="img" aria-label={label}>
      <line x1={left} y1={base} x2={W - 12} y2={base} stroke={MUTED} />
      <line x1={left} y1={y(NEAR_ZERO)} x2={W - 12} y2={y(NEAR_ZERO)} stroke={MINT} strokeDasharray="4 4" opacity={0.7} />
      <text x={left - 6} y={y(NEAR_ZERO) + 4} fill={MINT} fontSize={11} textAnchor="end">{num(NEAR_ZERO, 3)}</text>
      {values.map((v, i) => {
        const cx = left + slot * (i + 0.5);
        return (
          <g key={i} className={v < NEAR_ZERO ? "bar near" : "bar"}>
            <rect x={cx - slot * 0.3} y={y(v)} width={slot * 0.6} height={Math.max(2, base - y(v))} rx={3} fill={v < NEAR_ZERO ? MINT : SKY} opacity={v < NEAR_ZERO ? 0.9 : 0.7} />
            <text x={cx} y={y(v) - 6} fill={MUTED} fontSize={11} textAnchor="middle">{num(v < 0.0005 ? 0 : v, 3)}</text>
            <text x={cx} y={base + 18} fill={MUTED} fontSize={12} textAnchor="middle">λ{i + 1}</text>
          </g>
        );
      })}
    </svg>
  );
}

const EMBED_H = 300;

/** Every point at its first two coordinates on the eigenvectors, where the groups sit apart in straight lumps. */
export function EmbeddingPlane({ embedding, colour, label }: { embedding: number[][]; colour: (i: number) => string; label: string }): JSX.Element {
  const m = 18;
  const side = EMBED_H - 2 * m;
  const left = (W - side) / 2;
  const x = (v: number) => left + ((v + 1.1) / 2.2) * side;
  const y = (v: number) => m + ((1.1 - v) / 2.2) * side;
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${EMBED_H}`} role="img" aria-label={label}>
      <rect x={left} y={m} width={side} height={side} fill="none" stroke={LINE} />
      <line x1={x(0)} y1={m} x2={x(0)} y2={m + side} stroke={LINE} />
      <line x1={left} y1={y(0)} x2={left + side} y2={y(0)} stroke={LINE} />
      <circle cx={x(0)} cy={y(0)} r={side / 2.2} fill="none" stroke={LINE} strokeDasharray="3 4" />
      {embedding.map((p, i) => <circle key={i} cx={x(p[0])} cy={y(p[1] ?? 0)} r={3.6} fill={colour(i)} stroke={BG} strokeWidth={1} opacity={0.85} />)}
      <text x={left + side} y={y(0) - 6} fill={MUTED} fontSize={12} textAnchor="end">v₁</text>
      <text x={x(0) + 6} y={m + 12} fill={MUTED} fontSize={12}>v₂</text>
    </svg>
  );
}

/** What the drawings of the fiche mean. */
export function GraphKey({ bridges = true }: { bridges?: boolean }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: MUTED, opacity: 0.6 }} /><b>{tr("lien entre deux voisins, plus foncé s’il pèse davantage", "link between two neighbours, darker if heavier")}</b></span>
      {bridges && <span><i style={{ background: CORAL }} /><b>{tr("pont : un lien entre deux groupes réels", "bridge: a link between two real groups")}</b></span>}
    </div>
  );
}

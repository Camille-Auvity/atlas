import { useMemo, type JSX, type PointerEvent } from "react";
import { countsAt, thin, totalCost, type RocPoint, type Scored } from "../../lib/demos/roc";
import { fr } from "../../lib/format";
import { svgPoint } from "../../lib/svg";
import { chartWidth } from "./frame";
import { AMBER, CORAL, join, LINE, MINT, MUTED, TEXT } from "./view";

const H = 430;
const L = 52;
const R = 16;
const T = 16;
const B = 44;

/** The ROC plane is square, so one unit is as long on each axis; it is centred when the chart is wider than tall. */
function plane() {
  const room = chartWidth - L - R;
  const side = Math.min(H - T - B, room);
  const left = L + (room - side) / 2;
  return { side, x: (v: number) => left + v * side, y: (v: number) => T + (1 - v) * side };
}

type Mark = { fpr: number; tpr: number };

/** The true-positive rate against the false-positive rate, for every threshold. */
export function RocChart({ main, others = [], dot = null, best = null }: {
  main: RocPoint[]; others?: RocPoint[][]; dot?: Mark | null; best?: Mark | null;
}): JSX.Element {
  const { side, x, y } = plane();
  const line = (curve: RocPoint[]) => join(thin(curve).map((p) => [x(p.fpr), y(p.tpr)]));
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <svg className="viz" viewBox={`0 0 ${chartWidth} ${H}`} role="img" aria-label="Courbe ROC : défauts détectés selon les bons clients refusés">
      {ticks.map((v) => (
        <g key={v}>
          <line x1={x(0)} y1={y(v)} x2={x(1)} y2={y(v)} stroke={LINE} />
          <line x1={x(v)} y1={y(0)} x2={x(v)} y2={y(1)} stroke={LINE} />
          <text x={x(0) - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{String(v).replace(".", ",")}</text>
          <text x={x(v)} y={y(0) + 18} fill={MUTED} fontSize={12} textAnchor="middle">{String(v).replace(".", ",")}</text>
        </g>
      ))}
      <text x={x(1)} y={y(0) + 36} fill={MUTED} fontSize={12} textAnchor="end">bons clients refusés (taux de faux positifs)</text>
      <text x={x(0) + 8} y={T + 12} fill={MUTED} fontSize={12}>défauts détectés (rappel)</text>
      <line x1={x(0)} y1={y(0)} x2={x(1)} y2={y(1)} stroke={MUTED} strokeDasharray="6 6" />
      <text x={x(0.62)} y={y(0.55) + 4} fill={MUTED} fontSize={12} transform={`rotate(-45 ${x(0.62)} ${y(0.55) + 4})`} textAnchor="middle">au hasard</text>
      {others.map((curve, i) => <polyline key={i} points={line(curve)} fill="none" stroke={AMBER} strokeWidth={1.5} opacity={0.45} />)}
      <polygon points={`${line(main)} ${x(1)},${y(0)}`} fill={CORAL} opacity={0.12} />
      <polyline points={line(main)} fill="none" stroke={CORAL} strokeWidth={3.5} strokeLinejoin="round" />
      {best && <path d={`M${x(best.fpr)} ${y(best.tpr) - 9}l9 9l-9 9l-9 -9z`} fill={MINT} stroke="var(--bg)" strokeWidth={2} />}
      {dot && <circle cx={x(dot.fpr)} cy={y(dot.tpr)} r={7} fill={TEXT} stroke="var(--bg)" strokeWidth={2} />}
      <rect x={x(0)} y={y(1)} width={side} height={side} fill="none" stroke={LINE} />
    </svg>
  );
}

const CUTS = Array.from({ length: 97 }, (_, i) => 0.02 + i / 100);
const niceCeiling = (v: number) => {
  const unit = 10 ** Math.floor(Math.log10(v));
  return Math.ceil(v / unit / 2) * unit * 2;
};

/** The total cost of every threshold, for one price of a missed defaulter; a click picks the threshold. */
export function CostChart({ clients, missed, refused, threshold, rule, onSelect }: {
  clients: Scored[]; missed: number; refused: number; threshold: number; rule: number; onSelect: (threshold: number) => void;
}): JSX.Element {
  const costs = useMemo(() => CUTS.map((t) => totalCost(countsAt(clients, t), missed, refused)), [clients, missed, refused]);
  const nobody = missed * clients.filter((c) => c.y === 1).length;
  const top = niceCeiling(Math.max(nobody, ...costs));
  const W = chartWidth;
  const x = (t: number) => L + t * (W - L - R);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const here = costs[Math.min(costs.length - 1, Math.max(0, Math.round((threshold - 0.02) * 100)))];
  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const [px] = svgPoint(event.currentTarget, event);
    onSelect(Math.round(Math.max(0.02, Math.min(0.98, (px - L) / (W - L - R))) * 100) / 100);
  };

  return (
    <svg className="viz clickable" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Coût total selon le seuil" onPointerDown={pick}>
      {[0, 0.5, 1].map((v) => (
        <g key={v}>
          <line x1={L} y1={y(v * top)} x2={W - R} y2={y(v * top)} stroke={LINE} />
          <text x={L - 8} y={y(v * top) + 4} fill={MUTED} fontSize={12} textAnchor="end">{fr(v * top, 0)}</text>
        </g>
      ))}
      {[0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => <text key={t} x={x(t)} y={H - 22} fill={MUTED} fontSize={12} textAnchor="middle">{String(t).replace(".", ",")}</text>)}
      <text x={W - R} y={H - 5} fill={MUTED} fontSize={12} textAnchor="end">seuil : refuser le client si p̂ dépasse</text>
      <text x={L + 6} y={T + 12} fill={MUTED} fontSize={12}>coût total</text>
      <line x1={L} x2={W - R} y1={y(nobody)} y2={y(nobody)} stroke={MUTED} strokeDasharray="6 6" />
      <text x={W - R} y={y(nobody) - 6} fill={MUTED} fontSize={12} textAnchor="end">ne jamais refuser</text>
      <line x1={x(rule)} x2={x(rule)} y1={T} y2={H - B} stroke={MINT} strokeWidth={2} strokeDasharray="6 5" />
      <polyline points={join(CUTS.map((t, i) => [x(t), y(costs[i])]))} fill="none" stroke={CORAL} strokeWidth={3} strokeLinejoin="round" />
      <line x1={x(threshold)} x2={x(threshold)} y1={T} y2={H - B} stroke={TEXT} strokeWidth={2} strokeDasharray="4 5" />
      <circle cx={x(threshold)} cy={y(here)} r={6} fill={TEXT} stroke="var(--bg)" strokeWidth={2} />
    </svg>
  );
}

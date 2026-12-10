import type { JSX, PointerEvent } from "react";
import type { Row } from "../../lib/demos/cart";
import type { Neighbour } from "../../lib/demos/knn";
import { num, percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { svgPoint } from "../../lib/svg";
import { chartWidth as W, isNarrow } from "./frame";
import { niceCeiling, PLANE_B, PLANE_T, TICKS, unitPlane } from "./unitPlane";
import { AMBER, BG, CORAL, join, LINE, MINT, MUTED, SKY, TEXT } from "./view";
import { dashOf } from "./patterns";
import { dmath } from "../../lib/dmath";

const L = 52;
const R = 16;
const T = 16;
const B = 46;

const decimal = (v: number) => tr(String(v).replace(".", ","), String(v));
const within = (v: number) => Math.max(0, Math.min(1, v));

/** The borrowers on their two characteristics, what the vote answers everywhere, and the neighbours of a new client. */
export function NeighbourChart({ rows, cells, client = null, neighbours = [], onSelect, label = tr("Les clients, la réponse du vote partout, et les voisins du nouveau client", "The clients, what the vote answers everywhere, and the neighbors of the new client") }: {
  rows: Row[]; cells: boolean[];
  client?: number[] | null; neighbours?: Neighbour[];
  onSelect?: (client: [number, number]) => void;
  label?: string;
}): JSX.Element {
  const { side, x, y } = unitPlane();
  const across = Math.round(Math.sqrt(cells.length));
  const cell = side / across;
  const pick = onSelect && ((event: PointerEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(event.currentTarget, event);
    const round = (v: number) => Math.round(within(v) * 100) / 100;
    onSelect([round((px - x(0)) / side), round((y(0) - py) / side)]);
  });
  const chosen = new Set(neighbours.map((n) => n.index));
  const reach = neighbours.length ? neighbours[neighbours.length - 1].distance : 0;

  return (
    <svg className={onSelect ? "viz clickable" : "viz"} viewBox={`0 0 ${W} ${PLANE_T + side + PLANE_B}`} role="img"
      aria-label={label} onPointerDown={pick}>
      {/* Edge to edge and without smoothing: overlapping translucent cells would draw a grid. */}
      {cells.map((defaults, c) => (
        <rect key={c} x={x(((c % across) + 0.5) / across) - cell / 2} y={y((Math.floor(c / across) + 0.5) / across) - cell / 2}
          width={cell} height={cell} fill={defaults ? CORAL : SKY} opacity={0.2} shapeRendering="crispEdges" />
      ))}
      {TICKS.map((v) => (
        <g key={v}>
          <text x={x(0) - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{decimal(v)}</text>
          <text x={x(v)} y={y(0) + 18} fill={MUTED} fontSize={12} textAnchor="middle">{decimal(v)}</text>
        </g>
      ))}
      <clipPath id="knn-plane"><rect x={x(0)} y={y(1)} width={side} height={side} /></clipPath>
      {client && reach > 0 && <circle cx={x(client[0])} cy={y(client[1])} r={reach * side} fill="none" stroke={TEXT} strokeDasharray="5 5" opacity={0.7} clipPath="url(#knn-plane)" />}
      {client && neighbours.length <= 40 && neighbours.map((n) => (
        <line key={n.index} x1={x(client[0])} y1={y(client[1])} x2={x(rows[n.index].x[0])} y2={y(rows[n.index].x[1])} stroke={TEXT} strokeWidth={1.3} opacity={0.6} />
      ))}
      {rows.map((r, i) => (
        <circle key={i} cx={x(r.x[0])} cy={y(r.x[1])} r={chosen.has(i) ? 5.5 : 3.8} fill={r.y === 1 ? CORAL : SKY}
          stroke={chosen.has(i) ? TEXT : BG} strokeWidth={chosen.has(i) ? 1.8 : 1.2} />
      ))}
      {client && <path d={`M${x(client[0])} ${y(client[1]) - 10}l10 10l-10 10l-10 -10z`} fill={AMBER} stroke={BG} strokeWidth={2} />}
      <rect x={x(0)} y={y(1)} width={side} height={side} fill="none" stroke={LINE} />
      <text x={x(1)} y={y(0) + 36} fill={MUTED} fontSize={12} textAnchor="end">x₁</text>
      <text x={x(0) - 8} y={y(0.625) + 4} fill={MUTED} fontSize={12} textAnchor="end">x₂</text>
    </svg>
  );
}

const K_MARKS = [1, 3, 10, 30, 100, 199];

/** The error of every k, on the training clients, by cross-validation among them, and on new ones; a click picks k. */
export function ErrorByK({ ks, train, validated, fresh, k, best, onSelect }: {
  ks: number[]; train: number[]; validated: number[]; fresh: number[]; k: number; best: number; onSelect: (k: number) => void;
}): JSX.Element {
  const height = isNarrow() ? 320 : 380;
  const top = niceCeiling(Math.max(...fresh, ...validated));
  const most = ks[ks.length - 1];
  // On a logarithmic axis: what matters happens among the small numbers of neighbours.
  const x = (v: number) => L + (dmath.log(v) / dmath.log(most)) * (W - L - R);
  const y = (v: number) => T + (1 - v / top) * (height - T - B);
  const line = (values: number[]) => join(ks.map((v, i) => [x(v), y(values[i])]));
  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const [px] = svgPoint(event.currentTarget, event);
    const wanted = dmath.exp(within((px - L) / (W - L - R)) * dmath.log(most));
    onSelect(ks.reduce((near, v) => (Math.abs(v - wanted) < Math.abs(near - wanted) ? v : near)));
  };

  return (
    <svg className="viz clickable" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={tr("L’erreur selon le nombre de voisins", "The error by number of neighbors")} onPointerDown={pick}>
      {[0, 0.25, 0.5, 0.75, 1].map((v) => (
        <g key={v}>
          <line x1={L} y1={y(v * top)} x2={W - R} y2={y(v * top)} stroke={LINE} />
          <text x={L - 8} y={y(v * top) + 4} fill={MUTED} fontSize={12} textAnchor="end">{percentOf(v * top)}</text>
        </g>
      ))}
      {K_MARKS.map((v) => <text key={v} x={x(v)} y={height - 24} fill={MUTED} fontSize={12} textAnchor="middle">{v}</text>)}
      <text x={W - R} y={height - 6} fill={MUTED} fontSize={12} textAnchor="end">{tr("k, le nombre de voisins", "k, the number of neighbors")}</text>
      <line x1={x(best)} x2={x(best)} y1={T} y2={height - B} stroke={AMBER} strokeWidth={2} strokeDasharray="6 5" />
      <polyline points={line(train)} fill="none" stroke={SKY} strokeWidth={2.5} strokeLinejoin="round" strokeDasharray={dashOf("dotted")} />
      <polyline points={line(validated)} fill="none" stroke={AMBER} strokeWidth={2.5} strokeLinejoin="round" strokeDasharray={dashOf("dashed")} />
      <polyline points={line(fresh)} fill="none" stroke={CORAL} strokeWidth={3.5} strokeLinejoin="round" />
      <line x1={x(k)} x2={x(k)} y1={T} y2={height - B} stroke={TEXT} strokeWidth={2} strokeDasharray="4 5" />
      <circle cx={x(k)} cy={y(fresh[ks.indexOf(k)])} r={6} fill={TEXT} stroke="var(--bg)" strokeWidth={2} />
    </svg>
  );
}

/** One figure for each number of added columns, with a level to compare it to. */
export function ByColumns({ label, counts, values, at, top, reference, referenceName }: {
  label: string; counts: number[]; values: number[]; at: number; top: number; reference: number; referenceName: string;
}): JSX.Element {
  const height = isNarrow() ? 230 : 250;
  const x = (i: number) => L + 10 + (i / (counts.length - 1)) * (W - L - R - 20);
  const y = (v: number) => T + (1 - v / top) * (height - T - B);
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label}>
      {[0, 0.5, 1].map((v) => (
        <g key={v}>
          <line x1={L} y1={y(v * top)} x2={W - R} y2={y(v * top)} stroke={LINE} />
          <text x={L - 8} y={y(v * top) + 4} fill={MUTED} fontSize={12} textAnchor="end">{percentOf(v * top)}</text>
        </g>
      ))}
      {counts.map((c, i) => <text key={c} x={x(i)} y={height - 24} fill={MUTED} fontSize={12} textAnchor="middle">{c}</text>)}
      <text x={W - R} y={height - 6} fill={MUTED} fontSize={12} textAnchor="end">{tr("colonnes sans rapport ajoutées", "unrelated columns added")}</text>
      <line x1={L} x2={W - R} y1={y(reference)} y2={y(reference)} stroke={MUTED} strokeDasharray="6 6" />
      <text x={W - R} y={y(reference) + 16} fill={MUTED} fontSize={12} textAnchor="end">{referenceName}</text>
      <polyline points={join(values.map((v, i) => [x(i), y(v)]))} fill="none" stroke={CORAL} strokeWidth={3} strokeLinejoin="round" />
      {values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={i === at ? 7 : 3.5} fill={i === at ? TEXT : CORAL} stroke="var(--bg)" strokeWidth={1.5} />)}
    </svg>
  );
}

/** The level month after month, and what the nearest months of the training set predict for each test month. */
export function TimeChart({ actual, predicted }: { actual: number[]; predicted: (number | null)[] }): JSX.Element {
  const height = isNarrow() ? 300 : 360;
  const guesses = predicted.filter((v): v is number => v !== null);
  const top = niceCeiling(Math.max(...actual, ...guesses));
  const x = (i: number) => L + (i / (actual.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - v / top) * (height - T - B);
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={tr("L’indice mois après mois, et ses prédictions sur les mois de test", "The index month after month, and its predictions for the test months")}>
      {[0, 0.5, 1].map((v) => (
        <g key={v}>
          <line x1={L} y1={y(v * top)} x2={W - R} y2={y(v * top)} stroke={LINE} />
          <text x={L - 8} y={y(v * top) + 4} fill={MUTED} fontSize={12} textAnchor="end">{num(v * top, 0)}</text>
        </g>
      ))}
      {Array.from({ length: Math.floor((actual.length - 1) / 120) + 1 }, (_, d) => (
        <text key={d} x={x(d * 120)} y={height - 24} fill={MUTED} fontSize={12} textAnchor="middle">{d * 10}</text>
      ))}
      <text x={W - R} y={height - 6} fill={MUTED} fontSize={12} textAnchor="end">{tr("années", "years")}</text>
      <polyline points={join(actual.map((v, i) => [x(i), y(v)]))} fill="none" stroke={MINT} strokeWidth={2} strokeLinejoin="round" />
      {predicted.map((v, i) => v !== null && <circle key={i} cx={x(i)} cy={y(v)} r={2.6} fill={CORAL} />)}
    </svg>
  );
}

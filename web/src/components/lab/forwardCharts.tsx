import { type JSX } from "react";
import { GRID } from "../../lib/demos/forward";
import { LANG, tr } from "../../lib/i18n";
import type { Sample } from "../../lib/demos/net";
import { chartWidth as W } from "./frame";
import { Frame } from "./neuronCharts";
import { PLANE_B, PLANE_T, unitPlane } from "./unitPlane";
import { AMBER, BG, CORAL, LINE, MINT, MUTED, SKY, SURFACE, TEXT } from "./view";

const decimal = (v: number) => {
  const text = String(Math.round(v * 100) / 100);
  return (LANG === "en" ? text : text.replace(".", ",")).replace("-", "−");
};

const H = 300;
const R = 27;

/** The network of the course, 2 inputs, 2 hidden neurons, 1 output, with what has been computed so far. */
export function NetDiagram({ x, hidden, output, step, weights, biases, label }: {
  x: number[]; hidden: { z: number; h: number }[]; output: number; step: number;
  /** Per layer, per neuron, per input. */
  weights: number[][][]; biases: number[][]; label: string;
}): JSX.Element {
  const columns = [R + 16, W / 2, W - R - 16];
  const rows = [80, 220];
  const inputs = x.map((v, i) => ({ x: columns[0], y: rows[i], name: `x${"₁₂"[i]}`, value: decimal(v), on: true, known: true }));
  const middle = hidden.map(({ h }, j) => ({ x: columns[1], y: rows[j], name: `h${"₁₂"[j]}`, value: decimal(h), on: h > 0, known: step > j }));
  const end = { x: columns[2], y: 150, name: "ŷ", value: decimal(output), on: true, known: step > 2 };
  type Node = typeof end;
  const link = (from: Node, to: Node, weight: number, key: string) => {
    // The weight is written a third of the way along, where two crossing links are still apart.
    const [tx, ty] = [from.x + (to.x - from.x) * 0.34, from.y + (to.y - from.y) * 0.34];
    return (
      <g key={key}>
        <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={to.known && from.on ? MINT : LINE} strokeWidth={to.known && from.on ? 1.8 : 1.2} />
        <rect x={tx - 17} y={ty - 10} width={34} height={20} rx={6} fill={SURFACE} />
        <text x={tx} y={ty + 4} fill={TEXT} fontSize={12} textAnchor="middle">{decimal(weight)}</text>
      </g>
    );
  };
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {middle.flatMap((to, j) => inputs.map((from, i) => link(from, to, weights[0][j][i], `a${j}${i}`)))}
      {middle.map((from, j) => link(from, end, weights[1][0][j], `b${j}`))}
      {[...inputs, ...middle, end].map((n) => (
        <g key={n.name} data-node data-known={n.known}>
          <circle cx={n.x} cy={n.y} r={R} fill={BG} stroke={!n.known ? LINE : n.on ? MINT : MUTED} strokeWidth={2.2} strokeDasharray={n.known && n.on ? undefined : "5 4"} />
          <text x={n.x} y={n.y - 5} fill={MUTED} fontSize={12} textAnchor="middle">{n.name}</text>
          <text x={n.x} y={n.y + 13} fill={n.known && n.on ? TEXT : MUTED} fontSize={15} fontWeight={600} textAnchor="middle">{n.known ? n.value : "?"}</text>
        </g>
      ))}
      {middle.map((n, j) => <text key={j} x={n.x} y={n.y + R + 18} fill={MUTED} fontSize={12} textAnchor="middle">{tr("biais", "bias")} {decimal(biases[0][j])}</text>)}
      <text x={end.x} y={end.y + R + 18} fill={MUTED} fontSize={12} textAnchor="middle">{tr("biais", "bias")} {decimal(biases[1][0])}</text>
    </svg>
  );
}

const SPAN = 1.6;
const MARKS = [0, 0.4, 0.8, 1.2, 1.6];

/** The observations placed by the two hidden neurons, and the line h1 + h2 = t where the output changes sign. */
export function HiddenPlane({ points, classes, threshold, ringed, width = W, label }: {
  points: number[][]; classes: number[]; threshold: number; ringed: number[]; width?: number; label: string;
}): JSX.Element {
  const { side, x, y } = unitPlane(width);
  const px = (v: number) => x(v / SPAN);
  const py = (v: number) => y(v / SPAN);
  return (
    <svg className="viz" viewBox={`0 0 ${width} ${PLANE_T + side + PLANE_B}`} role="img" aria-label={label}>
      <rect x={px(0)} y={py(SPAN)} width={side} height={side} fill={SKY} opacity={0.13} />
      <path data-below d={`M${px(0)} ${py(0)}L${px(threshold)} ${py(0)}L${px(0)} ${py(threshold)}Z`} fill={CORAL} opacity={0.25} />
      {MARKS.map((v) => (
        <g key={v}>
          <text x={px(0) - 8} y={py(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{decimal(v)}</text>
          <text x={px(v)} y={py(0) + 18} fill={MUTED} fontSize={12} textAnchor="middle">{decimal(v)}</text>
        </g>
      ))}
      <rect x={px(0)} y={py(SPAN)} width={side} height={side} fill="none" stroke={LINE} />
      <line x1={px(threshold)} y1={py(0)} x2={px(0)} y2={py(threshold)} stroke={TEXT} strokeWidth={2.6} />
      {points.map(([a, b], i) => (classes[i] === 1
        ? <circle key={i} cx={px(a)} cy={py(b)} r={4.6} fill={SKY} stroke={BG} strokeWidth={1} />
        : <rect key={i} x={px(a) - 4.2} y={py(b) - 4.2} width={8.4} height={8.4} rx={1} fill={CORAL} stroke={BG} strokeWidth={1} />))}
      {ringed.map((i) => <circle key={i} data-wrong cx={px(points[i][0])} cy={py(points[i][1])} r={8} fill="none" stroke={AMBER} strokeWidth={1.4} />)}
      <text x={px(SPAN)} y={py(0) + 36} fill={MUTED} fontSize={12} textAnchor="end">h₁</text>
      <text x={px(0) - 8} y={py(1) + 4} fill={MUTED} fontSize={12} textAnchor="end">h₂</text>
    </svg>
  );
}

const BANDS = 8;

/** The answer of a network over the square, in bands of colour, with the edges of its flat pieces. */
export function PiecesPlane({ value, piece, label }: { value: number[]; piece: number[]; label: string }): JSX.Element {
  const { side, x, y } = unitPlane();
  const cell = side / GRID;
  const [low, high] = [Math.min(...value), Math.max(...value)];
  const band = value.map((v) => Math.min(BANDS - 1, Math.floor(((v - low) / (high - low || 1)) * BANDS)));
  // Cells of one band that follow each other in a row are drawn as one strip.
  const strips: { row: number; from: number; length: number; band: number }[] = [];
  const edges: string[] = [];
  for (let row = 0; row < GRID; row++) {
    for (let column = 0; column < GRID; column++) {
      const i = row * GRID + column;
      const last = strips[strips.length - 1];
      if (column > 0 && last.band === band[i]) last.length++;
      else strips.push({ row, from: column, length: 1, band: band[i] });
      if (column + 1 < GRID && piece[i] !== piece[i + 1]) edges.push(`M${x(0) + (column + 1) * cell} ${y(1) + row * cell}v${cell}`);
      if (row + 1 < GRID && piece[i] !== piece[i + GRID]) edges.push(`M${x(0) + column * cell} ${y(1) + (row + 1) * cell}h${cell}`);
    }
  }
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${PLANE_T + side + PLANE_B}`} role="img" aria-label={label}>
      {/* One path per band: strips painted one by one would show a seam wherever two of them overlap. */}
      {Array.from({ length: BANDS }, (_, b) => (
        <path key={b} data-band={b} fill={SKY} fillOpacity={0.06 + 0.075 * b}
          d={strips.filter((s) => s.band === b).map((s) => `M${x(0) + s.from * cell} ${y(1) + s.row * cell}h${s.length * cell}v${cell + 0.4}h${-s.length * cell}z`).join("")} />
      ))}
      <path data-edges d={edges.join("")} stroke={AMBER} strokeWidth={1.4} fill="none" />
      <rect x={x(0)} y={y(1)} width={side} height={side} fill="none" stroke={LINE} />
      {[-1, 0, 1].map((v) => (
        <g key={v}>
          <text x={x(0) - 8} y={y((v + 1) / 2) + 4} fill={MUTED} fontSize={12} textAnchor="end">{decimal(v)}</text>
          <text x={x((v + 1) / 2)} y={y(0) + 18} fill={MUTED} fontSize={12} textAnchor="middle">{decimal(v)}</text>
        </g>
      ))}
      <text x={x(1)} y={y(0) + 36} fill={MUTED} fontSize={12} textAnchor="end">x₁</text>
      <text x={x(0) - 8} y={y(0.75) + 4} fill={MUTED} fontSize={12} textAnchor="end">x₂</text>
    </svg>
  );
}

/** One variable: the observations of the vee, and what the network answers. */
export function VeePlot({ data, answer, label }: { data: Sample[]; answer: (x: number[]) => number; label: string }): JSX.Element {
  const inputs = Array.from({ length: 241 }, (_, i) => -1.5 + (3 * i) / 240);
  return (
    <Frame xs={[-1.5, 1.5]} ys={[-0.7, 1.2]} xTicks={[-1.5, -0.75, 0, 0.75, 1.5]} yTicks={[-0.5, 0, 0.5, 1]} across={tr("entrée x", "input x")} label={label}>
      {(x, y) => (
        <>
          {data.map(({ x: [v], y: t }, i) => <circle key={i} cx={x(v)} cy={y(t)} r={4} fill={CORAL} />)}
          <polyline points={inputs.map((v) => `${x(v)},${y(answer([v]))}`).join(" ")} fill="none" stroke={MINT} strokeWidth={2.8} />
        </>
      )}
    </Frame>
  );
}

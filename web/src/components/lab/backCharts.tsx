import { type JSX } from "react";
import { COURSE_NET, lossAt, moved, read, type Walk, type Weight } from "../../lib/demos/backprop";
import type { Net } from "../../lib/demos/net";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { chartWidth as W } from "./frame";
import { Frame } from "./neuronCharts";
import { niceCeiling } from "./unitPlane";
import { AMBER, BG, LINE, MINT, MUTED, SURFACE, TEXT } from "./view";

const decimal = (v: number) => String(Math.round(v * 1000) / 1000).replace(".", ",").replace("-", "−");

const H = 380;
const R = 27;

/**
 * The network of the course on one observation. Forward values are written in
 * the neurons; from step 1 on, what the backward pass has reached is in amber:
 * the error beside each neuron, the slope under each weight.
 */
export function BackDiagram({ x, pass, step, net = COURSE_NET, label }: {
  x: number[]; pass: Walk; step: number; net?: Net; label: string;
}): JSX.Element {
  const columns = [R + 16, W / 2, W - R - 16];
  const rows = [80, 300];
  type Node = { x: number; y: number; name: string; value: string; on: boolean; error?: number; bias?: number };
  const inputs: Node[] = x.map((v, i) => ({ x: columns[0], y: rows[i], name: `x${"₁₂"[i]}`, value: decimal(v), on: true }));
  const middle: Node[] = pass.h.map((h, j) => ({
    x: columns[1], y: rows[j], name: `h${"₁₂"[j]}`, value: decimal(h), on: h > 0, bias: net[0].b[j],
    error: step >= 3 ? pass.reaching[j] : undefined,
  }));
  const end: Node = { x: columns[2], y: 0, name: "ŷ", value: decimal(pass.output), on: true, bias: net[1].b[0], error: step >= 1 ? pass.error : undefined };
  end.y = (rows[0] + rows[1]) / 2;
  const link = (from: Node, to: Node, weight: number, slope: number | undefined, key: string, at: number) => {
    const [tx, ty] = [from.x + (to.x - from.x) * at, from.y + (to.y - from.y) * at];
    const tall = slope === undefined ? 20 : 36;
    return (
      <g key={key}>
        <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={from.on ? MINT : LINE} strokeWidth={1.5} strokeDasharray={from.on ? undefined : "5 4"} />
        <rect x={tx - 25} y={ty - 10} width={50} height={tall} rx={6} fill={SURFACE} />
        <text x={tx} y={ty + 4} fill={TEXT} fontSize={12} textAnchor="middle">{decimal(weight)}</text>
        {slope !== undefined && <text data-slope x={tx} y={ty + 20} fill={AMBER} fontSize={12} fontWeight={700} textAnchor="middle">{decimal(slope)}</text>}
      </g>
    );
  };
  const names: Weight[][] = [["w11", "w12"], ["w21", "w22"]];
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {/* Input weights are written a third of the way along, where two crossing links are still apart. */}
      {middle.flatMap((to, j) => inputs.map((from, i) => link(from, to, net[0].w[j][i], step >= 4 ? pass.slope[names[j][i]] : undefined, `a${j}${i}`, 0.36)))}
      {middle.map((from, j) => link(from, end, net[1].w[0][j], step >= 2 ? pass.slope[j === 0 ? "v1" : "v2"] : undefined, `b${j}`, 0.5))}
      {[...inputs, ...middle, end].map((n) => (
        <g key={n.name}>
          <circle cx={n.x} cy={n.y} r={R} fill={BG} stroke={n.on ? MINT : MUTED} strokeWidth={2.2} strokeDasharray={n.on ? undefined : "5 4"} />
          <text x={n.x} y={n.y - 5} fill={MUTED} fontSize={12} textAnchor="middle">{n.name}</text>
          <text x={n.x} y={n.y + 13} fill={n.on ? TEXT : MUTED} fontSize={15} fontWeight={600} textAnchor="middle">{n.value}</text>
          {n.bias !== undefined && <text x={n.x} y={n.y + R + 17} fill={MUTED} fontSize={12} textAnchor="middle">biais {decimal(n.bias)}</text>}
          {n.error !== undefined && <text data-error x={n.x} y={n.y - R - 9} fill={AMBER} fontSize={12} fontWeight={700} textAnchor="middle">erreur {decimal(n.error)}</text>}
        </g>
      ))}
    </svg>
  );
}

const SPAN = 3;
const STEPS = 240;

/** The loss of one observation as one weight moves, with the slope of the backward pass where it stands. */
export function AlongWeight({ name, shift, x: seen, y: wanted, slope, label }: {
  name: Weight; shift: number; x: number[]; y: number; slope: number; label: string;
}): JSX.Element {
  const centre = read(COURSE_NET, name);
  const loss = (v: number) => lossAt(moved(COURSE_NET, name, v - centre), seen, wanted);
  const along = Array.from({ length: STEPS + 1 }, (_, i) => centre - SPAN + (2 * SPAN * i) / STEPS);
  const values = along.map(loss);
  const top = niceCeiling(Math.max(0.5, ...values));
  const here = read(moved(COURSE_NET, name, shift), name);
  const height = loss(here);
  const xTicks = [-3, -1.5, 0, 1.5, 3].map((t) => centre + t);
  return (
    <Frame xs={[centre - SPAN, centre + SPAN]} ys={[0, top]} xTicks={xTicks} yTicks={[0, top / 4, top / 2, (3 * top) / 4, top]} across={tr("valeur du poids", "weight value")} label={label}>
      {(x, y) => (
        <>
          <polyline fill="none" stroke={MINT} strokeWidth={2.8} points={along.map((v, i) => `${x(v)},${y(values[i])}`).join(" ")} />
          <line data-tangent x1={x(here - 1)} y1={y(height - slope)} x2={x(here + 1)} y2={y(height + slope)} stroke={AMBER} strokeWidth={2.4} strokeDasharray="7 4" />
          <circle cx={x(here)} cy={y(height)} r={6} fill={TEXT} />
          <text x={x(here)} y={Math.max(40, y(height) - 14)} fill={MUTED} fontSize={12} textAnchor="middle">perte {num(height)}</text>
        </>
      )}
    </Frame>
  );
}

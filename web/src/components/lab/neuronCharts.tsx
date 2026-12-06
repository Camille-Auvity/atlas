import { useId, type JSX, type PointerEvent } from "react";
import { activate, lossOf, total, type Activation, type Loss, type Neuron, type Sample } from "../../lib/demos/neuron";
import { svgPoint } from "../../lib/svg";
import { chartWidth as W } from "./frame";
import { niceCeiling } from "./unitPlane";
import { AMBER, CORAL, LINE, MINT, MUTED, SKY, TEXT } from "./view";
import { tr } from "../../lib/i18n";

const H = 300;
const L = 48;
const R = 16;
const T = 26;
const B = 40;
const STEPS = 240;
const decimal = (v: number) => tr(String(Math.round(v * 100) / 100).replace(".", ","), String(Math.round(v * 100) / 100)).replace("-", "−");

type Range = [number, number];

/** The frame shared by the curves: grid, ticks and the two names of the axes. */
export function Frame({ xs, ys, xTicks, yTicks, across, label, onPick, children }: {
  xs: Range; ys: Range; xTicks: number[]; yTicks: number[]; across: string; label: string;
  /** Called with the place along x that is pressed, then dragged to. */
  onPick?: (v: number) => void;
  children: (x: (v: number) => number, y: (v: number) => number) => JSX.Element;
}): JSX.Element {
  const clip = useId();
  const x = (v: number) => L + ((v - xs[0]) / (xs[1] - xs[0])) * (W - L - R);
  const y = (v: number) => H - B - ((v - ys[0]) / (ys[1] - ys[0])) * (H - B - T);
  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const [px] = svgPoint(event.currentTarget, event);
    onPick!(xs[0] + ((px - L) / (W - L - R)) * (xs[1] - xs[0]));
  };
  const handlers = onPick && {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      pick(event);
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) pick(event);
    },
  };
  return (
    <svg className={onPick ? "viz draggable" : "viz"} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} {...handlers}>
      <clipPath id={clip}><rect x={L} y={T} width={W - L - R} height={H - T - B} /></clipPath>
      {yTicks.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={LINE} />
          <text x={L - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{decimal(v)}</text>
        </g>
      ))}
      {xTicks.map((v) => <text key={v} x={x(v)} y={H - B + 18} fill={MUTED} fontSize={12} textAnchor="middle">{decimal(v)}</text>)}
      <text x={(L + W - R) / 2} y={H - 6} fill={MUTED} fontSize={12} textAnchor="middle">{across}</text>
      <g clipPath={`url(#${clip})`}>{children(x, y)}</g>
    </svg>
  );
}

const along = ([from, to]: Range) => Array.from({ length: STEPS + 1 }, (_, i) => from + (i / STEPS) * (to - from));
const path = (xs: number[], f: (v: number) => number, x: (v: number) => number, y: (v: number) => number) =>
  xs.map((v) => `${x(v)},${y(f(v))}`).join(" ");

const INPUTS: Range = [-3, 3];

/** What a neuron with one input answers all along that input. */
export function OutputCurve({ neuron, g, probe, label }: { neuron: Neuron; g: Activation; probe: number; label: string }): JSX.Element {
  const sum = (v: number) => total(neuron, [v]);
  const out = (v: number) => activate(g, sum(v));
  const reach = niceCeiling(Math.max(1, Math.abs(sum(INPUTS[0])), Math.abs(sum(INPUTS[1]))));
  const ys: Range = g === "sigmoid" ? [-0.05, 1.05] : [-reach, reach];
  const yTicks = g === "sigmoid" ? [0, 0.5, 1] : [-reach, -reach / 2, 0, reach / 2, reach];
  const zero = neuron.w[0] === 0 ? undefined : -neuron.b / neuron.w[0];
  return (
    <Frame xs={INPUTS} ys={ys} xTicks={[-3, -2, -1, 0, 1, 2, 3]} yTicks={yTicks} across={tr("entrée x", "input x")} label={label}>
      {(x, y) => (
        <>
          {zero !== undefined && Math.abs(zero) <= 3 && <line data-zero x1={x(zero)} x2={x(zero)} y1={T} y2={H - B} stroke={AMBER} strokeWidth={1.4} strokeDasharray="5 4" />}
          {g === "relu" && <polyline points={path(along(INPUTS), sum, x, y)} fill="none" stroke={MUTED} strokeWidth={1.4} strokeDasharray="6 5" />}
          <polyline points={path(along(INPUTS), out, x, y)} fill="none" stroke={MINT} strokeWidth={2.8} />
          <circle cx={x(probe)} cy={y(out(probe))} r={6} fill={TEXT} />
        </>
      )}
    </Frame>
  );
}

const SUMS: Range = [-8, 8];

/** The loss of one observation along the sum, with its tangent where the sum stands. */
export function LossCurve({ loss, g, target, z, delta, label }: { loss: Loss; g: Activation; target: number; z: number; delta: number; label: string }): JSX.Element {
  const f = (v: number) => lossOf(loss, g, v, target);
  const top = niceCeiling(Math.max(...along(SUMS).map(f)));
  const here = f(z);
  return (
    <Frame xs={SUMS} ys={[-top * 0.04, top]} xTicks={[-8, -4, 0, 4, 8]} yTicks={[0, top / 2, top]} across={tr("somme z", "sum z")} label={label}>
      {(x, y) => (
        <>
          <polyline points={path(along(SUMS), f, x, y)} fill="none" stroke={SKY} strokeWidth={2.6} />
          <line data-tangent x1={x(z - 2)} y1={y(here - 2 * delta)} x2={x(z + 2)} y2={y(here + 2 * delta)} stroke={AMBER} strokeWidth={2.4} />
          <circle cx={x(z)} cy={y(here)} r={6} fill={TEXT} />
        </>
      )}
    </Frame>
  );
}

/** The mean loss after each pass, above the lowest these observations allow. */
export function LossTrace({ losses, floor, at, label }: { losses: number[]; floor: number; at: number; label: string }): JSX.Element {
  const top = niceCeiling(Math.max(...losses));
  const last = losses.length - 1;
  return (
    <Frame xs={[0, last]} ys={[0, top]} xTicks={[0, last / 2, last]} yTicks={[0, top / 2, top]} across={tr("passages sur les observations", "passes over the observations")} label={label}>
      {(x, y) => (
        <>
          <line x1={x(0)} x2={x(last)} y1={y(floor)} y2={y(floor)} stroke={MINT} strokeWidth={1.8} strokeDasharray="6 4" />
          <text x={x(last)} y={y(floor) + 16} fill={MINT} fontSize={12} textAnchor="end">{tr("le minimum", "the minimum")}</text>
          <polyline points={losses.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke={TEXT} strokeWidth={2} />
          <line x1={x(at)} x2={x(at)} y1={T} y2={H - B} stroke={AMBER} strokeWidth={1.4} />
          <circle cx={x(at)} cy={y(losses[at])} r={5} fill={TEXT} />
        </>
      )}
    </Frame>
  );
}

/** A ReLU neuron with one input, over the observations it learns; dashed, the way it started. */
export function BentFit({ data, neuron, start, label }: { data: Sample[]; neuron: Neuron; start: Neuron; label: string }): JSX.Element {
  const xs: Range = [-1, 1];
  const answer = (n: Neuron) => (v: number) => activate("relu", total(n, [v]));
  return (
    <Frame xs={xs} ys={[-0.2, 2]} xTicks={[-1, -0.5, 0, 0.5, 1]} yTicks={[0, 0.5, 1, 1.5, 2]} across={tr("entrée x", "input x")} label={label}>
      {(x, y) => (
        <>
          {data.map(({ x: [v], y: t }, i) => <circle key={i} cx={x(v)} cy={y(t)} r={4} fill={CORAL} />)}
          <polyline points={path(along(xs), answer(start), x, y)} fill="none" stroke={MUTED} strokeWidth={1.8} strokeDasharray="6 5" />
          <polyline points={path(along(xs), answer(neuron), x, y)} fill="none" stroke={MINT} strokeWidth={2.8} />
        </>
      )}
    </Frame>
  );
}

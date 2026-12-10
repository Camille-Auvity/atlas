import { useId, useRef, useState, type JSX, type MouseEvent, type PointerEvent } from "react";
import { bends, predict, type Activation, type Net, type Sample } from "../../lib/demos/net";
import { percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { svgPoint } from "../../lib/svg";
import { chartWidth as W } from "./frame";
import { AMBER, BG, CORAL, join, LINE, MINT, MUTED, SKY, SURFACE, TEXT } from "./view";
import { dmath } from "../../lib/dmath";

const H = 430;
const L = 46;
const R = 16;
const T = 16;
const B = 40;
const XS = Array.from({ length: 241 }, (_, i) => i / 240);

/**
 * One input, one output: the observations, sin x, the network and, for a single
 * hidden layer, what each neuron adds. `scale` is what the inputs are
 * multiplied by before entering the network. When retraining is too slow to
 * follow the pointer (`live` false), a dragged point is committed on release.
 */
export function WavePlot({ data, net, activation, scale, reach, covered = 3, selected, live, onMove, onToggle }: {
  data: Sample[]; net: Net; activation: Activation; scale: number; reach: number; selected: number; live: boolean;
  /** How far the observations go; beyond, the chart is shaded. */
  covered?: number;
  /** Without them, the observations cannot be moved. */
  onMove?: (index: number, x: number, y: number) => void; onToggle?: (index: number, x: number, y: number) => void;
}): JSX.Element {
  const clip = useId();
  const drag = useRef<number | null>(null);
  const [pending, setPending] = useState<{ index: number; x: number; y: number } | null>(null);
  const release = () => {
    if (pending) onMove?.(pending.index, pending.x, pending.y);
    setPending(null);
    drag.current = null;
  };
  const x = (v: number) => L + ((v + reach) / (2 * reach)) * (W - L - R);
  const y = (v: number) => T + ((2 - v) / 4) * (H - T - B);
  const hold = (v: number) => (Number.isFinite(v) ? Math.max(-999, Math.min(999, y(v))) : -999);
  const within = (v: number, limit: number) => Math.round(Math.max(-limit, Math.min(limit, v)) * 1000) / 1000;
  const read = (event: PointerEvent<SVGSVGElement> | MouseEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(event.currentTarget, event);
    return {
      index: data.findIndex((p) => dmath.hypot(x(p.x[0]) - px, y(p.y) - py) < 14),
      x: within(((px - L) / (W - L - R)) * 2 * reach - reach, 3),
      y: within(2 - ((py - T) / (H - T - B)) * 4, 2),
    };
  };
  const line = (f: (v: number) => number) => join(XS.map((t) => { const v = -reach + 2 * reach * t; return [x(v), hold(f(v))] as [number, number]; }));
  const parts = net.length === 2 && activation === "relu" ? bends(net) : [];
  const ticks = reach === 3 ? [-3, -2, -1, 0, 1, 2, 3] : [-6, -4, -2, 0, 2, 4, 6];

  return (
    <svg className={onMove ? "viz draggable" : "viz"} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("Le réseau face aux observations", "The network against the observations")}
      {...(onMove && onToggle ? {
        onPointerDown: (e: PointerEvent<SVGSVGElement>) => { const at = read(e); if (at.index < 0) return; drag.current = at.index; e.currentTarget.setPointerCapture(e.pointerId); },
        onPointerMove: (e: PointerEvent<SVGSVGElement>) => { if (drag.current === null) return; const at = read(e); if (live) onMove(drag.current, at.x, at.y); else setPending({ index: drag.current, x: at.x, y: at.y }); },
        onPointerUp: release, onPointerCancel: release,
        onDoubleClick: (e: MouseEvent<SVGSVGElement>) => { const at = read(e); onToggle(at.index, at.x, at.y); },
      } : {})}>
      <defs><clipPath id={clip}><rect x={L} y={T} width={W - L - R} height={H - T - B} /></clipPath></defs>
      {[-2, -1, 0, 1, 2].map((v) => (
        <g key={v}>
          <line x1={L} y1={y(v)} x2={W - R} y2={y(v)} stroke={LINE} />
          <text x={L - 8} y={y(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{v}</text>
        </g>
      ))}
      {ticks.map((v) => <text key={v} x={x(v)} y={H - 20} fill={MUTED} fontSize={12} textAnchor="middle">{v}</text>)}
      <text x={W - R} y={H - 4} fill={MUTED} fontSize={12} textAnchor="end">x</text>
      <g clipPath={`url(#${clip})`}>
        {reach > covered && [[-reach, -covered], [covered, reach]].map(([from, to]) => <rect key={from} x={x(from)} y={T} width={x(to) - x(from)} height={H - T - B} fill={BG} opacity={0.7} />)}
        {parts.map((n, j) => (
          <g key={j} opacity={j === selected ? 1 : 0.35}>
            <polyline points={line((v) => n.v * Math.max(0, n.w * v * scale + n.b))} fill="none" stroke={j === selected ? AMBER : MUTED} strokeWidth={j === selected ? 2.5 : 1} />
            {Number.isFinite(n.at) && <line x1={x(n.at / scale)} x2={x(n.at / scale)} y1={H - B - 14} y2={H - B} stroke={j === selected ? AMBER : MUTED} strokeWidth={j === selected ? 4 : 2} />}
          </g>
        ))}
        <polyline points={line(dmath.sin)} fill="none" stroke={MINT} strokeWidth={2} strokeDasharray="6 6" />
        <polyline points={line((v) => predict(net, [v * scale], "regression", activation))} fill="none" stroke={CORAL} strokeWidth={3.5} />
        {data.map((p, i) => {
          const held = pending?.index === i ? pending : null;
          return <circle key={i} cx={x(held ? held.x : p.x[0])} cy={y(held ? held.y : p.y)} r={5.5} fill={SKY} stroke={BG} strokeWidth={1.5} cursor={onMove ? "pointer" : undefined} />;
        })}
      </g>
      {reach > covered && <text x={W - R - 6} y={T + 14} fill={TEXT} fontSize={12} textAnchor="end">{tr("zones sombres : aucune observation", "dark zones: no observations")}</text>}
    </svg>
  );
}

/** The network drawn as layers: amber edges push up, blue ones down, thickness for size. */
export function NetDiagram({ net, inputs, selected, onSelect }: { net: Net; inputs: string[]; selected: number; onSelect: (neuron: number) => void }): JSX.Element {
  const height = 260;
  const sizes = [inputs.length, ...net.map((l) => l.b.length)];
  const x = (layer: number) => 70 + (layer * (W - 140)) / (sizes.length - 1);
  const y = (layer: number, i: number) => ((i + 0.5) / sizes[layer]) * height;
  const radius = (layer: number) => Math.min(13, (height / sizes[layer]) * 0.42);
  const biggest = Math.max(1e-9, ...net.flatMap((l) => l.w.flatMap((row) => row.map(Math.abs))));
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={tr(`Réseau : ${sizes.join(" puis ")} neurones`, `Network: ${sizes.join(", then ")} neurons`)}>
      {net.map((layer, l) => layer.w.map((row, j) => row.map((v, i) => (
        <line key={`${l}-${j}-${i}`} x1={x(l)} y1={y(l, i)} x2={x(l + 1)} y2={y(l + 1, j)} stroke={v > 0 ? AMBER : SKY}
          strokeWidth={0.4 + (3 * Math.abs(v)) / biggest} opacity={(l === 0 && j === selected) ? 0.95 : 0.15 + (0.45 * Math.abs(v)) / biggest} />
      ))))}
      {sizes.map((count, layer) => Array.from({ length: count }, (_, i) => {
        const pick = layer === 1 && sizes.length > 2;
        return (
          <g key={`${layer}-${i}`} onClick={pick ? () => onSelect(i) : undefined} cursor={pick ? "pointer" : undefined}>
            <circle cx={x(layer)} cy={y(layer, i)} r={radius(layer)} fill={SURFACE} stroke={pick && i === selected ? AMBER : MUTED} strokeWidth={pick && i === selected ? 3 : 1.5} />
            {layer === 0 && <text x={x(0) - radius(0) - 8} y={y(0, i) + 4} fill={TEXT} fontSize={13} textAnchor="end">{inputs[i]}</text>}
          </g>
        );
      }))}
      <text x={x(sizes.length - 1) + 20} y={height / 2 + 4} fill={TEXT} fontSize={13}>ŷ</text>
    </svg>
  );
}

/** For each client, the probability given by every one of the trained networks. */
export function SeedStrips({ clients, seed }: { clients: { name: string; values: number[]; mean: number }[]; seed: number }): JSX.Element {
  const row = 34;
  const left = 118;
  const x = (p: number) => left + p * (W - left - R);
  const height = clients.length * row + 30;
  return (
    <svg className="viz" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={tr("Probabilité de défaut selon le réseau, client par client", "Default probability by network, client by client")}>
      {[0, 0.25, 0.5, 0.75, 1].map((p) => (
        <g key={p}>
          <line x1={x(p)} x2={x(p)} y1={4} y2={clients.length * row} stroke={LINE} />
          <text x={x(p)} y={height - 10} fill={MUTED} fontSize={12} textAnchor={p === 1 ? "end" : "middle"}>{percentOf(p)}</text>
        </g>
      ))}
      {clients.map((c, i) => (
        <g key={c.name} transform={`translate(0 ${i * row + row / 2})`}>
          <text x={8} y={4} fill={TEXT} fontSize={12}>{c.name}</text>
          <line x1={x(Math.min(...c.values))} x2={x(Math.max(...c.values))} stroke={MUTED} strokeWidth={1.5} />
          <line x1={x(c.mean)} x2={x(c.mean)} y1={-12} y2={12} stroke={MINT} strokeWidth={4} />
          {c.values.map((v, k) => <circle key={k} cx={x(v)} cy={0} r={k + 1 === seed ? 7 : 4.5} fill={k + 1 === seed ? CORAL : SKY} stroke={BG} strokeWidth={1.5} />)}
        </g>
      ))}
    </svg>
  );
}

import { useMemo, type JSX } from "react";
import {
  ballBoundary, design, fit, fitRidge, penaltyValue, POWERS, predict, truth,
  type Design, type Method, type Point,
} from "../../lib/demos/penalized";
import { AMBER, BG, CORAL, cx, cy, INNER_H, join, LINE, MINT, MUTED, SERIES, SKY, symlog, TEXT, tx, VIEW, curve } from "./view";
import { Plot, type SvgHandlers } from "./Plot";
import { tr } from "../../lib/i18n";
import { dmath } from "../../lib/dmath";

export function CurveChart({ train, test, model, weights, label, handlers }: {
  train: Point[]; test: Point[]; model: Design; weights: number[]; label: string; handlers: SvgHandlers;
}): JSX.Element {
  return (
    <Plot label={label} handlers={handlers}>
      {test.map((p, i) => <circle key={i} cx={cx(p.x)} cy={cy(p.y)} r={2.6} fill={AMBER} opacity={0.55} />)}
      <polyline points={curve(truth)} fill="none" stroke={MINT} strokeWidth={2} strokeDasharray="6 6" opacity={0.8} />
      <polyline points={curve((x) => predict(model, weights, x))} fill="none" stroke={CORAL} strokeWidth={3.5} strokeLinejoin="round" />
      {train.map((p, i) => <circle key={i} cx={cx(p.x)} cy={cy(p.y)} r={7} fill={SKY} stroke={BG} strokeWidth={2} cursor="grab" />)}
    </Plot>
  );
}

export function PathChart({ lambdas, path, t, current, selected, label, handlers }: {
  lambdas: number[]; path: number[][]; t: number; current: number[]; selected: number | null; label: string; handlers: SvgHandlers;
}): JSX.Element {
  const max = Math.max(0.5, ...path.flat().map((v) => Math.abs(symlog(v))), ...current.map((v) => Math.abs(symlog(v))));
  const py = (v: number) => VIEW.t + ((max * 1.08 - symlog(v)) / (max * 2.16)) * INNER_H;
  const sizes = [0, 1, 10, 100, 1000, 10000, 100000].filter((v) => symlog(v) <= max);
  const yTicks = sizes.filter((_, i) => sizes.length <= 4 || i % 2 === 0).flatMap((v) => (v ? [v, -v] : [0]));

  const low = dmath.log10(lambdas[0]);
  const high = dmath.log10(lambdas[lambdas.length - 1]);
  const stride = high - low > 6 ? 2 : 1;
  const exponents: number[] = [];
  for (let e = Math.ceil(low); e <= Math.floor(high); e += stride) exponents.push(e);

  return (
    <svg className="viz draggable" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role="img" aria-label={label}
      {...handlers} onPointerCancel={handlers.onPointerUp} cursor="ew-resize">
      {yTicks.map((v) => (
        <g key={v}>
          <line x1={VIEW.l} y1={py(v)} x2={VIEW.w - VIEW.r} y2={py(v)} stroke={LINE} />
          <text x={VIEW.l - 6} y={py(v) + 4} fill={MUTED} fontSize={12} textAnchor="end">{Math.abs(v) >= 1000 ? `${v / 1000}k` : v}</text>
        </g>
      ))}
      {exponents.map((e) => {
        const at = ((e - low) / (high - low)) * 100;
        return (
          <text key={e} x={tx(at)} y={VIEW.h - 10} fill={MUTED} fontSize={12} textAnchor={at < 3 ? "start" : at > 97 ? "end" : "middle"}>
            λ=10<tspan dy={-5} fontSize={9}>{e}</tspan>
          </text>
        );
      })}
      {POWERS.map((k, j) => (
        <polyline key={k} points={join(path.map((w, i) => [tx((100 * i) / (path.length - 1)), py(w[j])]))} fill="none"
          stroke={SERIES[j]} strokeWidth={selected === j ? 5 : 2.5} strokeLinejoin="round" opacity={selected === null || selected === j ? 1 : 0.18} />
      ))}
      <line x1={tx(t)} y1={VIEW.t} x2={tx(t)} y2={VIEW.h - VIEW.b} stroke={TEXT} strokeWidth={2} strokeDasharray="4 5" />
      {current.map((v, j) => (
        <circle key={j} cx={tx(t)} cy={py(v)} r={5} fill={SERIES[j]} stroke={BG} strokeWidth={2} opacity={selected === null || selected === j ? 1 : 0.25} />
      ))}
    </svg>
  );
}

/**
 * The two-variable picture (x and x³): error ellipses around the unpenalized
 * solution, and the penalty region that just touches the smallest one.
 */
export function GeometryChart({ train, lambda, method, name }: {
  train: Point[]; lambda: number; method: Method; name: string;
}): JSX.Element {
  const alpha = method.kind === "ridge" ? 0 : method.alpha;
  const model = useMemo(() => design(train, [1, 3]), [train]);
  const ols = fitRidge(model, 0);
  const w = fit(model, lambda, method);
  const region = ballBoundary(penaltyValue(w, alpha), alpha, 144);

  const [[a, b], [, d]] = model.A;
  const mid = (a + d) / 2;
  const gap = dmath.hypot((a - d) / 2, b);
  const eig = [mid + gap, Math.max(mid - gap, 1e-9)];
  const angle = 0.5 * dmath.atan2(2 * b, a - d);
  const du = w[0] - ols[0];
  const dv = w[1] - ols[1];
  const level = a * du * du + 2 * b * du * dv + d * dv * dv;

  const reach = Math.max(dmath.hypot(...ols), ...region.map((p) => dmath.hypot(...p)).filter(Number.isFinite), 0.2);
  const scale = 100 / reach;
  const ox = 150 - (ols[0] * scale) / 2;
  const oy = 130 + (ols[1] * scale) / 2;
  const at = (u: number, v: number): [number, number] => [ox + u * scale, oy - v * scale];
  const ellipse = (q: number) =>
    join(Array.from({ length: 73 }, (_, i) => {
      const theta = (i / 72) * 2 * Math.PI;
      const m = Math.sqrt(q / eig[0]) * dmath.cos(theta);
      const n = Math.sqrt(q / eig[1]) * dmath.sin(theta);
      return at(ols[0] + m * dmath.cos(angle) - n * dmath.sin(angle), ols[1] + m * dmath.sin(angle) + n * dmath.cos(angle));
    }));
  const base = ols.reduce((s, v) => s + v * v, 0) * eig[1] + 1e-3;
  const [ax, ay] = at(ols[0], ols[1]);
  const [wx, wy] = at(w[0], w[1]);
  // The two labels are pushed away from each other, whichever point is higher.
  const below = ay > wy;

  return (
    <>
      <svg className="viz" viewBox="0 0 300 260" role="img" aria-label={tr("Zone autorisée par la pénalité et ellipses d'erreur", "Region allowed by the penalty, and error ellipses")}>
        <line x1={0} y1={oy} x2={300} y2={oy} stroke={LINE} />
        <line x1={ox} y1={0} x2={ox} y2={260} stroke={LINE} />
        <polygon points={join(region.map(([u, v]) => at(u || 0, v || 0)))} fill={CORAL} fillOpacity={0.16} stroke={CORAL} strokeWidth={2} />
        {[0.15, 0.7, 2.2].map((k) => <polyline key={k} points={ellipse(base * k)} fill="none" stroke={AMBER} opacity={0.35} />)}
        {level > 1e-6 && <polyline points={ellipse(level)} fill="none" stroke={AMBER} strokeWidth={2.2} />}
        <circle cx={ax} cy={ay} r={5} fill={AMBER} />
        {dmath.hypot(ax - wx, ay - wy) > 18 && <text x={ax} y={below ? ay + 18 : ay - 10} fill={MUTED} fontSize={12} textAnchor="middle">{tr("sans pénalité", "no penalty")}</text>}
        <circle cx={wx} cy={wy} r={6} fill={CORAL} stroke={TEXT} strokeWidth={2} />
        <text x={wx} y={below ? wy - 12 : wy + 20} fill={MUTED} fontSize={12} textAnchor="middle">{name}</text>
        <text x={296} y={oy - 6} fill={MUTED} fontSize={12} textAnchor="end">w(x)</text>
        <text x={ox + 6} y={14} fill={MUTED} fontSize={12}>w(x³)</text>
      </svg>
      {alpha > 0 && (
        <p className="muted small-text" aria-live="polite">
          {w[0] === 0 && w[1] === 0
            ? tr("La pénalité est si forte que les deux coefficients sont nuls.", "The penalty is so strong that both coefficients are zero.")
            : w[0] === 0 || w[1] === 0
              ? tr(`Le contact tombe sur un coin : le coefficient de ${w[0] === 0 ? "x" : "x³"} vaut exactement zéro.`, `The contact lands on a corner: the coefficient of ${w[0] === 0 ? "x" : "x³"} is exactly zero.`)
              : tr("Le contact est sur un côté : les deux coefficients sont non nuls.", "The contact is on a side: both coefficients are nonzero.")}
        </p>
      )}
    </>
  );
}

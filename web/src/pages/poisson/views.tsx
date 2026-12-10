import type { JSX } from "react";
import { Plot } from "../../components/lab/Plot";
import { dashOf } from "../../components/lab/patterns";
import { BG, CORAL, curve, cx, cy, MUTED, SKY } from "../../components/lab/view";
import { COUNTS, fitModel, obsOf, type CountChallenge, type CountKnobs, type Envelope, envelopeOf } from "../../lib/challenges/poisson";
import { DISPERSED, rateAt, type Obs } from "../../lib/demos/poisson";
import { tr } from "../../lib/i18n";
import { chartY, COUNT_TICKS, type Drawn, lineCurve, meanTime, poissonCurve, TOP, truthCurve } from "./settings";

const EDGE = 1.08;

/** The counts, some curves through them, a band if asked, and the zone no count can reach. */
export function Counts({ obs, curves = [], band, sized = false, label }: {
  obs: Obs[]; curves?: Drawn[]; band?: Envelope | { low: (x: number) => number; high: (x: number) => number }; sized?: boolean; label?: string;
}): JSX.Element {
  const edges = typeof band === "string" ? envelopeOf(band, obs) : band;
  const xs = Array.from({ length: 41 }, (_, i) => -EDGE + (2 * EDGE * i) / 40);
  return (
    <Plot label={label ?? tr("Comptes et courbes ajustées", "Counts and fitted curves")} yTicks={COUNT_TICKS}>
      <rect x={0} y={cy(chartY(0))} width={2000} height={400} fill={MUTED} fillOpacity={0.12} />
      <text x={cx(-1.05)} y={cy(chartY(0)) + 16} fill={MUTED} fontSize={12}>{tr("aucun compte ici", "no count down here")}</text>
      {edges && (
        <polygon fill={CORAL} fillOpacity={0.12}
          points={[...xs.map((x) => `${cx(x)},${cy(chartY(edges.high(x)))}`), ...[...xs].reverse().map((x) => `${cx(x)},${cy(chartY(edges.low(x)))}`)].join(" ")} />
      )}
      {curves.map((c) => <polyline key={c.name} points={curve((x) => chartY(c.f(x)))} fill="none" stroke={c.color} strokeWidth={3} strokeDasharray={dashOf(c.pattern)} />)}
      {obs.map((o, i) => {
        const r = sized ? 3 + 2.6 * o.t : 5;
        return o.y > TOP
          ? <path key={i} d={`M${cx(o.x) - 5} ${cy(chartY(TOP)) + 4}L${cx(o.x)} ${cy(chartY(TOP)) - 5}L${cx(o.x) + 5} ${cy(chartY(TOP)) + 4}Z`} fill={SKY} stroke={BG} strokeWidth={1.5} />
          : <circle key={i} cx={cx(o.x)} cy={cy(chartY(o.y))} r={r} fill={SKY} fillOpacity={sized ? 0.55 : 1} stroke={BG} strokeWidth={2} />;
      })}
    </Plot>
  );
}

/** The legend of a chart of counts. */
export function CountLegend({ entries, extra }: { entries: Drawn[]; extra?: { name: string; color: string }[] }): JSX.Element {
  return (
    <div className="legend">
      {entries.map((c) => <span key={c.name}><i className={c.pattern === "solid" ? undefined : c.pattern} style={{ background: c.color }} /><b>{c.name}</b></span>)}
      {extra?.map((e) => <span key={e.name}><i style={{ background: e.color }} /><b>{e.name}</b></span>)}
      <span><i style={{ background: SKY }} /><b>{tr(`comptes (au-delà de ${TOP}, posés en haut)`, `counts (beyond ${TOP}, put at the top)`)}</b></span>
    </div>
  );
}

/** The chart of a challenge: the data and the curves as the knobs leave them. */
export function Challenged({ challenge, knobs }: { challenge: CountChallenge; knobs: CountKnobs }): JSX.Element {
  if (challenge.id === "negative") {
    const obs = obsOf(COUNTS.seed, COUNTS.n);
    const fit = fitModel(knobs.model, obs);
    const entries = [knobs.model === "linear" ? lineCurve(fit.f) : poissonCurve(fit.f), truthCurve(rateAt)];
    return <><Counts obs={obs} curves={entries} /><CountLegend entries={entries} /></>;
  }
  if (challenge.id === "overdispersed") {
    const obs = obsOf(COUNTS.seed, COUNTS.n, DISPERSED);
    const fit = fitModel("poisson", obs);
    const entries = [poissonCurve(fit.f), truthCurve(rateAt)];
    return <><Counts obs={obs} curves={entries} /><CountLegend entries={entries} /></>;
  }
  const obs = obsOf(COUNTS.seed, COUNTS.n, 0, true);
  const fit = fitModel("poisson", obs, knobs.offset);
  const entries = [poissonCurve((x) => fit.f(x) * (knobs.offset ? meanTime(x) : 1), tr("moyenne ajustée", "fitted mean")), truthCurve((x) => rateAt(x) * meanTime(x))];
  return <><Counts obs={obs} curves={entries} sized /><CountLegend entries={entries} /></>;
}

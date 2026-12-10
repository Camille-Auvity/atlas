import type { JSX } from "react";
import { Plot } from "../../components/lab/Plot";
import { dashOf } from "../../components/lab/patterns";
import { BG, CORAL, curve, cx, cy, MUTED, SKY } from "../../components/lab/view";
import { BAND, bandOf, CROSS, pointsOf, slopeOf, type QuantileChallenge, type QuantileKnobs } from "../../lib/challenges/quantile";
import { lineAt, type Line } from "../../lib/demos/linear";
import type { Point } from "../../lib/demos/penalized";
import type { Band } from "../../lib/demos/quantile";
import { tr } from "../../lib/i18n";
import { type Drawn, meanLine, quantileLine, trueLine, UNDER } from "./settings";

const EDGE = 1.08;
const THIRDS = [-0.98 + 1.96 / 3, -0.98 + (2 * 1.96) / 3];

/**
 * The points and some lines through them. Points under `split` (or inside `band`) are filled, the others are rings,
 * so that the two groups differ by their shape and not by their colour alone.
 */
export function Scatter({ points, lines = [], split, band, thirds = false }: {
  points: Point[]; lines?: Drawn[]; split?: Line; band?: Band; thirds?: boolean;
}): JSX.Element {
  const inside = (p: Point) => (band ? p.y >= lineAt(band.low, p.x) && p.y <= lineAt(band.high, p.x) : split ? p.y <= lineAt(split, p.x) : true);
  const r = points.length > 60 ? 4 : 6;
  return (
    <Plot label={band ? tr("Points et bande", "Points and band") : tr("Points et droites", "Points and lines")}>
      {band && (
        <polygon fill={CORAL} fillOpacity={0.13}
          points={[[-EDGE, lineAt(band.high, -EDGE)], [EDGE, lineAt(band.high, EDGE)], [EDGE, lineAt(band.low, EDGE)], [-EDGE, lineAt(band.low, -EDGE)]].map(([x, y]) => `${cx(x)},${cy(y)}`).join(" ")} />
      )}
      {thirds && THIRDS.map((x) => <line key={x} x1={cx(x)} x2={cx(x)} y1={cy(2.1)} y2={cy(-2.1)} stroke={MUTED} strokeDasharray="3 6" />)}
      {lines.map((l) => <polyline key={l.name} points={curve((x) => lineAt(l.line, x))} fill="none" stroke={l.color} strokeWidth={3} strokeDasharray={dashOf(l.pattern)} />)}
      {band && [band.low, band.high].map((l, i) => <polyline key={i} points={curve((x) => lineAt(l, x))} fill="none" stroke={CORAL} strokeWidth={3} />)}
      {points.map((p, i) => (inside(p)
        ? <circle key={i} cx={cx(p.x)} cy={cy(p.y)} r={r} fill={SKY} stroke={BG} strokeWidth={2} />
        : <circle key={i} cx={cx(p.x)} cy={cy(p.y)} r={r} fill="none" stroke={SKY} strokeWidth={2.5} />))}
    </Plot>
  );
}

/** The legend of a chart of lines: each entry with the colour and the pattern of its line. */
export function LineLegend({ entries, points = UNDER }: { entries: Drawn[]; points?: string }): JSX.Element {
  return (
    <div className="legend">
      {entries.map((l) => <span key={l.name}><i className={l.pattern === "solid" ? undefined : l.pattern} style={{ background: l.color }} /><b>{l.name}</b></span>)}
      <span><i style={{ background: SKY }} /><b>{points}</b></span>
    </div>
  );
}

/** The legend of a band chart. */
export function BandLegend(): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: CORAL }} /><b>{tr("bande", "band")}</b></span>
      <span><i style={{ background: SKY }} /><b>{tr("points (pleins : dans la bande, creux : hors de la bande)", "points (filled: inside the band, hollow: outside it)")}</b></span>
      <span><i style={{ background: MUTED }} /><b>{tr("tiers du graphique", "thirds of the chart")}</b></span>
    </div>
  );
}

/** The chart of a challenge: the data and the lines as the knobs leave them. */
export function Challenged({ challenge, knobs }: { challenge: QuantileChallenge; knobs: QuantileKnobs }): JSX.Element {
  if (challenge.id === "outlier") {
    const { points, fit } = slopeOf(knobs, true);
    const without = slopeOf(knobs, false).fit;
    const entries: Drawn[] = [
      quantileLine(fit, tr("avec les trois points", "with the three points")),
      trueLine(without, tr("sans eux", "without them")),
    ];
    return <><Scatter points={points} lines={entries} split={fit} /><LineLegend entries={entries} /></>;
  }
  if (challenge.id === "band") {
    const points = pointsOf(BAND.seed, knobs.n);
    return <><Scatter points={points} band={bandOf(knobs.method, points, 0.1)} thirds /><BandLegend /></>;
  }
  const points = pointsOf(CROSS.seed, knobs.n);
  const band = bandOf("quantile", points, knobs.tau);
  const entries: Drawn[] = [
    quantileLine(band.high, tr(`droite à ${Math.round((1 - knobs.tau) * 100)} %`, `${Math.round((1 - knobs.tau) * 100)}% line`)),
    { ...meanLine(band.low), name: tr(`droite à ${Math.round(knobs.tau * 100)} %`, `${Math.round(knobs.tau * 100)}% line`) },
  ];
  return <><Scatter points={points} lines={entries} split={band.high} /><LineLegend entries={entries} /></>;
}

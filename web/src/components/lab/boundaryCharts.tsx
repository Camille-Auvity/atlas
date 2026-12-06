import { type JSX } from "react";
import type { Row } from "../../lib/demos/cart";
import { mapRuns, oneAnswer, runsOf, type CellRun, type Field } from "../../lib/demos/boundaries";
import { tr } from "../../lib/i18n";
import { ALONE_WORDS } from "../../lib/readings";
import { contour, joined } from "../../lib/contour";
import { FeaturePlane } from "./FeaturePlane";
import { FT, fx, fy } from "./featureView";
import { Legend } from "./lossCharts";
import { AMBER, CORAL, SKY, TEXT } from "./view";

// Maps of a boundary on the unit square: each side tinted, the line where the
// model hesitates drawn over it, and the training clients on top.

const FINE = 60;
const SMALL = 36;

const TINTS = [{ fill: SKY, fillOpacity: 0.16 }, { fill: AMBER, fillOpacity: 0.24 }, { fill: CORAL, fillOpacity: 0.75 }];

type Drawn = { runs: CellRun[]; lines: number[][][] };
const drawn = new WeakMap<Field, Map<number, Drawn>>();

/** A field is read thousands of times to be drawn: each is read once for each fineness. */
function reading(field: Field, side: number): Drawn {
  const kept = drawn.get(field) ?? new Map<number, Drawn>();
  drawn.set(field, kept);
  let found = kept.get(side);
  if (!found) {
    found = { runs: mapRuns(field, side), lines: joined(contour(field, side, 0)) };
    kept.set(side, found);
  }
  return found;
}

function Tinted({ runs, side }: { runs: CellRun[]; side: number }): JSX.Element {
  return (
    <>
      {runs.map((r) => (
        <rect key={`${r.column} ${r.row}`} x={fx(r.column / side)} y={fy((r.row + 1) / side)}
          width={fx((r.column + r.length) / side) - fx(r.column / side)} height={fy(r.row / side) - fy((r.row + 1) / side)}
          shapeRendering="crispEdges" {...TINTS[r.kind]} />
      ))}
    </>
  );
}

function Boundary({ lines, dashed = false, width = 2.5 }: { lines: number[][][]; dashed?: boolean; width?: number }): JSX.Element {
  return (
    <>
      {lines.map((line, i) => (
        <polyline key={i} className="boundary" points={line.map(([a, b]) => `${fx(a)},${fy(b)}`).join(" ")}
          fill="none" stroke={TEXT} strokeWidth={width} strokeDasharray={dashed ? "7 5" : undefined} />
      ))}
    </>
  );
}

/** A value of x₁ marked across the plot. */
const EdgeLine = ({ at }: { at: number }): JSX.Element => (
  <line x1={fx(at)} x2={fx(at)} y1={fy(0)} y2={fy(1)} stroke={CORAL} strokeWidth={3} strokeDasharray="3 5" />
);

/** What lies to the right of that line, named above the square: clear of the line however narrow the zone. */
const EdgeName = ({ name }: { name: string }): JSX.Element => (
  <text x={fx(1)} y={FT - 4} textAnchor="end" fill={TEXT} fontSize={13}>{name}</text>
);

export function BoundaryMap({ field, rows, label, edge, small = false }: {
  field: Field; rows: Row[]; label: string; edge?: { at: number; name: string }; small?: boolean;
}): JSX.Element {
  const side = small ? SMALL : FINE;
  const { runs, lines } = reading(field, side);
  const alone = small || lines.length ? undefined : oneAnswer(field);
  return (
    <>
      <FeaturePlane label={label} rows={small ? [] : rows} bare={small}
        background={<><Tinted runs={runs} side={side} /><Boundary lines={lines} width={small ? 4 : 2.5} /></>}
        margin={edge && <EdgeName name={edge.name} />}>
        {edge && <EdgeLine at={edge.at} />}
      </FeaturePlane>
      {alone && <p className="hint">{tr(<>La frontière ne traverse pas le carré : le modèle répond « {ALONE_WORDS[alone]} » partout.</>, <>The boundary does not cross the square: the model answers “{ALONE_WORDS[alone]}” everywhere.</>)}</p>}
    </>
  );
}

export const BoundaryLegend = ({ zone }: { zone?: string }): JSX.Element => (
  <Legend entries={[[AMBER, tr("défaut", "default")], [SKY, tr("remboursé", "repaid")], [TEXT, tr("la frontière", "the boundary")], ...(zone ? [[CORAL, zone] as [string, string]] : [])]} />
);

export function PairMap({ first, second, rows, names }: { first: Field; second: Field; rows: Row[]; names: [string, string] }): JSX.Element {
  const runs = runsOf((x) => {
    const [a, b] = [first(x) > 0, second(x) > 0];
    return a !== b ? 2 : a ? 1 : 0;
  }, FINE);
  return (
    <>
      <FeaturePlane label={tr("Où les deux modèles répondent pareil, et où ils diffèrent", "Where the two models answer alike, and where they differ")} rows={rows}
        background={<><Tinted runs={runs} side={FINE} /><Boundary lines={reading(first, FINE).lines} /><Boundary lines={reading(second, FINE).lines} dashed /></>} />
      <Legend entries={[[AMBER, tr("les deux : défaut", "both: default")], [SKY, tr("les deux : remboursé", "both: repaid")], [CORAL, tr("ils diffèrent", "they differ")]]} />
      <p className="muted small-text">{tr(<>Trait plein : {names[0]}. Pointillés : {names[1]}.</>, <>Solid line: {names[0]}. Dashed: {names[1]}.</>)}</p>
    </>
  );
}

import { useMemo, type JSX } from "react";
import type { Row } from "../../lib/demos/cart";
import { mapRuns, type CellRun } from "../../lib/demos/boundaries";
import type { Cov, Pt } from "../../lib/demos/discriminant";
import { ellipse } from "../../lib/demos/discriminant";
import { contour, joined } from "../../lib/contour";
import { tr } from "../../lib/i18n";
import { FeaturePlane } from "./FeaturePlane";
import { fx, fy } from "./featureView";
import { dashOf } from "./patterns";
import { AMBER, SKY, TEXT } from "./view";

// The map of a discriminant model on the unit square: each side tinted by the class it answers, the boundary between
// them, an ellipse around each cloud, and the points: rings for the first class, diamonds for the second.

const SIDE = 60;
const TINTS = [{ fill: SKY, fillOpacity: 0.16 }, { fill: AMBER, fillOpacity: 0.24 }];

export type Cloud = { mean: Pt; cov: Cov };

const path = (points: number[][]) => points.map(([a, b]) => `${fx(a)},${fy(b)}`).join(" ");

/** The model's boundary on the map, and the other rule's if one is given, dotted. */
export function DiscMap({ field, rows, clouds, levels = [1, 2], rival, label }: {
  field: (x: number[]) => number; rows: Row[]; clouds?: [Cloud, Cloud]; levels?: number[]; rival?: (x: number[]) => number; label: string;
}): JSX.Element {
  const runs: CellRun[] = useMemo(() => mapRuns(field, SIDE), [field]);
  const lines = useMemo(() => joined(contour(field, SIDE, 0)), [field]);
  const other = useMemo(() => (rival ? joined(contour(rival, SIDE, 0)) : []), [rival]);
  return (
    <FeaturePlane label={label} rows={rows}
      background={
        <>
          {runs.map((r) => (
            <rect key={`${r.column} ${r.row}`} x={fx(r.column / SIDE)} y={fy((r.row + 1) / SIDE)}
              width={fx((r.column + r.length) / SIDE) - fx(r.column / SIDE)} height={fy(r.row / SIDE) - fy((r.row + 1) / SIDE)}
              shapeRendering="crispEdges" {...TINTS[r.kind]} />
          ))}
          {clouds && clouds.map((c, k) => levels.map((s) => (
            <polyline key={`${k} ${s}`} points={path(ellipse(c.mean, c.cov, s))} fill="none" stroke={k === 0 ? SKY : AMBER} strokeWidth={s <= 1 ? 2.5 : 1.5}
              strokeDasharray={k === 0 ? undefined : dashOf("dashed")} />
          )))}
          {other.map((line, i) => <polyline key={`r${i}`} points={path(line)} fill="none" stroke={TEXT} strokeWidth={2.5} strokeDasharray={dashOf("dotted")} />)}
          {lines.map((line, i) => <polyline key={i} className="boundary" points={path(line)} fill="none" stroke={TEXT} strokeWidth={2.5} />)}
        </>
      } />
  );
}

/** What the map's marks mean. */
export function DiscLegend({ rival, clouds = true }: { rival?: string; clouds?: boolean }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: SKY }} /><b>{tr("première classe (ronds, zone bleue)", "first class (rings, blue zone)")}</b></span>
      <span><i style={{ background: AMBER }} /><b>{tr("seconde classe (losanges, zone ambre)", "second class (diamonds, amber zone)")}</b></span>
      <span><i style={{ background: TEXT }} /><b>{tr("la frontière du modèle", "the model’s boundary")}</b></span>
      {rival && <span><i className="dotted" style={{ background: TEXT }} /><b>{rival}</b></span>}
      {clouds && <span><i style={{ background: SKY }} /><b>{tr("ellipses autour de chaque nuage, en nombre d’écarts types : traits pleins (première classe), tirets (seconde)", "ellipses around each cloud, in standard deviations: solid (first class), dashed (second)")}</b></span>}
    </div>
  );
}

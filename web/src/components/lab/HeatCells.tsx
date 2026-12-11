import type { JSX } from "react";
import { COLUMNS, fx, fy, LINES, tint } from "./featureView";

/** A probability map over the unit square; neighbouring cells of one shade are merged. */
export function HeatCells({ values, paint = tint }: { values: ArrayLike<number>; paint?: (v: number) => { fill: string; fillOpacity: number } }): JSX.Element {
  const runs: JSX.Element[] = [];
  const shade = (i: number) => Math.round(values[i] * 20) / 20;
  for (let line = 0; line < LINES; line++) {
    let start = 0;
    for (let column = 1; column <= COLUMNS; column++) {
      const first = line * COLUMNS + start;
      if (column < COLUMNS && shade(line * COLUMNS + column) === shade(first)) continue;
      runs.push(
        <rect key={first} x={fx(start / COLUMNS)} y={fy((line + 1) / LINES)} width={fx(column / COLUMNS) - fx(start / COLUMNS)}
          height={fy(line / LINES) - fy((line + 1) / LINES)} {...paint(shade(first))} />,
      );
      start = column;
    }
  }
  return <g shapeRendering="crispEdges">{runs}</g>;
}

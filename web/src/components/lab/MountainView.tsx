import { useState, type ComponentProps, type JSX } from "react";
import { tr } from "../../lib/i18n";
import { OPENING_ANGLE, type Angle } from "../../lib/terrain3d";
import { MountainLegend, MountainMap } from "./mountainCharts";
import { Terrain3D } from "./terrainChart";

export type Show = "map" | "relief";

/**
 * The relief as a map, or as the terrain in three dimensions: one at a time, so the chart keeps the height the
 * page gave it. The map is where the ball is dragged and the bumps are moved; the terrain is read-only and shows
 * the same ground, ball, arrow and path from an angle that stays as it was set when the two are swapped.
 */
export function MountainView({ show, onShow, map, reliefLabel, legend }: {
  show: Show;
  onShow: (next: Show) => void;
  /** Everything the map draws and takes in; the terrain draws the same, read-only. */
  map: ComponentProps<typeof MountainMap>;
  /** What the terrain in 3D is called for a reader who cannot see it. */
  reliefLabel: string;
  legend: { bumps?: boolean; path?: boolean };
}): JSX.Element {
  const [angle, setAngle] = useState<Angle>(OPENING_ANGLE);
  const options: [Show, string][] = [["map", tr("Carte", "Map")], ["relief", tr("Relief 3D", "3D terrain")]];
  return (
    <>
      <div className="view-bar">
        <div className="seg" role="group" aria-label={tr("Façon de voir le relief", "How to see the terrain")}>
          {options.map(([id, name]) => <button key={id} type="button" aria-pressed={show === id} onClick={() => onShow(id)}>{name}</button>)}
        </div>
      </div>
      {show === "map"
        ? <MountainMap {...map} />
        : <Terrain3D relief={map.relief} label={reliefLabel} walker={map.walker} here={map.here} path={map.path} low={map.low} slope={map.slope} angle={angle} onAngle={setAngle} />}
      <MountainLegend {...legend} contours={show === "map"} />
    </>
  );
}

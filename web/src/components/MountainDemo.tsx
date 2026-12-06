import { useMemo, useState, type JSX } from "react";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { lowest, NEAR, PRESETS, run, type Point } from "../lib/demos/mountain";
import { MountainLegend, MountainMap } from "./lab/mountainCharts";

const RELIEF = PRESETS[0].relief;
const START: Point = [0.35, 0.5];
const ETA = 0.03;
const STEPS = 80;

/** Two valleys and a ball: where it starts decides where the gradient descent leaves it. */
export function MountainDemo(): JSX.Element {
  const [start, setStart] = useState<Point>(START);
  const floor = useMemo(() => lowest(RELIEF), []);
  const walk = useMemo(() => run(RELIEF, start, ETA, STEPS), [start]);
  const deep = walk.altitude < floor.altitude + NEAR;

  return (
    <div className="hero-demo panel">
      <MountainMap relief={RELIEF} walker={start} onWalker={setStart} here={walk.end} path={walk.path} low={floor.at} slope={false}
        label={tr("Deux vallées vues de dessus : cliquez ou glissez la bille, la descente de gradient se recalcule depuis ce départ", "Two valleys seen from above: click or drag the ball, gradient descent is recomputed from that start")} />
      <MountainLegend path />
      <p className={`demo-verdict ${deep ? "juste" : ""}`} aria-live="polite">
        {deep ? tr("Arrivée dans le creux le plus profond. Essayez un départ de l’autre côté de la crête.", "Reached the deepest hollow. Try a start on the other side of the ridge.")
          : tr("Arrêtée dans le creux le moins profond : la pente y est nulle aussi, et la descente ne voit pas plus loin. Essayez l’autre côté de la crête.", "Stopped in the shallower hollow: the slope is zero there too, and the descent cannot see further. Try the other side of the ridge.")}
      </p>
      <div className="demo-bar">
        <span className="mono">{tr("Altitude d’arrivée", "Final altitude")} <b>{num(walk.altitude, 2)}</b></span>
        <span className="mono">{tr("Creux le plus profond", "Deepest hollow")} <b>{num(floor.altitude, 2)}</b></span>
        <button type="button" className="btn small push" onClick={() => setStart(START)}>{tr("Réinitialiser", "Reset")}</button>
      </div>
    </div>
  );
}

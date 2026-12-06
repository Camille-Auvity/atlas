import { useMemo, useState, type JSX } from "react";
import { fr } from "../lib/format";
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
        label="Deux vallées vues de dessus : cliquez ou glissez la bille, la descente de gradient se recalcule depuis ce départ" />
      <MountainLegend path />
      <p className={`demo-verdict ${deep ? "juste" : ""}`} aria-live="polite">
        {deep ? "Arrivée dans le creux le plus profond. Essayez un départ de l’autre côté de la crête."
          : "Arrêtée dans le creux le moins profond : la pente y est nulle aussi, et la descente ne voit pas plus loin. Essayez l’autre côté de la crête."}
      </p>
      <div className="demo-bar">
        <span className="mono">Altitude d’arrivée <b>{fr(walk.altitude, 2)}</b></span>
        <span className="mono">Creux le plus profond <b>{fr(floor.altitude, 2)}</b></span>
        <button type="button" className="btn small push" onClick={() => setStart(START)}>Réinitialiser</button>
      </div>
    </div>
  );
}

import type { JSX } from "react";
import { Curves } from "../../components/lab/Curves";
import { FeaturePlane } from "../../components/lab/FeaturePlane";
import { fx, fy } from "../../components/lab/featureView";
import { HeatCells } from "../../components/lab/HeatCells";
import { legendKeys } from "../../components/lab/patterns";
import { AMBER, CORAL, SKY } from "../../components/lab/view";
import { aucCurve, fieldOf, flagsOf, lofRun, setupOf, worldOf, type LofChallenge, type LofKnobs } from "../../lib/challenges/lof";
import type { Method, World } from "../../lib/demos/lof";
import { fixed } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { topFlags } from "./maps";
import { MAX_K } from "./settings";

const paint = (v: number) => ({ fill: AMBER, fillOpacity: 0.03 + 0.62 * v });

/** What the symbols of the maps mean. */
export function LofLegend({ alerts = true, method }: { alerts?: boolean; method?: Method }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: AMBER }} /><b>{tr("anomalie plantée (losanges)", "planted anomaly (diamonds)")}</b></span>
      <span><i style={{ background: SKY }} /><b>{tr("point ordinaire (ronds)", "ordinary point (circles)")}</b></span>
      {alerts && <span><i style={{ background: CORAL }} /><b>{tr("cerclé : parmi les scores les plus hauts", "circled: among the highest scores")}</b></span>}
      <span><b>{method === "distance"
        ? tr("fond : plus il est ambré, plus la distance au k-ième voisin est longue", "background: the more amber, the longer the distance to the k-th neighbour")
        : tr("fond : plus il est ambré, plus le facteur est haut", "background: the more amber, the higher the factor")}</b></span>
    </div>
  );
}

/** The plane shaded by the score a point added there would get, the data, and circles on the points that score highest. */
export function LofMap({ world, k, method, flags, selected = null, bare = false, label }: {
  world: World; k: number; method: Method; flags?: boolean[]; selected?: number | null; bare?: boolean; label?: string;
}): JSX.Element {
  const { rows } = worldOf(world);
  const values = fieldOf(world, k)[method];
  return (
    <FeaturePlane bare={bare} label={label ?? tr("Score selon l’endroit du plan", "Score by place in the plane")} rows={rows} selected={selected} background={<HeatCells values={values} paint={paint} />}>
      {flags?.map((on, i) => on && <circle key={i} cx={fx(rows[i].x[0])} cy={fy(rows[i].x[1])} r={13} fill="none" stroke={CORAL} strokeWidth={2.5} />)}
    </FeaturePlane>
  );
}

/** The AUC of the two scores for every k, with the chosen k marked. */
export function KCurve({ world, k }: { world: World; k: number }): JSX.Element {
  const xs = Array.from({ length: MAX_K }, (_, i) => i + 1);
  const lines = [
    { name: "lof", color: AMBER, values: aucCurve(world, "lof"), dashed: false },
    { name: "distance", color: SKY, values: aucCurve(world, "distance"), dashed: true },
  ];
  const keys = legendKeys(lines);
  return (
    <>
      <Curves xs={xs} xName={tr("nombre de voisins (k)", "number of neighbours (k)")} label={tr("AUC des deux scores selon k", "AUC of the two scores by k")}
        zero={false} format={(v) => fixed(v, 2)} selected={k} lines={lines} />
      <div className="legend">
        <span><i className={keys[0]} style={{ background: AMBER }} /><b>{tr("facteur local (LOF)", "local factor (LOF)")}</b></span>
        <span><i className={keys[1]} style={{ background: SKY }} /><b>{tr("distance au k-ième voisin (pointillés)", "distance to the k-th neighbour (dashed)")}</b></span>
      </div>
    </>
  );
}

/** The map of a challenge, with the alerts of its rule or the highest scores circled. */
export function Challenged({ challenge, knobs }: { challenge: LofChallenge; knobs: LofKnobs }): JSX.Element {
  const setup = setupOf(challenge.id, knobs);
  const flags = challenge.id === "threshold" ? flagsOf(knobs.rule, lofRun(setup).scores) : topFlags(setup.world, setup.k, setup.method);
  return <><LofMap world={setup.world} k={setup.k} method={setup.method} flags={flags} /><LofLegend method={setup.method} /></>;
}

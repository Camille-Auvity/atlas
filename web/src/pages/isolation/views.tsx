import { useMemo, type JSX } from "react";
import { Curves } from "../../components/lab/Curves";
import { FeaturePlane } from "../../components/lab/FeaturePlane";
import { fx, fy } from "../../components/lab/featureView";
import { HeatCells } from "../../components/lab/HeatCells";
import { AMBER, CORAL, SKY, TEXT } from "../../components/lab/view";
import { flagsOf, isoRun, setupOf, spotRow, type IsoChallenge, type IsoKnobs, type IsoRun, type Rule, type Spot } from "../../lib/challenges/isolation";
import { leafBox, segments } from "../../lib/demos/isolation";
import { tr } from "../../lib/i18n";
import { fixed } from "../../lib/format";
import { scoreMap, topFlags, usePathMaps } from "./maps";
import { TREES } from "./settings";

const paint = (v: number) => ({ fill: AMBER, fillOpacity: 0.03 + 0.62 * v });

/** What the symbols of the maps mean. */
export function IsolationLegend({ alerts = false }: { alerts?: boolean }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: AMBER }} /><b>{tr("anomalie plantée (losanges)", "planted anomaly (diamonds)")}</b></span>
      <span><i style={{ background: SKY }} /><b>{tr("point ordinaire (ronds)", "ordinary point (circles)")}</b></span>
      <span><b>{tr("fond : plus il est ambré, plus le score est haut", "background: the more amber, the higher the score")}</b></span>
      {alerts && <span><i style={{ background: CORAL }} /><b>{tr("cerclé : une alerte", "circled: an alert")}</b></span>}
    </div>
  );
}

/** The cuts of one tree on the points it was grown on, and the cell in which the chosen point ends up alone. */
export function CutsMap({ run, tree, selected }: { run: IsoRun; tree: number; selected: number }): JSX.Element {
  const grown = run.forest.trees[tree - 1];
  const seen = useMemo(() => {
    const flags = run.rows.map(() => 0);
    for (const i of run.forest.samples[tree - 1]) flags[i] = 1;
    return flags;
  }, [run, tree]);
  const box = leafBox(grown, run.rows[selected].x);
  return (
    <FeaturePlane bare label={tr(`Arbre numéro ${tree}`, `Tree number ${tree}`)} rows={run.rows} drawn={seen} selected={selected}
      background={(
        <g shapeRendering="crispEdges">
          <rect x={fx(box.x[0])} y={fy(box.y[1])} width={fx(box.x[1]) - fx(box.x[0])} height={fy(box.y[0]) - fy(box.y[1])} fill={AMBER} fillOpacity={0.22} />
          {segments(grown).map((s, i) => s.feature === 0
            ? <line key={i} x1={fx(s.at)} x2={fx(s.at)} y1={fy(s.from)} y2={fy(s.to)} stroke={TEXT} strokeOpacity={0.5} strokeWidth={1.4} />
            : <line key={i} x1={fx(s.from)} x2={fx(s.to)} y1={fy(s.at)} y2={fy(s.at)} stroke={TEXT} strokeOpacity={0.5} strokeWidth={1.4} />)}
        </g>
      )} />
  );
}

/** The average score of the first `size` trees over the plane, with the alerts circled. */
export function ScoreMap({ run, maps, size, selected, flags, bare = true, label }: {
  run: IsoRun; maps: number[][]; size: number; selected?: number | null; flags?: boolean[]; bare?: boolean; label?: string;
}): JSX.Element {
  const values = useMemo(() => scoreMap(maps, size, run.forest.subsample), [maps, size, run]);
  return (
    <FeaturePlane bare={bare} label={label ?? tr("Score moyen des arbres", "Average score of the trees")} rows={run.rows} selected={selected ?? null} background={<HeatCells values={values} paint={paint} />}>
      {flags?.map((on, i) => on && <circle key={i} cx={fx(run.rows[i].x[0])} cy={fy(run.rows[i].x[1])} r={13} fill="none" stroke={CORAL} strokeWidth={2.5} />)}
    </FeaturePlane>
  );
}

/** Tree number `size`, with the cell of the chosen point, beside the average score of the first `size` trees. */
export function IsolationPair({ run, size, spot }: { run: IsoRun; size: number; spot: Spot }): JSX.Element {
  const maps = usePathMaps(run);
  const selected = spotRow(spot);
  return (
    <>
      <div className="duo">
        <figure>
          <figcaption>{tr(`Arbre n° ${size}, ses coupes`, `Tree no. ${size}, its cuts`)}</figcaption>
          <CutsMap run={run} tree={size} selected={selected} />
        </figure>
        <figure>
          <figcaption>{tr(`Score moyen de ${size} arbre${size > 1 ? "s" : ""}`, `Average score of ${size} ${size > 1 ? "trees" : "tree"}`)}</figcaption>
          <ScoreMap run={run} maps={maps} size={size} selected={selected} />
        </figure>
      </div>
      <div className="legend">
        <span><b>{tr("à gauche, creux : point que cet arbre n’a pas vu ; zone ambrée : où le point choisi finit seul", "on the left, hollow: a point this tree did not see; amber zone: where the chosen point ends up alone")}</b></span>
      </div>
      <IsolationLegend />
    </>
  );
}

/** The ranking quality (AUC) as trees are added, one line. */
export function TreesCurve({ run, size }: { run: IsoRun; size: number }): JSX.Element {
  const xs = run.history.map((_, i) => i + 1);
  return (
    <>
      <Curves xs={xs} xName={tr("nombre d’arbres", "number of trees")} label={tr("AUC du classement des scores selon le nombre d’arbres", "AUC of the score ranking by number of trees")}
        zero={false} format={(v) => fixed(v, 2)} selected={size} lines={[{ name: "AUC", color: AMBER, values: run.history }]} />
      <div className="legend"><span><b>{tr("AUC : la probabilité qu’une anomalie ait un score plus haut qu’un point ordinaire (1 = classement parfait)", "AUC: the probability that an anomaly scores higher than an ordinary point (1 = perfect ranking)")}</b></span></div>
    </>
  );
}

/** The map of a challenge, with the alerts of its rule circled. */
export function Challenged({ challenge, knobs }: { challenge: IsoChallenge; knobs: IsoKnobs }): JSX.Element {
  const run = isoRun(setupOf(challenge.id, knobs));
  const maps = usePathMaps(run);
  if (challenge.id === "few") return <><ScoreMap run={run} maps={maps} size={knobs.trees} flags={topFlags(run)} /><IsolationLegend alerts /></>;
  const flags = challenge.id === "alerts" ? flagsOf(knobs.rule as Rule, run.scores) : topFlags(run);
  return <><ScoreMap run={run} maps={maps} size={TREES} flags={flags} /><IsolationLegend alerts /></>;
}

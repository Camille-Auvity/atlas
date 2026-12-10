import { Fragment, type JSX } from "react";
import { Curves } from "../../components/lab/Curves";
import { FeaturePlane } from "../../components/lab/FeaturePlane";
import { fx, fy } from "../../components/lab/featureView";
import { HeatCells } from "../../components/lab/HeatCells";
import { legendKeys } from "../../components/lab/patterns";
import type { SvgHandlers } from "../../components/lab/Plot";
import { VoteGrid } from "../../components/lab/VoteGrid";
import { AMBER, CORAL, MINT, SKY } from "../../components/lab/view";
import { COLUMN_NAMES, forestRun, forestWeights, type ForestChallenge, type ForestKnobs } from "../../lib/challenges/trees";
import { probabilityOf, type Forest, type Row } from "../../lib/demos/cart";
import { tr } from "../../lib/i18n";
import { useMaps } from "./maps";
import { percent, points, SIZES } from "./settings";

/** The importance of the four columns, two of them pure noise. */
export function Weights({ title, values, shown, scale }: { title: string; values: number[]; shown: (v: number) => string; scale: (v: number) => number }): JSX.Element {
  return (
    <>
      <h3>{title}</h3>
      <div className="weights">
        {COLUMN_NAMES.map((name, j) => (
          <Fragment key={name}>
            <span>{name}</span><span className="bar"><i style={{ width: `${scale(values[j]) * 100}%`, background: j < 2 ? SKY : CORAL }} /></span><output>{shown(values[j])}</output>
          </Fragment>
        ))}
      </div>
    </>
  );
}

/** The importance by impurity, or by permutation, scaled to fill the bars. */
export function Importance({ by, values }: { by: "impurity" | "permutation"; values: { impurity: number[]; permutation: number[] } }): JSX.Element {
  return by === "impurity"
    ? <Weights title={tr("Par impureté, mesurée sur l'entraînement", "By impurity, measured on the training set")} values={values.impurity} shown={(v) => percent(v, 0)} scale={(v) => v} />
    : <Weights title={tr("Par permutation, mesurée sur du neuf", "By permutation, measured on new data")} values={values.permutation} shown={points} scale={(v) => Math.max(0, v) / Math.max(...values.permutation, 0.01)} />;
}

/** What the symbols of the maps mean. */
export function PointsLegend({ drawn = false }: { drawn?: boolean }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: AMBER }} /><b>{tr("défaut (losanges)", "default (diamonds)")}</b></span>
      <span><i style={{ background: SKY }} /><b>{tr("remboursé (ronds)", "repaid (circles)")}</b></span>
      <span><i style={{ background: MINT }} /><b>{tr("vraie frontière (pointillés)", "true boundary (dashed)")}</b></span>
      {drawn && <span><b>{tr("à gauche, gros point : tiré plusieurs fois ; creux : jamais vu", "on the left, big dot: drawn several times; hollow: never seen")}</b></span>}
    </div>
  );
}

/** The true boundary: a dashed ellipse. */
export function Boundary(): JSX.Element {
  return <ellipse cx={fx(0.56)} cy={fy(0.46)} rx={fx(0.87) - fx(0.56)} ry={fy(0.15) - fy(0.46)} fill="none" stroke={MINT} strokeWidth={4} strokeDasharray="12 10" />;
}

/** Tree number `size`, on its draw, beside the average of the first `size` trees. */
export function TreeAndAverage({ rows, forest, maps, average, size, selected, handlers }: {
  rows: Row[]; forest: Forest; maps: number[][]; average: number[]; size: number; selected: number; handlers?: SvgHandlers;
}): JSX.Element {
  return (
    <>
      <div className="duo">
        <figure>
          <figcaption>{tr(`Arbre n° ${size}, sur son tirage`, `Tree no. ${size}, on its draw`)}</figcaption>
          <FeaturePlane bare label={tr(`Arbre numéro ${size}`, `Tree number ${size}`)} rows={rows} drawn={forest.drawn[size - 1]} selected={selected} handlers={handlers}
            background={<HeatCells values={maps[size - 1]} />} />
        </figure>
        <figure>
          <figcaption>{tr(`La moyenne de ${size} arbre${size > 1 ? "s" : ""}`, `The average of ${size} ${size > 1 ? "trees" : "tree"}`)}</figcaption>
          <FeaturePlane bare label={tr("Moyenne des arbres", "Average of the trees")} rows={rows} selected={selected} handlers={handlers} background={<HeatCells values={average} />}>
            <Boundary />
          </FeaturePlane>
        </figure>
      </div>
      <PointsLegend drawn />
    </>
  );
}

/** The error of a forest by number of trees, and the same recipe without the draw of features, dashed. */
export function ErrorCurves({ history, rival, selected, tries, onSelect }: {
  history: { test: number; oob: number; training: number }[]; rival?: { test: number }[] | null; selected?: number; tries: number; onSelect?: (size: number) => void;
}): JSX.Element {
  const lines = [
    { name: "forest", color: CORAL, values: history.map((h) => h.test), dashed: false },
    ...(rival ? [{ name: "rival", color: SKY, values: rival.map((h) => h.test), dashed: true }] : []),
    { name: "oob", color: AMBER, values: history.map((h) => h.oob), dashed: false },
    { name: "training", color: MINT, values: history.map((h) => h.training), dashed: false },
  ];
  const keys = Object.fromEntries(lines.map((l, k) => [l.name, legendKeys(lines)[k]]));
  return (
    <>
      <Curves xs={SIZES} selected={selected} xName={tr("nombre d'arbres", "number of trees")} label={tr("Erreur selon le nombre d'arbres", "Error by number of trees")} format={(v) => percent(v, 0)} onSelect={onSelect}
        lines={lines} />
      <div className="legend">
        <span><i className={keys.forest} style={{ background: CORAL }} /><b>{tr(`sur du neuf, ${tries === 1 ? "forêt aléatoire" : "bagging"}`, `on new data, ${tries === 1 ? "random forest" : "bagging"}`)}</b></span>
        {rival && <span><i className={keys.rival} style={{ background: SKY }} /><b>{tr(`sur du neuf, ${tries === 1 ? "bagging" : "forêt aléatoire"} (pointillés)`, `on new data, ${tries === 1 ? "bagging" : "random forest"} (dashed)`)}</b></span>}
        <span><i className={keys.oob} style={{ background: AMBER }} /><b>{tr("hors du sac", "out of bag")}</b></span>
        <span><i className={keys.training} style={{ background: MINT }} /><b>{tr("entraînement", "training")}</b></span>
      </div>
    </>
  );
}

/** One square per tree for the followed point, hollow when the tree never drew it. */
export function Votes({ forest, rows, chosen, size, voted, onSelect }: {
  forest: Forest; rows: Row[]; chosen: number; size: number; voted: number; onSelect: (size: number) => void;
}): JSX.Element {
  return (
    <>
      <h3>{tr(`Le vote pour le point entouré : ${percent(voted, 0)} de défaut`, `The vote for the circled point: ${percent(voted, 0)} default`)}</h3>
      <p className="muted small-text">{tr("Un carré par arbre, creux s'il n'a jamais vu ce point. Cliquez un carré pour afficher son arbre.", "One square per tree, hollow if it never saw this point. Click a square to show its tree.")}</p>
      <VoteGrid size={size} onSelect={onSelect}
        votes={forest.trees.map((tree, b) => ({ p: probabilityOf(tree, rows[chosen].x), unseen: forest.drawn[b][chosen] === 0 }))} />
    </>
  );
}

/** The chart of a challenge: the average of the forest's trees, the errors by size, or the importance of the columns. */
export function Challenged({ challenge, knobs }: { challenge: ForestChallenge; knobs: ForestKnobs }): JSX.Element {
  const run = forestRun(challenge.id === "bagging" ? knobs.tries : 1);
  const { average } = useMaps(run.forest, knobs.size);
  if (challenge.id === "train") {
    const lines = [
      { name: "test", color: CORAL, values: run.history.map((h) => h.test), dashed: false },
      { name: "oob", color: AMBER, values: run.history.map((h) => h.oob), dashed: knobs.score !== "oob" },
      { name: "training", color: MINT, values: run.history.map((h) => h.training), dashed: knobs.score !== "training" },
    ];
    const keys = legendKeys(lines);
    return (
      <>
        <Curves xs={SIZES} xName={tr("nombre d'arbres", "number of trees")} label={tr("Erreur selon le nombre d'arbres", "Error by number of trees")} format={(v) => percent(v, 0)}
          lines={lines} />
        <div className="legend">
          <span><i className={keys[0]} style={{ background: CORAL }} /><b>{tr("sur du neuf", "on new data")}</b></span>
          <span><i className={keys[1]} style={{ background: AMBER }} /><b>{tr("hors du sac", "out of bag")}</b></span>
          <span><i className={keys[2]} style={{ background: MINT }} /><b>{tr("entraînement", "training")}</b></span>
        </div>
      </>
    );
  }
  if (challenge.id === "importance") return <Importance by={knobs.importance} values={forestWeights()} />;
  return (
    <>
      <FeaturePlane label={tr(`Moyenne de ${knobs.size} arbres`, `Average of ${knobs.size} ${knobs.size === 1 ? "tree" : "trees"}`)} rows={run.rows} background={<HeatCells values={average} />}>
        <Boundary />
      </FeaturePlane>
      <PointsLegend />
    </>
  );
}


import type { JSX } from "react";
import { Curves } from "../../components/lab/Curves";
import { FeaturePlane } from "../../components/lab/FeaturePlane";
import { HeatCells } from "../../components/lab/HeatCells";
import { legendKeys } from "../../components/lab/patterns";
import { CORAL, MINT, SKY } from "../../components/lab/view";
import { EXTRA, extraRun, setupOf, type ExtraChallenge, type ExtraKnobs, type ExtraRun, type Recipe } from "../../lib/challenges/extra";
import { tr } from "../../lib/i18n";
import { Boundary, PointsLegend } from "../forest/views";
import { useMaps } from "../forest/maps";
import { percent, SIZES } from "./settings";

/** Tree number `size` and the average of the first `size` trees, side by side, on the clients without the columns of chance. */
export function TreePair({ run, size }: { run: ExtraRun; size: number }): JSX.Element {
  const { maps, average } = useMaps(run.forest, size);
  return (
    <>
      <div className="duo">
        <figure>
          <figcaption>{tr(`Arbre n° ${size}`, `Tree no. ${size}`)}</figcaption>
          <FeaturePlane bare label={tr(`Arbre numéro ${size}`, `Tree number ${size}`)} rows={run.rows} background={<HeatCells values={maps[size - 1]} />} />
        </figure>
        <figure>
          <figcaption>{tr(`La moyenne de ${size} arbre${size > 1 ? "s" : ""}`, `The average of ${size} ${size > 1 ? "trees" : "tree"}`)}</figcaption>
          <FeaturePlane bare label={tr("Moyenne des arbres", "Average of the trees")} rows={run.rows} background={<HeatCells values={average} />}><Boundary /></FeaturePlane>
        </figure>
      </div>
      <PointsLegend />
    </>
  );
}

/** What the lines of the error charts are. */
type Series = { name: string; color: string; run: ExtraRun; label: string; dashed?: boolean };

/** The error on new clients by number of trees, one line per run; the first is solid. */
export function ErrorLines({ series }: { series: Series[] }): JSX.Element {
  const lines = series.map((s) => ({ name: s.name, color: s.color, values: s.run.history, dashed: s.dashed ?? false }));
  const keys = legendKeys(lines);
  return (
    <>
      <Curves xs={SIZES} xName={tr("nombre d’arbres", "number of trees")} label={tr("Erreur selon le nombre d’arbres", "Error by number of trees")} format={(v) => percent(v, 0)} lines={lines} />
      <div className="legend">
        {series.map((s, k) => <span key={s.name}><i className={keys[k]} style={{ background: s.color }} /><b>{s.label}</b></span>)}
      </div>
    </>
  );
}

const named = (recipe: Recipe) => (recipe === "extra" ? tr("extra-trees", "extra-trees") : tr("forêt aléatoire", "random forest"));

/** The two recipes with the same settings, on new clients. */
export function RecipeLines({ tries, minLeaf, noise }: { tries: number; minLeaf: number; noise: boolean }): JSX.Element {
  const extra = extraRun({ recipe: "extra", tries, minLeaf, noise });
  const forest = extraRun({ recipe: "forest", tries, minLeaf, noise });
  return <ErrorLines series={[{ name: "extra", color: CORAL, run: extra, label: named("extra") }, { name: "forest", color: SKY, run: forest, label: `${named("forest")} ${tr("(pointillés)", "(dashed)")}`, dashed: true }]} />;
}

/** The chart of a challenge: the average map of the forest, or the error with and without the columns of chance. */
export function Challenged({ challenge, knobs }: { challenge: ExtraChallenge; knobs: ExtraKnobs }): JSX.Element {
  if (challenge.id === "noise") {
    const noisy = extraRun(setupOf("noise", knobs));
    const clean = extraRun({ ...knobs, noise: false });
    return <ErrorLines series={[
      { name: "noisy", color: CORAL, run: noisy, label: tr("avec deux colonnes de hasard", "with two random columns") },
      { name: "clean", color: MINT, run: clean, label: tr("sans colonnes de hasard (pointillés)", "without random columns (dashed)"), dashed: true },
    ]} />;
  }
  return <TreePair run={extraRun(setupOf(challenge.id, knobs))} size={EXTRA.size} />;
}

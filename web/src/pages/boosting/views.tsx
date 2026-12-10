import type { JSX } from "react";
import { FitChart, ResidualChart, VoteChart } from "../../components/lab/boostCharts";
import { Curves } from "../../components/lab/Curves";
import { AMBER, CORAL, MINT, SKY, TEXT } from "../../components/lab/view";
import { type BoostChallenge, type BoostKnobs, boostRun, CURVE, type VoteRun } from "../../lib/challenges/boosting";
import { type Boosted, predictAt, treeValue, vote } from "../../lib/demos/boosting";
import { tr } from "../../lib/i18n";


export function CurveLegend({ residuals = false }: { residuals?: boolean }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: SKY }} /><b>{residuals ? tr("les points, puis ce qui leur reste", "the points, then what is left of them") : tr("les points d’entraînement", "the training points")}</b></span>
      <span><i style={{ background: CORAL }} /><b>{tr("la somme des arbres", "the sum of the trees")}</b></span>
      <span><i style={{ background: MINT }} /><b>{tr("la vraie relation (pointillés)", "the true relationship (dashed)")}</b></span>
      {residuals && <span><i style={{ background: AMBER }} /><b>{tr("le prochain arbre, rétréci par η", "the next tree, shrunk by η")}</b></span>}
    </div>
  );
}

export function VoteLegend({ stump = true }: { stump?: boolean }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: CORAL }} /><b>{tr("classe « dedans »", "class “inside”")}</b></span>
      <span><i style={{ background: SKY }} /><b>{tr("classe « dehors »", "class “outside”")}</b></span>
      <span><i style={{ background: MINT }} /><b>{tr("la vraie frontière (pointillés)", "the true boundary (dashed)")}</b></span>
      {stump && <span><i style={{ background: AMBER }} /><b>{tr("la dernière souche ajoutée", "the last stump added")}</b></span>}
      <span><i style={{ background: TEXT }} /><b>{tr("un point plus gros pèse plus", "a bigger point weighs more")}</b></span>
    </div>
  );
}

/** The sum of the first `added` trees, and below it what is left to explain with the tree that comes next. */
export function Residuals({ model, added, eta }: { model: Boosted; added: number; eta: number }): JSX.Element {
  const left = CURVE.train.map((p) => ({ x: p.x, r: p.y - predictAt(model, p.x, added) }));
  const following = model.trees[added];
  return (
    <>
      <FitChart points={CURVE.train} predict={(x) => predictAt(model, x, added)} />
      <p className="muted small-text">{tr("En dessous : ce qui reste à expliquer en chaque point, et le prochain arbre.", "Below: what is left to explain at each point, and the next tree.")}</p>
      <ResidualChart points={left} next={(x) => eta * treeValue(following, x)} />
      <CurveLegend residuals />
    </>
  );
}

/** The error on the training points and on new ones, by number of trees. */
export function ErrorByTrees({ errors, selected, onSelect }: { errors: { train: number; test: number }[]; selected: number; onSelect?: (count: number) => void }): JSX.Element {
  const xs = errors.map((_, i) => i);
  return (
    <>
      <Curves xs={xs} selected={selected} xName={tr("nombre d’arbres", "number of trees")} label={tr("Erreur selon le nombre d’arbres", "Error by number of trees")} format={(v) => v.toFixed(2).replace(".", tr(",", "."))} onSelect={onSelect}
        lines={[
          { name: "train", color: MINT, values: errors.map((e) => e.train) },
          { name: "test", color: CORAL, values: errors.map((e) => e.test) },
        ]} />
      <div className="legend">
        <span><i style={{ background: MINT }} /><b>{tr("sur l’entraînement", "on the training points")}</b></span>
        <span><i className="dashed" style={{ background: CORAL }} /><b>{tr("sur de nouveaux points", "on new points")}</b></span>
      </div>
    </>
  );
}

/** The sum of the trees after the touch-up of λ and γ. */
export function Retouched({ model }: { model: Boosted }): JSX.Element {
  return (
    <>
      <FitChart points={CURVE.train} predict={(x) => predictAt(model, x)} />
      <CurveLegend />
    </>
  );
}

/** The chart of a challenge: the curve of its trees, or the vote of its stumps. */
export function Challenged({ challenge, knobs }: { challenge: BoostChallenge; knobs: BoostKnobs }): JSX.Element {
  const run = boostRun(challenge.id, knobs);
  if (run.kind === "curve") {
    return (
      <>
        <FitChart points={CURVE.train} predict={(x) => predictAt(run.model, x, run.count)} />
        <CurveLegend />
      </>
    );
  }
  const voting: VoteRun = run;
  return (
    <>
      <VoteChart rows={voting.rows} weights={voting.model.weights[voting.count]} says={(x) => vote(voting.model, x, voting.count)} stump={null} />
      <VoteLegend stump={false} />
    </>
  );
}


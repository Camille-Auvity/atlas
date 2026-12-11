import type { JSX } from "react";
import { FitChart, ResidualChart } from "../../components/lab/boostCharts";
import { Curves } from "../../components/lab/Curves";
import { legendKeys } from "../../components/lab/patterns";
import { AMBER, CORAL, MINT, SKY } from "../../components/lab/view";
import { lossRun, SPLIT, stepRun, stopped, WILD_DATA, type GradientChallenge, type GradientKnobs } from "../../lib/challenges/gradient";
import { predictAt, treeValue } from "../../lib/demos/boosting";
import type { Loss } from "../../lib/demos/gradient";
import { fixed } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { leftAfter } from "./maps";

export function CurveLegend({ gradient = false, wild = false }: { gradient?: boolean; wild?: boolean }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: SKY }} /><b>{gradient ? tr("les points, puis la pente de la perte en chacun", "the points, then the slope of the loss at each") : tr("les points d’entraînement", "the training points")}</b></span>
      {wild && <span><i style={{ background: AMBER }} /><b>{tr("les points poussés loin de la courbe", "the points pushed far from the curve")}</b></span>}
      <span><i style={{ background: CORAL }} /><b>{tr("la somme des arbres", "the sum of the trees")}</b></span>
      <span><i style={{ background: MINT }} /><b>{tr("la vraie relation (pointillés)", "the true relationship (dashed)")}</b></span>
      {gradient && <span><i style={{ background: AMBER }} /><b>{tr("le prochain arbre, rétréci par η", "the next tree, shrunk by η")}</b></span>}
    </div>
  );
}

/** The sum of `added` trees under a loss, and below it what the next tree is asked to learn. */
export function LossStage({ loss, wild, added, bare = false }: { loss: Loss; wild: boolean; added: number; bare?: boolean }): JSX.Element {
  const run = lossRun(loss, wild);
  const left = leftAfter(loss, wild, added);
  const following = run.model.trees[added];
  return (
    <>
      <FitChart points={run.train} wild={wild ? WILD_DATA.wild : []} low={wild ? -4 : -2} high={wild ? 5 : 2.5} predict={(x) => predictAt(run.model, x, added)} />
      {!bare && <p className="muted small-text">{tr("En dessous : la pente de la perte en chaque point, ce que le prochain arbre apprend.", "Below: the slope of the loss at each point, what the next tree learns.")}</p>}
      <ResidualChart points={left.map((p) => ({ x: p.x, r: p.g }))} low={wild ? -4 : -2} high={wild ? 4 : 2} next={(x) => (following ? run.model.eta * treeValue(following, x) : 0)} />
      <CurveLegend gradient wild={wild} />
    </>
  );
}

/** The error by number of trees for one step, on the training points, the validation points and new points. */
export function StepCurves({ eta, trees, onSelect, withTest = true }: { eta: number; trees: number; onSelect?: (count: number) => void; withTest?: boolean }): JSX.Element {
  const run = stepRun(eta);
  const lines = [
    { name: "train", color: MINT, values: run.train },
    { name: "validation", color: SKY, values: run.valid, dashed: true },
    ...(withTest ? [{ name: "test", color: CORAL, values: run.test }] : []),
  ];
  const keys = legendKeys(lines);
  return (
    <>
      <Curves xs={run.train.map((_, i) => i)} selected={trees} xName={tr("nombre d’arbres", "number of trees")} label={tr("Erreur selon le nombre d’arbres", "Error by number of trees")} format={(v) => fixed(v, 2)}
        marks={[{ x: run.best, text: tr("meilleur", "best") }]} onSelect={onSelect} lines={lines} />
      <div className="legend">
        <span><i className={keys[0]} style={{ background: MINT }} /><b>{tr("sur l’entraînement", "on the training points")}</b></span>
        <span><i className={keys[1]} style={{ background: SKY }} /><b>{tr("sur la validation (pointillés)", "on the validation points (dashed)")}</b></span>
        {withTest && <span><i className={keys[2]} style={{ background: CORAL }} /><b>{tr("sur de nouveaux points", "on new points")}</b></span>}
      </div>
    </>
  );
}

/** The fit of the first `trees` trees at one step, on the training points. */
export function StepFit({ eta, trees }: { eta: number; trees: number }): JSX.Element {
  const run = stepRun(eta);
  return (
    <>
      <FitChart points={SPLIT.train} predict={(x) => predictAt(run.model, x, trees)} />
      <CurveLegend />
    </>
  );
}

/** The chart of a challenge: the curve of its trees, with the error by number of trees where it matters. */
export function Challenged({ challenge, knobs }: { challenge: GradientChallenge; knobs: GradientKnobs }): JSX.Element {
  if (challenge.id === "outliers") return <LossStage loss={knobs.loss} wild added={99} bare />;
  if (challenge.id === "step") return <><StepFit eta={knobs.eta} trees={knobs.trees} /><StepCurves eta={knobs.eta} trees={knobs.trees} /></>;
  const kept = stopped(0.1, knobs.patience).kept;
  return <><StepFit eta={0.1} trees={kept} /><StepCurves eta={0.1} trees={kept} /></>;
}


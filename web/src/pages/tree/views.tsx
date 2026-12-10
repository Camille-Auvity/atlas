import type { JSX } from "react";
import { FeaturePlane } from "../../components/lab/FeaturePlane";
import { fx, fy, tint } from "../../components/lab/featureView";
import { AMBER, CORAL, MINT, SKY, TEXT } from "../../components/lab/view";
import { diagonalRule, firstQuestions, treeRun, type TreeChallenge, type TreeKnobs } from "../../lib/challenges/trees";
import { regions, type Tree } from "../../lib/demos/cart";
import { tr } from "../../lib/i18n";

/** The plane cut by a tree: one shaded rectangle per leaf, leaning to the majority of its observations. */
export const Boxes = ({ tree }: { tree: Tree }): JSX.Element => (
  <>
    {regions(tree).map((r, i) => (
      <rect key={i} x={fx(r.x0)} y={fy(r.y1)} width={fx(r.x1) - fx(r.x0)} height={fy(r.y0) - fy(r.y1)} {...tint(r.p)} stroke={TEXT} strokeOpacity={0.3} />
    ))}
  </>
);

/** What the two marks of the plane mean, and optionally the colour of the last cut. */
export const PlaneLegend = ({ last = false }: { last?: boolean }): JSX.Element => (
  <div className="legend">
    <span><i style={{ background: AMBER }} /><b>{tr("défaut (losanges)", "default (diamonds)")}</b></span>
    <span><i style={{ background: SKY }} /><b>{tr("remboursé (ronds)", "repaid (circles)")}</b></span>
    {last && <span><i style={{ background: CORAL }} /><b>{tr("dernière coupe", "last cut")}</b></span>}
  </div>
);

/** The legend of the error-by-depth chart. */
export const DepthLegend = (): JSX.Element => (
  <div className="legend">
    <span><i style={{ background: CORAL }} /><b>{tr("validation croisée, ± une erreur type", "cross-validation, ± one standard error")}</b></span>
    <span><i className="dotted" style={{ background: MINT }} /><b>{tr("entraînement", "training")}</b></span>
    <span><i className="dashed" style={{ background: AMBER }} /><b>{tr("test, pour juger seulement (pointillés)", "test, for judging only (dashed)")}</b></span>
  </div>
);

/** The first question of twenty trees, each grown on a resample of the same clients. */
export function Resampled({ n }: { n: number }): JSX.Element {
  const run = treeRun("sample", { depth: 15, minLeaf: 1, alpha: 0, n, logistic: false });
  return (
    <>
      <p className="hint">{tr("Chaque trait est la première question d’un arbre appris sur un rééchantillonnage des mêmes clients.", "Each line is the first question of a tree learned on a resample of the same clients.")}</p>
      <FeaturePlane label={tr("Première question de 20 arbres", "First question of 20 trees")} rows={run.rows.slice(0, n)} background={null}>
        {firstQuestions(n).map((q, i) => (q.feature === 0
          ? <line key={i} x1={fx(q.threshold)} x2={fx(q.threshold)} y1={fy(0)} y2={fy(1)} stroke={CORAL} strokeWidth={2} opacity={0.45} />
          : <line key={i} y1={fy(q.threshold)} y2={fy(q.threshold)} x1={fx(0)} x2={fx(1)} stroke={CORAL} strokeWidth={2} opacity={0.45} />))}
      </FeaturePlane>
    </>
  );
}

/** The diagonal data, with the staircase of a tree or the diagonal border of a logistic regression. */
export function Diagonal({ knobs }: { knobs: TreeKnobs }): JSX.Element {
  const run = treeRun("diagonal", knobs);
  const rule = knobs.logistic ? diagonalRule() : null;
  const cells = Array.from({ length: 20 * 20 }, (_, i) => [(i % 20) / 20, Math.floor(i / 20) / 20] as const);
  return (
    <>
      <FeaturePlane label={rule ? tr("Frontière de la régression logistique", "Boundary of the logistic regression") : tr("Découpage du plan par l'arbre", "The plane cut by the tree")} rows={run.rows}
        background={rule
          ? cells.map(([a, b], i) => <rect key={i} x={fx(a)} y={fy(b + 0.05)} width={fx(a + 0.05) - fx(a)} height={fy(b) - fy(b + 0.05)} {...tint(rule([a + 0.025, b + 0.025]))} />)
          : <Boxes tree={run.tree} />} />
      <PlaneLegend />
    </>
  );
}

/** The chart of a challenge: the plane cut by the tree, the first questions of many resamples, or a border drawn by a model. */
export function Challenged({ challenge, knobs }: { challenge: TreeChallenge; knobs: TreeKnobs }): JSX.Element {
  if (challenge.id === "sample") return <Resampled n={knobs.n} />;
  if (challenge.id === "diagonal") return <Diagonal knobs={knobs} />;
  const run = treeRun(challenge.id, knobs);
  return (
    <>
      <FeaturePlane label={tr("Découpage du plan par l'arbre", "The plane cut by the tree")} rows={run.rows} background={<Boxes tree={run.tree} />} />
      <PlaneLegend />
    </>
  );
}

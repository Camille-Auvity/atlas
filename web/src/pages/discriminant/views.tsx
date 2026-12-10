import { useMemo, type JSX } from "react";
import { DiscLegend, DiscMap } from "../../components/lab/discriminantCharts";
import { modelOf, rowsOf, type DiscChallenge, type DiscKnobs } from "../../lib/challenges/discriminant";
import type { Row } from "../../lib/demos/cart";
import { centroidField, type Model } from "../../lib/demos/discriminant";
import { tr } from "../../lib/i18n";

/** A model on its training points: the map, with the nearest-centre rule dotted when asked, and its legend. */
export function Mapped({ rows, model, nearest = false, clouds = true, levels, label }: { rows: Row[]; model: Model; nearest?: boolean; clouds?: boolean; levels?: number[]; label?: string }): JSX.Element {
  const rival = useMemo(() => (nearest ? centroidField(model.means) : undefined), [nearest, model]);
  const drawn = useMemo<[{ mean: Model["means"][0]; cov: Model["covs"][0] }, { mean: Model["means"][1]; cov: Model["covs"][1] }]>(
    () => [{ mean: model.means[0], cov: model.covs[0] }, { mean: model.means[1], cov: model.covs[1] }], [model]);
  return (
    <>
      <DiscMap field={model.field} rows={rows} clouds={clouds ? drawn : undefined} levels={levels} rival={rival} label={label ?? tr("Les points d’entraînement, les nuages estimés et la frontière", "The training points, the estimated clouds and the boundary")} />
      <DiscLegend clouds={clouds} rival={nearest ? tr("la règle du centre le plus proche", "the nearest-centre rule") : undefined} />
    </>
  );
}

/** The chart of a challenge: the training points and the model as the knobs leave them. */
export function Challenged({ challenge, knobs }: { challenge: DiscChallenge; knobs: DiscKnobs }): JSX.Element {
  const model = useMemo(() => modelOf(challenge.id, knobs), [challenge.id, knobs]);
  return <Mapped rows={rowsOf(challenge.id, knobs)} model={model} />;
}

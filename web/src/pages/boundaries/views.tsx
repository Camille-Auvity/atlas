import type { JSX } from "react";
import { BoundaryLegend, BoundaryMap, PairMap } from "../../components/lab/boundaryCharts";
import { Choice, Slider } from "../../components/lab/Controls";
import type { BoundaryId, BoundaryKnobs } from "../../lib/challenges/boundaries";
import type { World } from "../../lib/demos/cart";
import { BEND_EDGE, CLIENTS, curved, fitted, LIMITS, MODELS, oneAnswer, stairs, unseen, type Model } from "../../lib/demos/boundaries";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { MODEL_NAMES } from "../../lib/readings";
import {
  AXES_OPTIONS, AXES_Q, COLLECT_OPTIONS, COLLECT_Q, CURVE_OPTIONS, CURVE_Q, DEPTH_Q, FIRST, LIMIT, MODEL, MODEL_OPTIONS, percent, SECOND, WORLD, WORLD_NAMES, WORLD_OPTIONS,
} from "./settings";

export function Worlds({ value, onChange }: { value: World; onChange: (next: World) => void }): JSX.Element {
  return <Choice question={WORLD} value={value} options={WORLD_OPTIONS} onChange={onChange} />;
}

export function Learner({ value, onChange, question = MODEL }: { value: Model; onChange: (next: Model) => void; question?: string }): JSX.Element {
  return <Choice question={question} value={value} options={MODEL_OPTIONS} onChange={onChange} />;
}

export function Pair({ first, second, onFirst, onSecond }: { first: Model; second: Model; onFirst: (next: Model) => void; onSecond: (next: Model) => void }): JSX.Element {
  return (
    <>
      <Learner question={FIRST} value={first} onChange={onFirst} />
      <Learner question={SECOND} value={second} onChange={onSecond} />
    </>
  );
}

export function Reach({ at, onChange }: { at: number; onChange: (next: number) => void }): JSX.Element {
  const limit = LIMITS[at];
  return <Slider question={LIMIT} value={at} output={limit < 1 ? `x₁ = ${num(limit, 1)}` : tr("partout", "everywhere")} min={0} max={LIMITS.length - 1} ends={[tr(`jusqu’à ${num(LIMITS[0], 1)}`, `up to ${num(LIMITS[0], 1)}`), tr("partout", "everywhere")]} onChange={onChange} />;
}

export function Columns({ value, onChange }: { value: BoundaryKnobs["columns"]; onChange: (next: BoundaryKnobs["columns"]) => void }): JSX.Element {
  return <Choice question={CURVE_Q} value={value} options={CURVE_OPTIONS} onChange={onChange} />;
}

export function Steps({ depth, axes, onDepth, onAxes }: { depth: number; axes: BoundaryKnobs["axes"]; onDepth: (next: number) => void; onAxes: (next: BoundaryKnobs["axes"]) => void }): JSX.Element {
  return (
    <>
      <Slider question={DEPTH_Q} value={depth} min={1} max={8} ends={[tr("une", "one"), tr("huit", "eight")]} onChange={onDepth} />
      <Choice question={AXES_Q} value={axes} options={AXES_OPTIONS} onChange={onAxes} />
    </>
  );
}

export function Collected({ model, collected, onModel, onCollected }: { model: Model; collected: number; onModel: (next: Model) => void; onCollected: (next: number) => void }): JSX.Element {
  return (
    <>
      <Learner value={model} onChange={onModel} />
      <Choice question={COLLECT_Q} value={collected} options={COLLECT_OPTIONS} onChange={onCollected} />
    </>
  );
}

/** One model on the clients, with the six of them side by side underneath. */
export function Shape({ world, model }: { world: World; model: Model }): JSX.Element {
  const run = fitted(world, model);
  return (
    <>
      <p className="hint">{tr(<>La vraie règle dessine {WORLD_NAMES[world]}, avec du hasard en plus. La couleur du fond est la réponse du modèle.</>, <>The true rule draws {WORLD_NAMES[world]}, with some randomness on top. The background color is the model’s answer.</>)}</p>
      <BoundaryMap field={run.field} rows={run.rows} label={tr(`Les ${CLIENTS} clients d’entraînement et la frontière : ${MODEL_NAMES[model]}`, `The ${CLIENTS} training clients and the boundary: ${MODEL_NAMES[model]}`)} />
      <BoundaryLegend />
      <div className="boundary-six" role="group" aria-label={tr("Les six modèles sur les mêmes clients", "The six models on the same clients")}>
        {MODELS.map((m) => (
          <figure key={m} className={m === model ? "on" : undefined}>
            <BoundaryMap small field={fitted(world, m).field} rows={run.rows} label={tr(`La frontière : ${MODEL_NAMES[m]}`, `The boundary: ${MODEL_NAMES[m]}`)} />
            <figcaption>{MODEL_NAMES[m]} · {percent(fitted(world, m).error)}{oneAnswer(fitted(world, m).field) ? tr(" · aucune frontière", " · no boundary") : ""}</figcaption>
          </figure>
        ))}
      </div>
    </>
  );
}

/** Where two models answer alike, and where they differ. */
export function Side({ world, first, second }: { world: World; first: Model; second: Model }): JSX.Element {
  return <PairMap first={fitted(world, first).field} second={fitted(world, second).field} rows={fitted(world, first).rows} names={[MODEL_NAMES[first], MODEL_NAMES[second]]} />;
}

/** A model whose clients stop before the right edge of the square. */
export function Far({ world, model, limit }: { world: World; model: Model; limit: number }): JSX.Element {
  const run = fitted(world, model, limit);
  return (
    <>
      <p className="hint">{limit < 1 ? tr("À droite du trait, aucun client d’entraînement : le modèle répond quand même.", "To the right of the line, no training client: the model answers anyway.") : tr("Les clients d’entraînement couvrent tout le carré.", "The training clients cover the whole square.")}</p>
      <BoundaryMap field={run.field} rows={run.rows} label={tr(`Les ${CLIENTS} clients d’entraînement et la frontière : ${MODEL_NAMES[model]}`, `The ${CLIENTS} training clients and the boundary: ${MODEL_NAMES[model]}`)}
        edge={limit < 1 ? { at: limit, name: tr("personne ici", "nobody here") } : undefined} />
      <BoundaryLegend zone={limit < 1 ? tr("limite des clients d’entraînement", "edge of the training clients") : undefined} />
    </>
  );
}

/** The chart of a model to repair, one of the three that break. */
export function Challenged({ id, knobs }: { id: BoundaryId; knobs: BoundaryKnobs }): JSX.Element {
  const found = id === "curve" ? curved(knobs.columns) : id === "stairs" ? stairs(knobs.axes, knobs.depth) : unseen(knobs.model, knobs.collected);
  const name = id === "curve" ? tr("régression logistique", "logistic regression") : id === "stairs" ? tr("arbre", "tree") : MODEL_NAMES[knobs.model];
  return (
    <>
      <BoundaryMap field={found.field} rows={found.rows} label={tr(`${found.rows.length} clients et la frontière : ${name}`, `${found.rows.length} clients and the boundary: ${name}`)}
        edge={id === "unseen" ? { at: BEND_EDGE, name: tr("zone nouvelle", "new zone") } : undefined} />
      <BoundaryLegend zone={id === "unseen" ? tr("début de la zone nouvelle", "start of the new zone") : undefined} />
    </>
  );
}

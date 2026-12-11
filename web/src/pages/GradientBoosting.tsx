import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { GRADIENT_CHALLENGES, lossRun, stepRun, stopped } from "../lib/challenges/gradient";
import { leavesOf } from "../lib/demos/boosting";
import type { Loss } from "../lib/demos/gradient";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { lossReading, shrinkReading, stopReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { GradientLesson } from "./gradient/Lesson";
import { GradientMemo } from "./gradient/Memo";
import {
  ADDED_Q, ASK, ETA_OPTIONS, ETA_Q, LOSS_OPTIONS, LOSS_Q, LOSS_TREES, MOST_TREES, PARTS, PATIENCE_OPTIONS, PATIENCE_Q, STEP_ETA, TREES_Q, WILD_OPTIONS, WILD_Q, type Part,
} from "./gradient/settings";
import { Challenged, LossStage, StepCurves, StepFit } from "./gradient/views";

export default function GradientBoosting(): JSX.Element {
  useDocumentTitle(tr("Atlas — Gradient boosting", "Atlas — Gradient boosting"));

  const [part, setPart] = useState<Part>("loss");
  const [loss, setLoss] = useState<Loss>("squared");
  const [wild, setWild] = useState(true);
  const [added, setAdded] = useState(LOSS_TREES);
  const [eta, setEta] = useState(STEP_ETA);
  const [trees, setTrees] = useState(MOST_TREES);
  const [eta3, setEta3] = useState(STEP_ETA);
  const [patience, setPatience] = useState(0);
  const [broken, setBroken] = useState(() => untouched(GRADIENT_CHALLENGES));

  const lossed = lossRun(loss, wild);
  const clean = lossRun(loss, false);
  const stepped = stepRun(eta);
  const stop = stopped(eta3, patience);
  const reset = () => {
    setLoss("squared");
    setWild(true);
    setAdded(LOSS_TREES);
    setEta(STEP_ETA);
    setTrees(MOST_TREES);
    setEta3(STEP_ETA);
    setPatience(0);
  };
  const more = (
    <details className="more">
      <summary>{tr("Un autre réglage", "More settings")}</summary>
      <div className="control-block row"><button type="button" className="btn small" onClick={reset}>{tr("Réinitialiser", "Reset")}</button></div>
    </details>
  );

  return (
    <FicheLayers to="/gradient-boosting" title="Gradient boosting" minutes={14}
      lead={tr("Le boosting vu comme une descente de gradient : chaque arbre est ajusté à l’opposé de la pente de la perte. Changer de perte change ce qu’il apprend ; le pas, le nombre d’arbres et l’arrêt anticipé règlent le reste.",
        "Boosting seen as a gradient descent: each tree is fitted to the opposite of the slope of the loss. Changing the loss changes what it learns; the step, the number of trees and early stopping set the rest.")}
      goals={[
        tr("voir qu’un arbre apprend la pente de la perte, et que ce n’est le reste que pour la perte au carré ;", "see that a tree learns the slope of the loss, and that it is the residual only for the squared loss;"),
        tr("protéger un modèle des valeurs aberrantes en changeant de perte ;", "protect a model against wild values by changing the loss;"),
        tr("régler le pas, le nombre d’arbres et l’arrêt anticipé sur des points de validation.", "set the step, the number of trees and early stopping on validation points."),
      ]}
      needs={[{ to: "/boosting", name: tr("Boosting", "Boosting") }, { to: "/fonctions-de-perte", name: tr("Fonctions de perte", "Loss functions") }]}
      lesson={(go) => <GradientLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
          result={part === "loss" ? (
            <ResultCard headline={[tr("Distance à la vraie courbe", "Distance to the true curve"), num(lossed.distance[added], 3)]}
              reading={lossReading({ loss, wild, distance: lossed.distance[added], clean: clean.distance[added] })}
              figures={[
                [tr("Sans points aberrants", "Without wild points"), num(clean.distance[added], 3)],
                [tr("Arbres ajoutés", "Trees added"), String(added)],
                [tr("Feuilles gardées", "Leaves kept"), String(lossed.model.trees.slice(0, added).reduce((t, tree) => t + leavesOf(tree), 0))],
              ]} />
          ) : part === "step" ? (
            <ResultCard headline={[tr("Erreur sur de nouveaux points", "Error on new points"), num(stepped.test[trees], 3)]}
              reading={shrinkReading({ eta, trees, best: stepped.best, error: stepped.test[trees], lowest: stepped.test[stepped.best] })}
              figures={[
                [tr("Sur l’entraînement", "On training"), num(stepped.train[trees], 3)],
                [tr("Erreur de validation", "Validation error"), num(stepped.valid[trees], 3)],
                [tr("Meilleur nombre d’arbres", "Best number of trees"), String(stepped.best)],
                [tr("Pas × arbres", "Step × trees"), num(eta * trees, 1)],
              ]} />
          ) : (
            <ResultCard headline={[tr("Erreur sur de nouveaux points", "Error on new points"), num(stop.test, 3)]}
              reading={stopReading({ patience, kept: stop.kept, best: stop.run.best, test: stop.test, lowest: stop.run.test[stop.run.best] })}
              figures={[
                [tr("Arbres gardés", "Trees kept"), String(stop.kept)],
                [tr("Erreur de validation", "Validation error"), num(stop.valid, 3)],
                [tr("Meilleur point de validation", "Best validation point"), String(stop.run.best)],
                [tr("Erreur au meilleur point", "Error at the best point"), num(stop.run.test[stop.run.best], 3)],
              ]} />
          )}
          controls={part === "loss" ? (
            <>
              <Choice question={LOSS_Q} value={loss} options={LOSS_OPTIONS} onChange={setLoss} />
              <Choice question={WILD_Q} value={wild} options={WILD_OPTIONS} onChange={setWild} />
              <Slider question={ADDED_Q} value={added} output={String(added)} min={0} max={LOSS_TREES} step={1} ends={[tr("aucun", "none"), "99"]} onChange={setAdded} />
              {more}
            </>
          ) : part === "step" ? (
            <>
              <Choice question={ETA_Q} value={eta} options={ETA_OPTIONS} onChange={setEta} />
              <Slider question={TREES_Q} value={trees} output={String(trees)} min={0} max={MOST_TREES} step={1} ends={[tr("aucun", "none"), String(MOST_TREES)]} onChange={setTrees} />
              {more}
            </>
          ) : (
            <>
              <Choice question={ETA_Q} value={eta3} options={ETA_OPTIONS} onChange={setEta3} />
              <Choice question={PATIENCE_Q} value={patience} options={PATIENCE_OPTIONS} onChange={setPatience} />
              {more}
            </>
          )}>
          {part === "loss" ? <LossStage loss={loss} wild={wild} added={added} />
            : part === "step" ? <><StepFit eta={eta} trees={trees} /><StepCurves eta={eta} trees={trees} onSelect={setTrees} /></>
              : <><StepFit eta={eta3} trees={stop.kept} /><StepCurves eta={eta3} trees={stop.kept} /></>}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={GRADIENT_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("loss") && <Choice question={LOSS_Q} value={knobs.loss} options={LOSS_OPTIONS} onChange={(next) => set({ loss: next })} />}
              {challenge.offers.includes("eta") && <Choice question={ETA_Q} value={knobs.eta} options={ETA_OPTIONS} onChange={(next) => set({ eta: next })} />}
              {challenge.offers.includes("trees") && (
                <Slider question={TREES_Q} value={knobs.trees} output={String(knobs.trees)} min={0} max={MOST_TREES} step={1} ends={[tr("aucun", "none"), String(MOST_TREES)]} onChange={(next) => set({ trees: next })} />
              )}
              {challenge.offers.includes("patience") && <Choice question={PATIENCE_Q} value={knobs.patience} options={PATIENCE_OPTIONS} onChange={(next) => set({ patience: next })} />}
            </>
          )} />
      )}
      memo={() => <GradientMemo />} />
  );
}

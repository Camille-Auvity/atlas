import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice } from "../../components/lab/Controls";
import { dmath } from "../../lib/dmath";
import { lossName, lossRun, patienceName, stepRun, stopped } from "../../lib/challenges/gradient";
import type { Loss } from "../../lib/demos/gradient";
import { fixed, num, percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { ETA_OPTIONS, ETA_Q, LOSS_OPTIONS, LOSS_Q, PATIENCE_OPTIONS, PATIENCE_Q, STEP_ETA } from "./settings";
import { pullRatio } from "./maps";
import { Deeper } from "./Deeper";
import { LossStage, StepCurves } from "./views";

const nearest = (value: number, targets: number[]) => targets.indexOf(targets.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a)));
const nearestRatio = (value: number, targets: number[]) => nearest(dmath.log(value), targets.map((t) => dmath.log(t)));
const SHOWN = 20;
const END = 99;

/** The lesson of gradient boosting: a slope, a loss, a step, a brake. */
export function GradientLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [loss1, setLoss1] = useState<Loss>("squared");
  const [loss2, setLoss2] = useState<Loss>("squared");
  const [eta3, setEta3] = useState(0.3);
  const [patience4, setPatience4] = useState(0);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated points, not written down.
  const pull1 = pullRatio(loss1, SHOWN);
  const pullSquared = pullRatio("squared", SHOWN);
  const run2 = lossRun(loss2, true);
  const clean2 = lossRun(loss2, false);
  const squared = lossRun("squared", true).distance[END + 1];
  const absolute = lossRun("absolute", true).distance[END + 1];
  const fast = stepRun(0.3);
  const slow = stepRun(0.03);
  const run3 = stepRun(eta3);
  const run4 = stepRun(STEP_ETA);
  const never = stopped(STEP_ETA, 0);
  const stop4 = stopped(STEP_ETA, patience4);

  const right1 = nearestRatio(pullSquared.ratio, [1, 3, 10]);
  const right2 = nearestRatio(absolute / squared, [1, 0.5, 0.1]);
  const right3 = nearestRatio(slow.best / fast.best, [3, 10, 30]);
  const extra = never.test / run4.test[run4.best] - 1;
  const right4 = nearest(extra, [0, 0.15, 0.5]);

  const pair = (a: string, av: string, b: string, bv: string) => <div className="lesson-readout"><span>{a} <b>{av}</b></span><span>{b} <b>{bv}</b></span></div>;
  const readout = (active: number) => {
    if (active === 0) return pair(tr("pente au point le plus aberrant", "slope at the wildest point"), num(pull1.wild, 2), tr("pente d’un point typique", "slope of a typical point"), num(pull1.typical, 2));
    if (active === 1) return pair(tr("distance à la vraie courbe", "distance to the true curve"), num(run2.distance[END + 1], 3), tr("sans points aberrants", "without wild points"), num(clean2.distance[END + 1], 3));
    if (active === 2) return pair(tr("meilleur nombre d’arbres", "best number of trees"), String(run3.best), tr("erreur de validation", "validation error"), num(run3.valid[run3.best], 3));
    return pair(tr("arbres gardés", "trees kept"), String(stop4.kept), tr("erreur sur de nouveaux points", "error on new points"), num(stop4.test, 3));
  };
  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <LossStage loss={loss1} wild added={SHOWN} bare />}
      {active === 1 && <LossStage loss={loss2} wild added={END + 1} bare />}
      {active === 2 && <StepCurves eta={eta3} trees={run3.best} withTest={false} />}
      {active >= 3 && <StepCurves eta={STEP_ETA} trees={stop4.kept} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Le reste est une pente", "The residual is a slope")}
          keep={guessed.slope ? tr("chaque arbre est ajusté à l’opposé de la pente de la perte en chaque point, g = −∂L/∂F. Pour la perte au carré, c’est exactement le reste : un point lointain tire d’autant plus fort qu’il est loin.", "each tree is fitted to the opposite of the slope of the loss at each point, g = −∂L/∂F. For the squared loss, that is exactly the residual: a far point pulls harder the farther it is.") : undefined}>
          <p>{tr(`Voici ${lossRun("squared", true).train.length} points d’une courbe, dont quelques-uns (en ambre) sont poussés de 3 unités. Après ${SHOWN} arbres, chaque point dit au prochain arbre où il voudrait voir la courbe : c’est la pente de la perte en ce point.`,
            `Here are ${lossRun("squared", true).train.length} points of a curve, a few of which (in amber) are pushed away by 3 units. After ${SHOWN} trees, each point tells the next tree where it would like the curve to be: that is the slope of the loss at the point.`)}</p>
          <Quiz question={tr("Avec la perte au carré, le point le plus aberrant tire, comparé à un point typique…", "With the squared loss, the wildest point pulls, compared with a typical point…")}
            options={[tr("à peu près autant", "about as hard"), tr("environ 3 fois plus fort", "about 3 times harder"), tr("environ 10 fois plus fort", "about 10 times harder")]} right={right1}
            onAnswer={() => guess("slope")}
            why={tr(`${num(pullSquared.wild, 2)} contre ${num(pullSquared.typical, 2)}, soit ${num(pullSquared.ratio, 0)} fois : pour la perte au carré, la pente est le reste, qui croît avec l’écart.`, `${num(pullSquared.wild, 2)} against ${num(pullSquared.typical, 2)}, that is ${num(pullSquared.ratio, 0)} times: for the squared loss, the slope is the residual, which grows with the gap.`)} />
          <Do>
            <Choice question={LOSS_Q} value={loss1} options={LOSS_OPTIONS} onChange={setLoss1} />
          </Do>
          <See>{tr(`Perte ${lossName(loss1)} : le point le plus aberrant tire de ${num(pull1.wild, 2)}, un point typique de ${num(pull1.typical, 2)}.`, `${lossName(loss1)} loss: the wildest point pulls with ${num(pull1.wild, 2)}, a typical point with ${num(pull1.typical, 2)}.`)}</See>
        </Step>

        <Step title={tr("Changer de perte", "Changing the loss")}
          keep={guessed.loss ? tr("changer la perte change ce que chaque arbre apprend. La perte absolue donne à tout écart la même force (±1) et fixe les feuilles à des médianes : les points aberrants ne tirent presque rien. Celle de Huber est un carré près de la courbe, une droite au-delà de δ.", "changing the loss changes what each tree learns. The absolute loss gives every gap the same strength (±1) and sets the leaves to medians: wild points hardly pull at all. The Huber loss is a square near the curve and a line beyond δ.") : undefined}>
          <p>{tr(`Mêmes points, mêmes ${END + 1} arbres de 2 questions et même pas (η = 0,1) : seule la perte change. On mesure la distance à la vraie courbe, celle d’où viennent les points avant le bruit et le décalage.`,
            `Same points, same ${END + 1} trees of 2 questions and same step (η = 0.1): only the loss changes. We measure the distance to the true curve, the one the points come from before the noise and the shift.`)}</p>
          <Quiz question={tr("La perte absolue, comparée à la perte au carré, ramène la distance à la vraie courbe à…", "The absolute loss, compared with the squared loss, brings the distance to the true curve to…")}
            options={[tr("à peu près la même", "about the same"), tr("environ la moitié", "about half"), tr("environ dix fois moins", "about ten times less")]} right={right2}
            onAnswer={() => { guess("loss"); setLoss2("absolute"); }}
            why={tr(`${num(absolute, 3)} contre ${num(squared, 3)}, soit ${num(squared / absolute, 0)} fois moins.`, `${num(absolute, 3)} against ${num(squared, 3)}, that is ${num(squared / absolute, 0)} times less.`)} />
          <Do>
            <Choice question={LOSS_Q} value={loss2} options={LOSS_OPTIONS} onChange={setLoss2} />
          </Do>
          <See>{tr(`Perte ${lossName(loss2)} : distance ${num(run2.distance[END + 1], 3)} à la vraie courbe, contre ${num(clean2.distance[END + 1], 3)} sans points aberrants.`, `${lossName(loss2)} loss: distance ${num(run2.distance[END + 1], 3)} to the true curve, against ${num(clean2.distance[END + 1], 3)} without wild points.`)}</See>
        </Step>

        <Step title={tr("Un petit pas demande beaucoup d’arbres", "A small step needs many trees")}
          keep={guessed.step ? tr("diviser le pas par 10 demande à peu près 10 fois plus d’arbres : c’est le produit pas × arbres qui compte. Un petit pas, avec assez d’arbres, finit un peu plus bas qu’un grand, mais coûte plus de calcul.", "dividing the step by 10 takes about 10 times more trees: it is the product step × trees that counts. A small step, with enough trees, ends a little lower than a big one, but costs more computation.") : undefined}>
          <p>{tr("Chaque arbre n’apporte qu’une part η de sa correction. Les trois courbes montrent l’erreur sur les points d’entraînement, sur des points de validation, et sur de nouveaux points, selon le nombre d’arbres.", "Each tree only contributes a share η of its correction. The three curves show the error on the training points, on validation points, and on new points, by number of trees.")}</p>
          <Quiz question={tr("Passer d’un pas de 0,3 à un pas de 0,03 déplace le meilleur nombre d’arbres de…", "Going from a step of 0.3 to a step of 0.03 moves the best number of trees by…")}
            options={[tr("environ 3 fois plus", "about 3 times more"), tr("environ 10 fois plus", "about 10 times more"), tr("environ 30 fois plus", "about 30 times more")]} right={right3}
            onAnswer={() => { guess("step"); setEta3(0.03); }}
            why={tr(`${fast.best} arbres contre ${slow.best}, soit ${num(slow.best / fast.best, 0)} fois plus.`, `${fast.best} trees against ${slow.best}, that is ${num(slow.best / fast.best, 0)} times more.`)} />
          <Do>
            <Choice question={ETA_Q} value={eta3} options={ETA_OPTIONS} onChange={setEta3} />
          </Do>
          <See>{tr(`Avec η = ${num(eta3, 2)} : le meilleur point est à ${run3.best} arbres, erreur de validation ${num(run3.valid[run3.best], 3)}.`, `With η = ${num(eta3, 2)}: the best point is at ${run3.best} trees, validation error ${num(run3.valid[run3.best], 3)}.`)}</See>
        </Step>

        <Step title={tr("S’arrêter sur la validation", "Stopping on validation")}
          keep={guessed.stop ? tr("on règle le nombre d’arbres sur des points de validation, qu’on arrête de suivre quand ils n’ont plus progressé depuis un moment, et on juge le résultat sur de nouveaux points qui n’ont servi à rien. Attendre trop longtemps garde des arbres en trop.", "the number of trees is set on validation points, which we stop following once they have not improved for a while, and the result is judged on new points that were not used for anything. Waiting too long keeps too many trees.") : undefined}>
          <p>{tr(`Avec un pas de ${num(STEP_ETA, 1)}, la validation cesse de progresser vers ${run4.best} arbres. L’arrêt anticipé s’y arrête dès qu’elle n’a plus progressé depuis quelques arbres, et garde ceux ajoutés en attendant.`, `With a step of ${num(STEP_ETA, 1)}, validation stops improving around ${run4.best} trees. Early stopping stops as soon as it has not improved for a few trees, and keeps those added while waiting.`)}</p>
          <Quiz question={tr("Sans arrêt anticipé (300 arbres), l’erreur sur de nouveaux points dépasse celle du meilleur point de…", "With no early stopping (300 trees), the error on new points exceeds that of the best point by…")}
            options={[tr("presque rien", "next to nothing"), tr("environ 15 %", "about 15 %"), tr("environ 50 %", "about 50 %")]} right={right4}
            onAnswer={() => { guess("stop"); setPatience4(20); }}
            why={tr(`${num(never.test, 3)} contre ${num(run4.test[run4.best], 3)}, soit ${percentOf(extra, 0)} de plus.`, `${num(never.test, 3)} against ${num(run4.test[run4.best], 3)}, that is ${percentOf(extra, 0)} more.`)} />
          <Do>
            <Choice question={PATIENCE_Q} value={patience4} options={PATIENCE_OPTIONS} onChange={setPatience4} />
          </Do>
          <See>{tr(`${patienceName(patience4)[0].toUpperCase()}${patienceName(patience4).slice(1)} : ${stop4.kept} arbres gardés, erreur ${fixed(stop4.test, 3)} sur de nouveaux points.`, `${patienceName(patience4)[0].toUpperCase()}${patienceName(patience4).slice(1)}: ${stop4.kept} trees kept, error ${fixed(stop4.test, 3)} on new points.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Quelques valeurs de votre cible sont aberrantes et ne doivent pas être suivies. Quelle perte ?", "A few values of your target are wild and must not be followed. Which loss?"),
          options: [tr("Une perte qui borne le tirage d’un point lointain : l’absolue, ou celle de Huber", "A loss that bounds the pull of a far point: the absolute one, or Huber’s"), tr("La perte au carré : elle suit mieux les points", "The squared loss: it follows the points better")], right: 0,
          why: tr(`Distance à la vraie courbe : ${num(absolute, 2)} avec la perte absolue, ${num(squared, 2)} avec la perte au carré.`, `Distance to the true curve: ${num(absolute, 2)} with the absolute loss, ${num(squared, 2)} with the squared loss.`),
        },
        {
          question: tr("Vous divisez le pas par 10. Que faire du nombre d’arbres ?", "You divide the step by 10. What to do with the number of trees?"),
          options: [tr("Le multiplier par environ 10", "Multiply it by about 10"), tr("Le garder : le pas n’a rien à voir", "Keep it: the step has nothing to do with it")], right: 0,
          why: tr(`Le meilleur point passe de ${fast.best} à ${slow.best} arbres.`, `The best point goes from ${fast.best} to ${slow.best} trees.`),
        },
        {
          question: tr("L’erreur de validation remonte depuis 20 arbres, celle d’entraînement baisse encore. Que faire ?", "The validation error has been rising for 20 trees, the training error is still falling. What to do?"),
          options: [tr("Arrêter près du meilleur point de validation", "Stop near the best validation point"), tr("Continuer : l’entraînement progresse", "Carry on: training is improving")], right: 0,
          why: tr(`À 300 arbres, l’erreur sur de nouveaux points est ${percentOf(extra, 0)} plus haute qu’au meilleur point.`, `At 300 trees, the error on new points is ${percentOf(extra, 0)} higher than at the best point.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Chaque arbre est ajusté à l’opposé de la pente de la perte : c’est le reste pour la perte au carré, mais pas pour les autres.", "Each tree is fitted to the opposite of the slope of the loss: it is the residual for the squared loss, but not for the others.")}</li>
          <li>{tr("Une perte absolue ou de Huber borne le tirage d’un point lointain : elle protège des valeurs aberrantes là où la perte au carré les suit.", "An absolute or Huber loss bounds the pull of a far point: it protects against wild values where the squared loss follows them.")}</li>
          <li>{tr("Un pas dix fois plus petit demande environ dix fois plus d’arbres, pour finir un peu plus bas.", "A step ten times smaller takes about ten times more trees, to end a little lower.")}</li>
          <li>{tr("Le nombre d’arbres se règle sur des points de validation, avec un arrêt anticipé ; de nouveaux points jugent ensuite le résultat.", "The number of trees is set on validation points, with early stopping; new points then judge the result.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots, la formule en direct, et le calcul à la main", "The idea in words, the formula live, and the calculation by hand")}</summary>
          <Deeper />
        </details>
      </div>
    </>
  );
}

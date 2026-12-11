import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, MINT, SKY } from "../../components/lab/view";
import { lossRun } from "../../lib/challenges/gradient";
import { gradientOf, leafOf, lossOf, median } from "../../lib/demos/gradient";
import { predictAt } from "../../lib/demos/boosting";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";

const SHOWN = 20;
const run = lossRun("squared", true);
// The wildest point after 20 trees under the squared loss.
const left = run.train.map((p, i) => ({ i, y: p.y, f: predictAt(run.model, p.x, SHOWN) })).map((p) => ({ ...p, r: p.y - p.f }));
const wild = left.reduce((a, b) => (Math.abs(b.r) > Math.abs(a.r) ? b : a));

// Four values, one of them far from the others.
const YS = [1, 2, 3, 10];
const squaredBase = leafOf("squared", YS);
const absoluteBase = median(YS);

/** What lies beyond the lesson: the idea in plain words, the formula live, and the calculation redone by hand. */
export function Deeper(): JSX.Element {
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L’idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Le gradient boosting (Friedman, 2001) voit le boosting comme une descente de gradient, non pas sur des paramètres, mais sur la fonction elle-même. On part d’une réponse constante ; à chaque tour, on regarde, en chaque point, dans quel sens la perte baisserait si la prédiction montait ou descendait, et on ajuste un petit arbre à ces pentes.",
          "Gradient boosting (Friedman, 2001) sees boosting as a gradient descent, not on parameters but on the function itself. We start from a constant answer; at each round, we look, at each point, in which direction the loss would fall if the prediction went up or down, and fit a small tree to those slopes.")}</p>
        <p>{tr("Pour la perte au carré, la pente est le reste : c’est le boosting de la fiche précédente. Pour une autre perte, la recette ne change pas, seule la pente change. En classement avec la perte logistique, par exemple, la pente d’un point est y − p : l’écart entre son étiquette (0 ou 1) et la probabilité prédite. XGBoost va plus loin en utilisant aussi la courbure de la perte.",
          "For the squared loss, the slope is the residual: that is the boosting of the previous fiche. For another loss, the recipe does not change, only the slope does. In classification with the logistic loss, for example, the slope of a point is y − p: the gap between its label (0 or 1) and the predicted probability. XGBoost goes further by using the curvature of the loss too.")}</p>
        <p>{tr("Une fois les coupes d’un arbre trouvées sur les pentes, on recalcule la valeur de chaque feuille pour que la perte baisse le plus : la moyenne des restes pour la perte au carré, leur médiane pour la perte absolue. Reste à fixer le pas η, le nombre d’arbres, et un arrêt anticipé sur des points de validation.",
          "Once a tree’s cuts are found on the slopes, the value of each leaf is recomputed so that the loss falls as much as possible: the mean of the residuals for the squared loss, their median for the absolute loss. What remains is to set the step η, the number of trees, and an early stop on validation points.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <p className="muted small-text">{tr(`Le point le plus éloigné de la courbe après ${SHOWN} arbres, avec la perte au carré (x = ${num(run.train[wild.i].x, 2)}, y = ${num(wild.y, 2)}).`, `The point farthest from the curve after ${SHOWN} trees, under the squared loss (x = ${num(run.train[wild.i].x, 2)}, y = ${num(wild.y, 2)}).`)}</p>
        <div className="formula panel">
          <Term expr={<>r = y − F(x)</>} name={tr("le reste", "the residual")} value={num(wild.r, 2)} color={CORAL} />
          <span>,</span>
          <Term expr={<>g = −∂L/∂F</>} name={tr("pente, perte au carré", "slope, squared loss")} value={num(gradientOf("squared", wild.r), 2)} color={SKY} />
          <span>,</span>
          <Term expr={<>g</>} name={tr("pente, perte absolue", "slope, absolute loss")} value={num(gradientOf("absolute", wild.r), 2)} color={AMBER} />
          <span>,</span>
          <Term expr={<>L(r)</>} name={tr("perte au carré / absolue", "squared / absolute loss")} value={`${num(lossOf("squared", wild.r), 2)} / ${num(lossOf("absolute", wild.r), 2)}`} color={MINT} />
        </div>
        <p className="muted small-text">{tr("L’arbre suivant est ajusté aux pentes de tous les points : le point lointain y pèse autant que son reste, ou autant que n’importe quel autre point, selon la perte.", "The next tree is fitted to the slopes of all the points: the far point weighs as much as its residual, or as much as any other point, depending on the loss.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr(`Quatre valeurs, 1, 2, 3 et 10, et un modèle réduit à une constante. La perte au carré part de la moyenne, ${num(squaredBase, 1)}, la perte absolue de la médiane, ${num(absoluteBase, 1)}. Pour chaque valeur, la pente est le reste pour la première, et seulement son signe pour la seconde : le 10 tire de ${num(10 - squaredBase, 1)} d’un côté, de 1 de l’autre.`,
          `Four values, 1, 2, 3 and 10, and a model reduced to a constant. The squared loss starts from the mean, ${num(squaredBase, 1)}, the absolute loss from the median, ${num(absoluteBase, 1)}. For each value, the slope is the residual for the first, and only its sign for the second: the 10 pulls with ${num(10 - squaredBase, 1)} on one side, with 1 on the other.`)}</p>
        <div className="panel hand">
          <table>
            <thead><tr><th scope="col">y</th>{YS.map((v) => <th key={v} scope="col">{v}</th>)}</tr></thead>
            <tbody>
              <tr><th scope="row">{tr("reste, carré", "residual, squared")}</th>{YS.map((v) => <td key={v}>{num(v - squaredBase, 1)}</td>)}</tr>
              <tr><th scope="row">{tr("pente, carré", "slope, squared")}</th>{YS.map((v) => <td key={v}>{num(gradientOf("squared", v - squaredBase), 1)}</td>)}</tr>
              <tr><th scope="row">{tr("reste, absolue", "residual, absolute")}</th>{YS.map((v) => <td key={v}>{num(v - absoluteBase, 1)}</td>)}</tr>
              <tr><th scope="row">{tr("pente, absolue", "slope, absolute")}</th>{YS.map((v) => <td key={v}>{num(gradientOf("absolute", v - absoluteBase), 1)}</td>)}</tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

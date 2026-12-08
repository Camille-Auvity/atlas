import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, MINT, SKY } from "../../components/lab/view";
import { gapRun, trialRun } from "../../lib/challenges/perceptron";
import { num, percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { HAND, HAND_ROWS, HAND_RUN, whole } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the formula live, the calculation by hand, and the pitfalls. */
export function Deeper({ made, b, gap }: { made: number; b: number; gap: number }): JSX.Element {
  const widthRun = gapRun(gap);
  const hugging = trialRun("tight", { keep: "last", extra: "none", room: 0 });
  const roomy = trialRun("tight", { keep: "last", extra: "none", room: 3 });
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Tirer une ficelle entre deux groupes d’objets posés sur une table : tant qu’un objet est du mauvais côté, on déplace un peu la ficelle vers lui.", "Stretching a string between two groups of objects on a table: as long as an object is on the wrong side, you move the string a little toward it.")}</p>
        <p>{tr("Il n’y a ni probabilité ni distance à minimiser : seule compte la réponse, juste ou fausse.", "There is no probability and no distance to minimize: only the answer counts, right or wrong.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>ŷ = {tr("signe", "sign")}(w · x + b)</>} name={tr("la réponse", "the answer")} value={`b = ${whole(Math.round(b))}`} color={SKY} />
          <span>,</span>
          <Term expr={<>{tr("si", "if")} y (w · x + b) ≤ 0{tr(" :", ":")} w&nbsp;←&nbsp;w&nbsp;+&nbsp;y&nbsp;x, b&nbsp;←&nbsp;b&nbsp;+&nbsp;y</>} name={tr("la correction, seulement en cas d’erreur", "the correction, only on a mistake")} value={tr(`${made} faites`, `${made} made`)} color={MINT} />
          <span>,</span>
          <Term expr={<>corrections ≤ (R / γ)²</>} name={tr("le plafond de Novikoff", "the Novikoff ceiling")} value={`${widthRun.corrections} ≤ ${widthRun.ceiling}`} color={AMBER} />
        </div>
        <p>{tr("R est la distance à l’origine de l’observation la plus lointaine et γ la marge la plus large qu’une droite puisse laisser, la constante comptée comme une variable égale à 1.", "R is the distance from the origin of the farthest observation and γ the widest margin a line can leave, the constant counted as a feature equal to 1.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr("Trois observations, des poids nuls au départ. Une visite est une erreur quand le score, multiplié par la classe, vaut 0 ou moins.", "Three observations, weights of zero at the start. A visit is a mistake when the score, multiplied by the class, is 0 or less.")}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Le calcul à la main", "The calculation by hand")}>
            <thead><tr><th scope="col">{tr("observation", "observation")}</th><th scope="col">{tr("classe", "class")}</th><th scope="col">{tr("score avant", "score before")}</th><th scope="col">{tr("w₁ ; w₂ ; b après", "w₁; w₂; b after")}</th></tr></thead>
            <tbody>
              {HAND_ROWS.map((row, i) => (
                <tr key={i}>
                  <th scope="row" className="whole">({HAND.points[i].map(whole).join(tr(" ; ", "; "))})</th>
                  <td>{HAND.labels[i] > 0 ? "+1" : "−1"}</td>
                  <td>{whole(row.before)}</td>
                  <td className="whole">{[...row.line.w, row.line.b].map(whole).join(tr(" ; ", "; "))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>{tr(`Ici, à chaque visite, le score multiplié par la classe vaut 0 ou moins : les trois corrigent la droite. Au second passage, les trois observations sont du bon côté : le perceptron s’arrête après ${HAND_RUN.corrections} corrections.`, `Here, at each visit, the score multiplied by the class is 0 or less: all three correct the line. On the second epoch, all three observations are on the right side: the perceptron stops after ${HAND_RUN.corrections} corrections.`)}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "The pitfalls")}</h2>
        <p>{tr("En partant de poids nuls, changer la taille du pas ne change rien : tous les poids sont multipliés d’autant, et la droite reste la même.", "Starting from weights of zero, changing the step size changes nothing: all the weights are multiplied by the same factor, and the line stays the same.")}</p>
        <p>{tr("Un perceptron seul ne trace qu’une droite. Pour le ou exclusif, il faut lui fournir la bonne variable ; un réseau, lui, apprend à la fabriquer dans ses couches cachées.", "A lone perceptron only draws a line. For the exclusive or, you have to supply the right feature; a network, on the other hand, learns to build it in its hidden layers.")}</p>
        <p>{tr(`S’arrêter dès qu’aucune erreur ne reste donne une droite qui frôle les points : sur deux classes bien séparées, elle manque ${percentOf(hugging.fresh, 1)} des nouvelles observations après ${hugging.corrections} corrections. En exigeant une marge avant de laisser un point, elle continue jusqu’à ${roomy.corrections} corrections et manque ${percentOf(roomy.fresh, 1)} des nouvelles observations. C’est l’idée de la machine à vecteurs de support, portée à son terme.`,
          `Stopping as soon as no error is left gives a line that grazes the points: on two well-separated classes, it misses ${percentOf(hugging.fresh, 1)} of new observations after ${hugging.corrections} corrections. Demanding a margin before leaving a point, it goes on to ${roomy.corrections} corrections and misses ${percentOf(roomy.fresh, 1)} of new observations. This is the idea of the support vector machine, taken to its end.`)}</p>
        <p className="muted small-text">{tr(`Le plafond de Novikoff est une borne, pas une prévision : à un couloir de ${num(gap, 2)}, ${widthRun.corrections} corrections ont suffi sous un plafond de ${widthRun.ceiling}.`, `The Novikoff ceiling is a bound, not a forecast: at a corridor of ${num(gap, 2)}, ${widthRun.corrections} corrections were enough under a ceiling of ${widthRun.ceiling}.`)}</p>
      </section>
    </div>
  );
}

import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, MINT } from "../../components/lab/view";
import { COURSE_MATRIX } from "../../lib/demos/confusion";
import { evaluation, f1, f1FromCells, precisionFromRates } from "../../lib/demos/precision";
import { countsAt, rates, type Scored } from "../../lib/demos/roc";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { count, percent, SHARES, UNDEFINED } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the formulas live, the calculation by hand, Bayes’ rule and the course example. */
export function Deeper({ sample, threshold }: { sample: Scored[]; threshold: number }): JSX.Element {
  const at = countsAt(sample, threshold);
  const flagged = at.tp + at.fp;
  const score = f1(at.precision, at.recall);
  const defaults = (at.tp + at.fn) / sample.length;
  const precision = flagged ? percent(at.precision) : UNDEFINED;
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Au-dessus du seuil, le client est refusé. Deux questions se posent alors. Quand le modèle refuse, a-t-il raison ? C’est la précision. Parmi tous les clients qui font défaut, combien en attrape-t-il ? C’est le rappel.", "Above the threshold, the client is refused. Two questions then arise. When the model refuses, is it right? That is the precision. Among all the clients who default, how many does it catch? That is the recall.")}</p>
        <p>{tr("L’exactitude, la part de bonnes réponses, ne répond à aucune des deux : quand les défauts sont rares, accepter tout le monde donne déjà un bon score.", "Accuracy, the share of right answers, answers neither: when defaults are rare, accepting everyone already gives a good score.")}</p>
        <p>{tr("Le F1 résume précision et rappel en un chiffre. C’est leur moyenne harmonique : si l’une des deux est proche de zéro, le F1 l’est aussi, alors que la moyenne simple resterait à mi-hauteur.", "The F1 sums up precision and recall in one figure. It is their harmonic mean: if either is close to zero, so is the F1, whereas the simple mean would stay halfway.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>{tr("précision = VP / (VP + FP)", "precision = TP / (TP + FP)")}</>} name={tr("refus justifiés", "justified refusals")} value={precision} color={CORAL} />
          <span>,</span>
          <Term expr={<>{tr("rappel = VP / (VP + FN)", "recall = TP / (TP + FN)")}</>} name={tr("défauts détectés", "defaults detected")} value={percent(at.recall)} color={AMBER} />
          <span>,</span>
          <Term expr={<>F1 = 2 P R / (P + R)</>} name={tr("moyenne harmonique", "harmonic mean")} value={num(score, 3)} color={MINT} />
        </div>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr(`Au seuil ${num(threshold, 2)}, sur ${count(sample.length)} clients dont ${percent(defaults)} font défaut :`, `At threshold ${num(threshold, 2)}, out of ${count(sample.length)} clients of whom ${percent(defaults)} default:`)}</p>
        <div className="panel hand">
          <table aria-label={tr("Matrice de confusion", "Confusion matrix")}>
            <thead><tr><td /><th scope="col">{tr("client refusé", "client refused")}</th><th scope="col">{tr("client accepté", "client accepted")}</th></tr></thead>
            <tbody>
              <tr><th scope="row">{tr("défaut", "default")}</th><td>{count(at.tp)} {tr("vrais positifs", "true positives")}</td><td>{count(at.fn)} {tr("faux négatifs", "false negatives")}</td></tr>
              <tr><th scope="row">{tr("pas de défaut", "no default")}</th><td>{count(at.fp)} {tr("faux positifs", "false positives")}</td><td>{count(at.tn)} {tr("vrais négatifs", "true negatives")}</td></tr>
            </tbody>
          </table>
        </div>
        <div className="panel hand">
          <table aria-label={tr("Calcul de la précision, du rappel et du F1", "Calculation of the precision, the recall and the F1")}>
            <thead><tr><th scope="col">{tr("Quantité", "Quantity")}</th><th scope="col">{tr("calcul", "calculation")}</th><th scope="col">{tr("valeur", "value")}</th></tr></thead>
            <tbody>
              <tr><th scope="row">{tr("Précision", "Precision")}</th><td>{count(at.tp)} / ({count(at.tp)} + {count(at.fp)})</td><td>{precision}</td></tr>
              <tr><th scope="row">{tr("Rappel", "Recall")}</th><td>{count(at.tp)} / ({count(at.tp)} + {count(at.fn)})</td><td>{percent(at.recall)}</td></tr>
              <tr><th scope="row">{tr("F1, depuis les deux taux", "F1, from the two rates")}</th><td>2 × P × R / (P + R)</td><td>{num(score, 4)}</td></tr>
              <tr><th scope="row">{tr("F1, depuis les cases", "F1, from the cells")}</th><td>2 × {count(at.tp)} / (2 × {count(at.tp)} + {count(at.fp)} + {count(at.fn)})</td><td>{num(f1FromCells(at), 4)}</td></tr>
            </tbody>
          </table>
        </div>
        <p>{tr("La règle de Bayes redonne la précision à partir du rappel R, du taux de faux positifs f et de la part π des défauts : π R / (π R + (1 − π) f). À seuil égal, voici ce que devient la précision quand π change.", "Bayes’ rule gives the precision back from the recall R, the false positive rate f and the share π of defaults: π R / (π R + (1 − π) f). At the same threshold, here is what happens to the precision as π changes.")}</p>
        <div className="panel hand">
          <table aria-label={tr("Précision selon la part des défauts", "Precision by share of defaults")}>
            <thead><tr><th scope="col">{tr("Part des défauts", "Share of defaults")}</th><th scope="col">{tr("rappel", "recall")}</th><th scope="col">{tr("faux positifs", "false positives")}</th><th scope="col">{tr("précision", "precision")}</th></tr></thead>
            <tbody>
              {SHARES.map((rate) => {
                const c = countsAt(evaluation(rate), threshold);
                const real = (c.tp + c.fn) / (c.tp + c.fn + c.fp + c.tn);
                return (
                  <tr key={rate}><th scope="row">{percent(real)}</th><td>{percent(c.recall)}</td><td>{percent(c.falsePositiveRate)}</td>
                    <td>{c.tp + c.fp ? percent(precisionFromRates(c.recall, c.falsePositiveRate, real)) : UNDEFINED}</td></tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>{tr("L'exemple du cours", "The course example")}</h2>
        <p>
          {tr(<>Sur les 9 000 clients de test du cours, au seuil 0,5 : {count(COURSE_MATRIX.tp)} défauts détectés, {count(COURSE_MATRIX.fn)} manqués, {count(COURSE_MATRIX.fp)} bons clients refusés.
          L’exactitude est de {percent(rates(COURSE_MATRIX).accuracy)}, la précision de {percent(rates(COURSE_MATRIX).precision)}, le rappel de {percent(rates(COURSE_MATRIX).recall)} et le F1 de {num(f1FromCells(COURSE_MATRIX), 3)} : deux défauts sur trois passent.</>,
          <>On the course’s 9,000 test clients, at threshold 0.5: {count(COURSE_MATRIX.tp)} defaults detected, {count(COURSE_MATRIX.fn)} missed, {count(COURSE_MATRIX.fp)} good clients refused.
          Accuracy is {percent(rates(COURSE_MATRIX).accuracy)}, precision {percent(rates(COURSE_MATRIX).precision)}, recall {percent(rates(COURSE_MATRIX).recall)} and the F1 {num(f1FromCells(COURSE_MATRIX), 3)}: two defaults out of three slip through.</>)}
        </p>
      </section>
    </div>
  );
}

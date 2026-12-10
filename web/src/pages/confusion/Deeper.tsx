import type { JSX } from "react";
import { Link } from "react-router-dom";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, MINT } from "../../components/lab/view";
import { HEAVY, TIMES } from "../../lib/challenges/confusion";
import {
  accuracy, COURSE_AUDIT, COURSE_MATRIX, COURSE_THRESHOLDS, macroRecall, oneVsRest, precisionOf, recallOf, weighted, type DigitReading,
} from "../../lib/demos/confusion";
import { rates, type Counts } from "../../lib/demos/roc";
import { tr } from "../../lib/i18n";
import { AUDIT_MODELS, grouped, percent, share, two } from "./settings";
import { Waiting } from "./views";

/** The ten digits, each against the nine others. */
function OneByOne({ digits }: { digits: DigitReading }): JSX.Element {
  const m = digits.matrix;
  const heavy = weighted(m, HEAVY, TIMES.max);
  return (
    <>
      <div className="panel hand">
        <table aria-label={tr("Chaque chiffre contre les neuf autres", "Each digit against the nine others")}>
          <thead>
            <tr>
              <th scope="col">{tr("Chiffre", "Digit")}</th><th scope="col">{tr("vrais positifs", "true positives")}</th><th scope="col">{tr("faux négatifs", "false negatives")}</th>
              <th scope="col">{tr("faux positifs", "false positives")}</th><th scope="col">{tr("rappel", "recall")}</th><th scope="col">{tr("précision", "precision")}</th>
            </tr>
          </thead>
          <tbody>
            {m.map((_, k) => {
              const c = oneVsRest(m, k);
              return <tr key={k}><th scope="row">{k}</th><td>{c.tp}</td><td>{c.fn}</td><td>{c.fp}</td><td className="nobreak">{share(recallOf(m, k))}</td><td className="nobreak">{share(precisionOf(m, k))}</td></tr>;
            })}
          </tbody>
        </table>
      </div>
      <p>
        {tr(`L’exactitude est de ${percent(accuracy(m))}, comme la moyenne des dix rappels, parce qu’il y a autant d’images de chaque chiffre. Avec ${TIMES.max} fois plus de ${HEAVY}, elle passe à ${percent(accuracy(heavy))} sans que le modèle ait changé ; la moyenne des rappels reste à ${percent(macroRecall(heavy))}.`,
          `Accuracy is ${percent(accuracy(m))}, the same as the average of the ten recalls, because there are as many images of each digit. With ${TIMES.max} times more ${HEAVY}s, it moves to ${percent(accuracy(heavy))} without the model having changed; the average of the recalls stays at ${percent(macroRecall(heavy))}.`)}
      </p>
    </>
  );
}

/** What lies beyond the lesson: the formulas live, the course matrices, ten classes, the groups, and the pitfalls. */
export function Deeper({ threshold, at, size, digits, failed }: { threshold: number; at: Counts; size: number; digits: DigitReading | null; failed: boolean }): JSX.Element {
  const precision = at.tp + at.fp ? percent(at.precision) : tr("non définie", "undefined");
  const course = rates(COURSE_MATRIX);
  const { tp, fn, fp, tn } = COURSE_MATRIX;
  const all = tp + fn + fp + tn;
  return (
    <div className="explain course">
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Chaque cas a deux étiquettes : ce qui s’est vraiment passé, et ce que le modèle a répondu. La matrice de confusion compte les cas pour chaque paire. Avec deux classes, elle a quatre cases : vrais positifs, faux négatifs, faux positifs, vrais négatifs.",
              "Each case has two labels: what really happened, and what the model answered. The confusion matrix counts the cases for each pair. With two classes, it has four cells: true positives, false negatives, false positives, true negatives.")}</p>
            <p>{tr("Un total de bonnes réponses cache comment le modèle se trompe. La matrice le montre : quelles erreurs, en quel nombre, et au détriment de quelle classe.",
              "A total of right answers hides how the model goes wrong. The matrix shows it: which errors, how many, and at the expense of which class.")}</p>
            <p>{tr("Elle se lit dans deux sens. En ligne, on part de ce qui s’est passé : parmi les défauts, combien sont détectés ? En colonne, on part de la réponse : parmi les refus, combien sont justifiés ? Les deux questions n’ont pas la même réponse.",
              "It reads in two directions. By row, you start from what happened: among the defaults, how many are caught? By column, you start from the answer: among the refusals, how many are justified? The two questions do not have the same answer.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <p>{tr(`Sur les ${size} clients de la première partie, au seuil ${two(threshold)} :`, `On the ${size} clients of the first part, at threshold ${two(threshold)}:`)}</p>
            <div className="formula panel">
              <Term expr={tr(<>rappel = VP / (VP + FN)</>, <>recall = TP / (TP + FN)</>)} name={tr("en ligne", "by row")} value={percent(at.recall)} color={CORAL} />
              <span>,</span>
              <Term expr={tr(<>précision = VP / (VP + FP)</>, <>precision = TP / (TP + FP)</>)} name={tr("en colonne", "by column")} value={precision} color={AMBER} />
              <span>,</span>
              <Term expr={tr(<>exactitude = (VP + VN) / n</>, <>accuracy = (TP + TN) / n</>)} name={tr("sur tout le tableau", "over the whole table")} value={percent(at.accuracy)} color={MINT} />
            </div>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
            <p>{tr(`Séance 5 : un réseau refuse les clients dont la probabilité de défaut dépasse 0,5. Sur les ${grouped(all)} clients de test :`,
              `Session 5: a network refuses the clients whose probability of default exceeds 0.5. On the ${grouped(all)} test clients:`)}</p>
            <div className="panel hand">
              <table aria-label={tr("La matrice du cours", "The course matrix")} className="fit">
                <thead><tr><td /><th scope="col">{tr("prédit : défaut", "predicted: default")}</th><th scope="col">{tr("prédit : pas de défaut", "predicted: no default")}</th></tr></thead>
                <tbody>
                  <tr><th scope="row">{tr("défaut", "default")}</th><td>{grouped(tp)}</td><td>{grouped(fn)}</td></tr>
                  <tr><th scope="row">{tr("pas de défaut", "no default")}</th><td>{grouped(fp)}</td><td>{grouped(tn)}</td></tr>
                </tbody>
              </table>
            </div>
            <div className="panel hand">
              <table aria-label={tr("Ce que la matrice du cours permet de calculer", "What the course matrix lets you compute")}>
                <thead><tr><th scope="col">{tr("Quantité", "Quantity")}</th><th scope="col">{tr("calcul", "calculation")}</th><th scope="col">{tr("valeur", "value")}</th></tr></thead>
                <tbody>
                  <tr><th scope="row">{tr("Exactitude", "Accuracy")}</th><td>({grouped(tp)} + {grouped(tn)}) / {grouped(all)}</td><td>{percent(course.accuracy)}</td></tr>
                  <tr><th scope="row">{tr("Rappel", "Recall")}</th><td>{grouped(tp)} / ({grouped(tp)} + {grouped(fn)})</td><td>{percent(course.recall)}</td></tr>
                  <tr><th scope="row">{tr("Précision", "Precision")}</th><td>{grouped(tp)} / ({grouped(tp)} + {grouped(fp)})</td><td>{percent(course.precision)}</td></tr>
                  <tr><th scope="row">{tr("Taux de faux positifs", "False positive rate")}</th><td>{grouped(fp)} / ({grouped(fp)} + {grouped(tn)})</td><td>{percent(course.falsePositiveRate)}</td></tr>
                </tbody>
              </table>
            </div>
            <p>{tr(`Répondre « pas de défaut » à tout le monde donnerait ${percent(course.baseline)} d’exactitude. Le réseau fait un peu mieux, mais laisse passer deux défauts sur trois.`,
              `Answering “no default” for everyone would give ${percent(course.baseline)} accuracy. The network does a little better, but lets two defaults out of three through.`)}</p>
            <p>{tr("Le seuil change la matrice. Séance 2, une régression logistique sur 10 000 clients de test, où ne jamais refuser donne 78,2 % :",
              "The threshold changes the matrix. Session 2, a logistic regression on 10,000 test clients, where never refusing gives 78.2%:")}</p>
            <div className="panel hand">
              <table aria-label={tr("Deux seuils sur les mêmes 10 000 clients", "Two thresholds on the same 10,000 clients")}>
                <thead>
                  <tr>
                    <th scope="col">{tr("Seuil", "Threshold")}</th><th scope="col">{tr("défauts détectés", "defaults caught")}</th>
                    <th scope="col">{tr("bons clients refusés", "good clients refused")}</th><th scope="col">{tr("exactitude", "accuracy")}</th>
                  </tr>
                </thead>
                <tbody>
                  {COURSE_THRESHOLDS.map((r) => <tr key={r.threshold}><th scope="row">{two(r.threshold)}</th><td>{grouped(r.caught)}</td><td>{grouped(r.refused)}</td><td>{percent(r.accuracy / 100)}</td></tr>)}
                </tbody>
              </table>
            </div>
            <p>{tr(<>Au seuil 0,22, l’exactitude baisse sous celle du modèle qui ne refuse jamais, et pourtant bien plus de défauts sont détectés. Le <Link to="/courbe-roc">seuil se choisit d’après le coût de chaque erreur</Link>.</>,
              <>At threshold 0.22, accuracy drops below that of the model that never refuses, and yet far more defaults are caught. The <Link to="/courbe-roc">threshold is chosen from the cost of each error</Link>.</>)}</p>
          </section>
          <section>
            <h2>{tr("Plus de deux classes", "More than two classes")}</h2>
            <p>{tr("Avec dix chiffres, la matrice a cent cases. Pour retrouver les quatre cases d’un chiffre, on le met seul contre les neuf autres : ses vrais positifs sont sur la diagonale, ses faux négatifs sur le reste de sa ligne, ses faux positifs sur le reste de sa colonne.",
              "With ten digits, the matrix has a hundred cells. To recover the four cells of one digit, you set it alone against the nine others: its true positives are on the diagonal, its false negatives on the rest of its row, its false positives on the rest of its column.")}</p>
            {digits ? <OneByOne digits={digits} /> : <Waiting failed={failed} />}
          </section>
          <section>
            <h2>{tr("D’un groupe à l’autre", "From one group to another")}</h2>
            <p>{tr("La séance 2 compare les erreurs de son modèle de crédit entre hommes et femmes, au seuil 0,22. Refuser un bon client est une erreur que paie le client ; accepter un défaut, une erreur que paie la banque.",
              "Session 2 compares the errors of its credit model between men and women, at threshold 0.22. Refusing a good client is an error the client pays for; accepting a default, an error the bank pays for.")}</p>
            <div className="panel hand">
              <table aria-label={tr("L’audit du cours, groupe par groupe", "The course audit, group by group")}>
                <thead>
                  <tr>
                    <th scope="col">{tr("Modèle", "Model")}</th><th scope="col">{tr("refus à tort, hommes", "wrongly refused, men")}</th><th scope="col">{tr("femmes", "women")}</th>
                    <th scope="col">{tr("défauts acceptés, hommes", "defaults accepted, men")}</th><th scope="col">{tr("femmes", "women")}</th>
                  </tr>
                </thead>
                <tbody>
                  {COURSE_AUDIT.map((r) => (
                    <tr key={r.model}><th scope="row">{AUDIT_MODELS[r.model] ?? r.model}</th><td>{percent(r.falsePositive.men / 100)}</td><td>{percent(r.falsePositive.women / 100)}</td>
                      <td>{percent(r.falseNegative.men / 100)}</td><td>{percent(r.falseNegative.women / 100)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>{tr("Retirer le sexe réduit les écarts sans les annuler, et les prédictions bougent à peine (corrélation 0,998) : d’autres variables en tiennent lieu. Quand les parts de défaut diffèrent d’un groupe à l’autre (24,2 % et 20,8 % ici), des taux de refus égaux et des taux d’erreur égaux ne peuvent en général pas être obtenus à la fois : il faut choisir un critère. Le règlement européen sur l’IA classe la notation de crédit parmi les usages à haut risque.",
              "Removing sex narrows the gaps without closing them, and the predictions barely move (correlation 0.998): other features stand in for it. When the default shares differ from one group to the other (24.2% and 20.8% here), equal refusal rates and equal error rates generally cannot both be obtained: you have to choose a criterion. The European AI Act classes credit scoring among high-risk uses.")}</p>
          </section>
          <section>
            <h2>{tr("Les pièges", "Pitfalls")}</h2>
            <p>{tr("L’ordre des cases. La diapositive du cours met les défauts en haut à gauche ; scikit-learn met la réalité en lignes, la réponse en colonnes, et range les classes dans l’ordre 0 puis 1 : sa première case compte les vrais négatifs.",
              "The order of the cells. The course slide puts the defaults at the top left; scikit-learn puts the truth in rows, the answer in columns, and orders the classes 0 then 1: its first cell counts the true negatives.")}</p>
            <p>{tr("La couleur des cases. Colorée par nombre de cas, la matrice attire l’œil sur les classes les plus fréquentes. Colorée en part de sa ligne, elle montre le risque qu’un cas d’une classe soit mal lu.",
              "The color of the cells. Colored by number of cases, the matrix draws the eye to the most frequent classes. Colored by share of its row, it shows the risk that a case of a class is misread.")}</p>
            <p>{tr("Un seul seuil, ou une seule moyenne, peut laisser à un groupe l’essentiel d’une erreur : la matrice se regarde aussi groupe par groupe.",
              "A single threshold, or a single average, can leave one group with most of an error: the matrix is also read group by group.")}</p>
          </section>
    </div>
  );
}

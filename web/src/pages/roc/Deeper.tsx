import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, MINT } from "../../components/lab/view";
import { COSTS } from "../../lib/challenges/roc";
import { auc, costThreshold, countsAt, rankAuc, rocCurve, totalCost, type Scored } from "../../lib/demos/roc";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { grouped, percent, THRESHOLDS } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the formulas live, the calculation by hand and the two ways to compute the AUC. */
export function Deeper({ sample, threshold, ratio }: { sample: Scored[]; threshold: number; ratio: number }): JSX.Element {
  const at = countsAt(sample, threshold);
  const rule = costThreshold(ratio, COSTS.refused);
  const cost = totalCost(at, ratio, COSTS.refused);
  const area = auc(rocCurve(sample));
  const pairs = rankAuc(sample);
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Un modèle donne à chaque client une probabilité de défaut. Pour décider, il faut un seuil : au-dessus, on refuse le client. À chaque seuil, les clients tombent dans quatre cases : défauts détectés ou manqués, bons clients refusés à tort ou acceptés à raison.",
          "A model gives each client a probability of default. To decide, you need a threshold: above it, the client is turned away. At each threshold, clients fall into four boxes: defaults caught or missed, good clients wrongly turned away or rightly accepted.")}</p>
        <p>{tr("Baisser le seuil détecte plus de défauts, mais refuse plus de bons clients. La courbe ROC montre ce compromis pour tous les seuils d’un coup : en bas à gauche on ne refuse personne, en haut à droite on refuse tout le monde.",
          "Lowering the threshold catches more defaults, but turns away more good clients. The ROC curve shows this trade-off for all thresholds at once: at the bottom left nobody is turned away, at the top right everybody is.")}</p>
        <p>{tr(`L’AUC est l’aire sous la courbe. Elle se lit comme une probabilité : celle qu’un client qui fait défaut reçoive un score plus élevé qu’un bon client tiré au hasard. ${num(0.5, 1)} : pas mieux que le hasard. 1 : classement parfait. Elle juge le classement, pas les coûts : le seuil, lui, se choisit avec les coûts.`,
          `The AUC is the area under the curve. It reads as a probability: that of a client who defaults getting a higher score than a good client drawn at random. ${num(0.5, 1)}: no better than chance. 1: a perfect ranking. It judges the ranking, not the costs: the threshold is chosen with the costs.`)}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={tr(<>rappel = VP / (VP + FN)</>, <>recall = TP / (TP + FN)</>)} name={tr("défauts détectés", "defaults caught")} value={percent(at.recall)} color={CORAL} />
          <span>,</span>
          <Term expr={tr(<>faux positifs = FP / (FP + VN)</>, <>false positives = FP / (FP + TN)</>)} name={tr("bons clients refusés", "good clients turned away")} value={percent(at.falsePositiveRate)} color={AMBER} />
          <span>,</span>
          <Term expr={tr(<>seuil = cFP / (cFP + cFN)</>, <>threshold = cFP / (cFP + cFN)</>)} name={tr(`pour cFN = ${num(ratio, 1)} cFP`, `for cFN = ${num(ratio, 1)} cFP`)} value={num(rule, 3)} color={MINT} />
        </div>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr(<>Au seuil {num(threshold, 2)}, avec un défaut manqué qui coûte {num(ratio, 1)} fois un bon client refusé :</>, <>At threshold {num(threshold, 2)}, with a missed default costing {num(ratio, 1)} times a good client turned away:</>)}</p>
        <div className="panel hand">
          <table aria-label={tr("Calcul à partir de la matrice de confusion", "Calculation from the confusion matrix")}>
            <thead><tr><th scope="col">{tr("Quantité", "Quantity")}</th><th scope="col">{tr("calcul", "calculation")}</th><th scope="col">{tr("valeur", "value")}</th></tr></thead>
            <tbody>
              <tr><th scope="row">{tr("Rappel", "Recall")}</th><td>{grouped(at.tp)} / ({grouped(at.tp)} + {grouped(at.fn)})</td><td>{percent(at.recall)}</td></tr>
              <tr><th scope="row">{tr("Taux de faux positifs", "False positive rate")}</th><td>{grouped(at.fp)} / ({grouped(at.fp)} + {grouped(at.tn)})</td><td>{percent(at.falsePositiveRate)}</td></tr>
              <tr><th scope="row">{tr("Exactitude", "Accuracy")}</th><td>({grouped(at.tp)} + {grouped(at.tn)}) / {grouped(sample.length)}</td><td>{percent(at.accuracy)}</td></tr>
              <tr><th scope="row">{tr("Coût total", "Total cost")}</th><td>{num(ratio, 1)} × {grouped(at.fn)} + 1 × {grouped(at.fp)}</td><td>{grouped(cost)}</td></tr>
            </tbody>
          </table>
        </div>
        <p>{tr("Chaque ligne de ce tableau est un point de la courbe ROC : en déplaçant le seuil de 1 vers 0, on part de (0 ; 0) et on arrive à (1 ; 1).", "Each row of this table is a point on the ROC curve: moving the threshold from 1 down to 0, we start at (0, 0) and end at (1, 1).")}</p>
        <div className="panel hand">
          <table aria-label={tr("Points de la courbe ROC", "Points of the ROC curve")}>
            <thead><tr><th scope="col">{tr("Seuil", "Threshold")}</th><th scope="col">{tr("faux positifs (abscisse)", "false positives (x)")}</th><th scope="col">{tr("rappel (ordonnée)", "recall (y)")}</th></tr></thead>
            <tbody>
              {THRESHOLDS.map((t) => {
                const c = countsAt(sample, t);
                return <tr key={t}><th scope="row">{num(t, 2)}</th><td>{percent(c.falsePositiveRate)}</td><td>{percent(c.recall)}</td></tr>;
              })}
            </tbody>
          </table>
        </div>
        <p>{tr("Deux calculs de l’AUC, qui donnent le même nombre :", "Two ways to compute the AUC, which give the same number:")}</p>
        <div className="panel hand">
          <table aria-label={tr("Deux calculs de l’AUC", "Two ways to compute the AUC")}>
            <tbody>
              <tr><th scope="row">{tr("Aire sous la courbe, par trapèzes", "Area under the curve, by trapezoids")}</th><td>{num(area, 4)}</td></tr>
              <tr><th scope="row">{tr("Paires (défaut, bon client) bien classées, une égalité comptant pour la moitié", "Pairs (default, good client) ranked correctly, a tie counting for half")}</th><td>{num(pairs, 4)}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>{tr("Les pièges", "Pitfalls")}</h2>
        <p>{tr("Un AUC de 1,000 vient presque toujours d’une fuite : une variable connue seulement après coup, ou des données d’entraînement mélangées au test. Et un AUC calculé sur un seul petit échantillon de test peut varier de plusieurs centièmes : on le rapporte avec sa dispersion, sur l’échantillon de test seulement.",
          "An AUC of 1.000 almost always comes from a leak: a feature known only afterwards, or training data mixed into the test. And an AUC computed on a single small test sample can vary by several hundredths: report it with its spread, on the test sample only.")}</p>
      </section>
    </div>
  );
}

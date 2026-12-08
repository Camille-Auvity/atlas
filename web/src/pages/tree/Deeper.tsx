import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { NAMES } from "../../components/lab/featureView";
import { CORAL, TEXT } from "../../components/lab/view";
import { bestCut, cutAt, gini, type Row } from "../../lib/demos/cart";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { CLIENTS } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the formula live, and the impurity of a cut worked by hand. */
export function Deeper({ rows, cut, minLeaf }: { rows: Row[]; cut: { feature: number; threshold: number }; minLeaf: number }): JSX.Element {
  const root = gini(rows.filter((r) => r.y === 1).length, rows.length);
  const here = cutAt(rows, cut.feature, cut.threshold);
  const bests = [bestCut(rows, 0, minLeaf), bestCut(rows, 1, minLeaf)];
  const winner = (bests[1]?.score ?? Infinity) < (bests[0]?.score ?? Infinity) ? 1 : 0;
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("À chaque nœud, l'algorithme (CART) essaie toutes les variables et tous les seuils, garde la question qui mélange le moins les deux issues, puis recommence dans chaque moitié. Il ne revient jamais sur un choix : il trouve un bon arbre, pas forcément le meilleur.", "At each node, the algorithm (CART) tries every feature and every threshold, keeps the question that mixes the two outcomes the least, then starts over in each half. It never goes back on a choice: it finds a good tree, not necessarily the best one.")}</p>
        <p>{tr("Les seuils et les interactions viennent gratuitement, sans standardiser les variables. En contrepartie, les frontières obliques deviennent des escaliers, rien n'est extrapolé et l'arbre change beaucoup d'un échantillon à l'autre.", "Thresholds and interactions come for free, without standardizing the features. In exchange, slanted boundaries turn into staircases, nothing is extrapolated and the tree changes a lot from one sample to the next.")}</p>
        <p>{tr("Un arbre profond apprend l'échantillon par cœur. On l'élague en faisant payer α par feuille, α étant choisi par validation croisée, jamais sur le test.", "A deep tree memorizes the sample. We prune it by charging α per leaf, with α chosen by cross-validation, never on the test set.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>G = 2p(1 − p)</>} name={tr("impureté de départ", "starting impurity")} value={num(root)} color={TEXT} />
          <span>,</span>
          <Term expr={<>(n<sub>1</sub>/n) G<sub>1</sub> + (n<sub>2</sub>/n) G<sub>2</sub></>} name={tr(`après ${NAMES[cut.feature]} ≤ ${num(cut.threshold, 2)}`, `after ${NAMES[cut.feature]} ≤ ${num(cut.threshold, 2)}`)} value={num(here.score)} color={CORAL} />
        </div>
        <p className="muted small-text">{tr(`La coupe de l'étape 1 alimente ce calcul. La meilleure coupe possible est ${NAMES[winner]} ≤ ${num(bests[winner]?.threshold ?? Number.NaN, 2)}, à ${num(bests[winner]?.score ?? Number.NaN)}.`, `The cut from step 1 feeds this calculation. The best possible cut is ${NAMES[winner]} ≤ ${num(bests[winner]?.threshold ?? Number.NaN, 2)}, at ${num(bests[winner]?.score ?? Number.NaN)}.`)}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr(`La coupe ${NAMES[cut.feature]} ≤ ${num(cut.threshold, 2)} sur les ${rows.length} observations.`, `The cut ${NAMES[cut.feature]} ≤ ${num(cut.threshold, 2)} on the ${rows.length} observations.`)}</p>
        <div className="panel hand">
          <table aria-label={tr("Impureté de la coupe", "Impurity of the cut")}>
            <thead><tr><th scope="col">{tr("Côté", "Side")}</th><th scope="col">n</th><th scope="col">{tr("défauts", "defaults")}</th><th scope="col">G = 2p(1 − p)</th></tr></thead>
            <tbody>
              <tr><th scope="row">{tr("oui", "yes")}</th><td>{here.left.n}</td><td>{here.left.ones}</td><td>{num(here.left.gini)}</td></tr>
              <tr><th scope="row">{tr("non", "no")}</th><td>{here.right.n}</td><td>{here.right.ones}</td><td>{num(here.right.gini)}</td></tr>
              <tr><th scope="row">{tr("Pondéré", "Weighted")}</th><td colSpan={3}>{here.left.n}/{rows.length} × {num(here.left.gini)} + {here.right.n}/{rows.length} × {num(here.right.gini)} = {num(here.score)}</td></tr>
            </tbody>
          </table>
        </div>
        <p>{tr("L'exemple du cours, 8 clients dont 3 défauts : on compare « en retard de deux mois » et « plafond très utilisé ».", "The course example, 8 clients of whom 3 defaulted: we compare “two months late” and “credit limit heavily used”.")}</p>
        <div className="panel hand">
          <table aria-label={tr("L'exemple des 8 clients", "The example of the 8 clients")}>
            <thead><tr><th scope="col">{tr("Question", "Question")}</th><th scope="col">{tr("G si non", "G if no")}</th><th scope="col">{tr("G si oui", "G if yes")}</th><th scope="col">{tr("pondéré", "weighted")}</th></tr></thead>
            <tbody>
              {[tr("En retard", "Late"), tr("Plafond très utilisé", "Credit limit heavily used")].map((question, j) => {
                const split = cutAt(CLIENTS, j, 0.5);
                return <tr key={question}><th scope="row">{question}</th><td>{num(split.left.gini)}</td><td>{num(split.right.gini)}</td><td>{num(split.score)}</td></tr>;
              })}
              <tr><th scope="row">{tr("Décision", "Decision")}</th><td colSpan={3}>{tr(`départ à ${num(gini(3, 8))} : on coupe sur le retard, qui réduit le plus l'impureté`, `start at ${num(gini(3, 8))}: we cut on lateness, which reduces the impurity the most`)}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

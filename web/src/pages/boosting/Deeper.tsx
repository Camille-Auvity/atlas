import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, SKY } from "../../components/lab/view";
import { boostRun, CURVE, ROUNDS, type CurveRun, type VoteRun } from "../../lib/challenges/boosting";
import { type Ada, fitTree, splitGain, stumpSays, treeValue } from "../../lib/demos/boosting";
import type { Row } from "../../lib/demos/cart";
import { num, tiny } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { percent, retouch } from "./settings";

const knobs = (trees: number, rounds = ROUNDS.max) => ({ trees, rounds, lambda: 0, gamma: 0 });

/** What lies beyond the lesson: the idea in plain words, the formulas live, the first tree and the first stump by hand, and the pitfalls with their figures. */
export function Deeper({ eta, lambda, rows, ada }: { eta: number; lambda: number; rows: Row[]; ada: Ada }): JSX.Element {
  const mean = CURVE.train.reduce((t, p) => t + p.y, 0) / CURVE.train.length;
  const residuals = CURVE.train.map((p) => p.y - mean);
  const tree = fitTree(CURVE.train.map((p) => p.x), residuals, { depth: 1, lambda, gamma: 0 });
  const { threshold } = tree.split!;
  const sides = [true, false].map((low) => residuals.filter((_, i) => (CURVE.train[i].x <= threshold) === low));
  const gain = splitGain(sides[0], sides[1], lambda);
  const first = ada.stumps[0];
  const missed = rows.findIndex((r) => stumpSays(first, r.x) !== (r.y === 1 ? 1 : -1));
  const hit = rows.findIndex((r) => stumpSays(first, r.x) === (r.y === 1 ? 1 : -1));

  const scan = Array.from({ length: 60 }, (_, i) => (boostRun("many", knobs(i + 1)) as CurveRun).test);
  const best = scan.indexOf(Math.min(...scan)) + 1;
  const crowd = boostRun("many", knobs(ROUNDS.max)) as CurveRun;
  const labels = boostRun("labels", knobs(ROUNDS.max)) as VoteRun;
  const bare = retouch(0, 0);
  const kept = retouch(0, 0.1);

  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Un premier modèle, très simple, se trompe. On regarde ce qu’il a manqué, et on entraîne un second petit modèle sur ces seules erreurs. On ajoute sa correction, on regarde ce qui manque encore, et ainsi de suite.",
          "A first, very simple model gets things wrong. We look at what it missed, and train a second small model on those errors alone. We add its correction, look at what is still missing, and so on.")}</p>
        <p>{tr("La forêt aléatoire fait pousser de grands arbres chacun de son côté, puis moyenne leurs réponses. Le boosting fait pousser de petits arbres à la suite, chacun dépendant des précédents.",
          "A random forest grows large trees each on its own, then averages their answers. Boosting grows small trees in a row, each depending on the previous ones.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>F(x) ← F(x) + η f(x)</>} name={tr("la part gardée de chaque arbre", "the share kept of each tree")} value={num(eta, 2)} color={CORAL} />
          <span>,</span>
          <Term expr={<>feuille = Σ restes / (n + λ)</>} name={tr("le rétrécissement des feuilles", "the shrinkage of the leaves")} value={`λ = ${num(lambda, 1)}`} color={AMBER} />
          <span>,</span>
          <Term expr={<>α = ½ ln((1 − e) / e)</>} name={tr("la voix de la première souche", "the say of the first stump")} value={num(first.alpha, 3)} color={SKY} />
        </div>
        <p>{tr("Avec la perte quadratique, le gain d’une coupe vaut ½ [S_g² / (n_g + λ) + S_d² / (n_d + λ) − S² / (n + λ)], où S est la somme des restes, à gauche, à droite et au total. XGBoost la garde si ce gain dépasse γ.",
          "With the squared loss, the gain of a split is ½ [S_l² / (n_l + λ) + S_r² / (n_r + λ) − S² / (n + λ)], where S is the sum of the residuals, on the left, on the right and in total. XGBoost keeps the split if this gain exceeds γ.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr(<>Avant tout arbre, la prédiction est la moyenne : {num(mean, 3)}. Le premier arbre, à une question, coupe les restes en x = {num(threshold, 3)} :</>,
          <>Before any tree, the prediction is the mean: {num(mean, 3)}. The first tree, with one question, splits the residuals at x = {num(threshold, 3)}:</>)}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Le premier arbre à la main", "The first tree by hand")}>
            <thead><tr><td /><th scope="col">{tr("à gauche", "left")}</th><th scope="col">{tr("à droite", "right")}</th></tr></thead>
            <tbody>
              <tr><th scope="row">{tr("points", "points")}</th>{sides.map((s, i) => <td key={i}>{s.length}</td>)}</tr>
              <tr><th scope="row">{tr("somme des restes", "sum of the residuals")}</th>{sides.map((s, i) => <td key={i}>{num(s.reduce((a, b) => a + b, 0), 3)}</td>)}</tr>
              <tr><th scope="row">{tr("valeur de la feuille", "leaf value")}</th>{[0, 1].map((i) => <td key={i}>{num(treeValue(tree, threshold + (i === 0 ? -1e-6 : 1e-6)), 4)}</td>)}</tr>
            </tbody>
          </table>
        </div>
        <p>{tr(<>Le gain de cette coupe vaut {num(gain, 2)}. Avec λ = {num(lambda, 1)}, chaque feuille est la somme des restes divisée par le nombre de points plus λ.</>,
          <>The gain of this split is {num(gain, 2)}. With λ = {num(lambda, 1)}, each leaf is the sum of the residuals divided by the number of points plus λ.</>)}</p>
        <p>{tr(<>Côté AdaBoost, les {rows.length} points commencent avec le même poids, {num(1 / rows.length, 5)} :</>,
          <>On the AdaBoost side, the {rows.length} points start with the same weight, {num(1 / rows.length, 5)}:</>)}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("La première souche d’AdaBoost", "AdaBoost’s first stump")}>
            <tbody>
              <tr><th scope="row">{tr("Erreur pondérée e", "Weighted error e")}</th><td>{percent(first.error)}</td></tr>
              <tr><th scope="row">{tr("Voix α = ½ ln((1 − e) / e)", "Say α = ½ ln((1 − e) / e)")}</th><td>{num(first.alpha, 3)}</td></tr>
              <tr><th scope="row">{tr("Nouveau poids d’un point raté", "New weight of a missed point")}</th><td>{num(ada.weights[1][missed], 5)}</td></tr>
              <tr><th scope="row">{tr("Nouveau poids d’un point réussi", "New weight of a correct point")}</th><td>{num(ada.weights[1][hit], 5)}</td></tr>
            </tbody>
          </table>
        </div>
        <p>{tr("Les poids des points ratés sont multipliés par exp(α), les autres par exp(−α), puis tous sont ramenés à une somme de 1 : les points ratés pèsent alors la moitié du total.", "The weights of the missed points are multiplied by exp(α), the others by exp(−α), then all are scaled back to a sum of 1: the missed points then weigh half of the total.")}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "Pitfalls")}</h2>
        <p>{tr(
          <>Ajouter des arbres à une forêt ne la fait pas surapprendre ; en ajouter à un boosting, si. Avec des arbres de 3 questions, l’erreur sur de nouveaux points passe par un minimum de {num(Math.min(...scan), 3)} à {best} arbres, puis remonte à {num(crowd.test, 3)} après {ROUNDS.max} arbres, quand l’erreur d’entraînement tombe à {tiny(crowd.train)}.</>,
          <>Adding trees to a forest does not make it overfit; adding them to a boosting model does. With trees of 3 questions, the error on new points goes through a minimum of {num(Math.min(...scan), 3)} at {best} trees, then rises to {num(crowd.test, 3)} after {ROUNDS.max} trees, while the training error falls to {tiny(crowd.train)}.</>,
        )}</p>
        <p>{tr(
          <>Des étiquettes fausses attirent AdaBoost, qui leur donne de plus en plus de poids. Avec une étiquette sur cinq fausse, après {ROUNDS.max} souches, les étiquettes fausses portent {percent(labels.wrongWeight, 0)} du poids et {percent(labels.test)} des nouveaux points sont mal classés.</>,
          <>Wrong labels attract AdaBoost, which gives them more and more weight. With one label in five wrong, after {ROUNDS.max} stumps, the wrong labels carry {percent(labels.wrongWeight, 0)} of the weight and {percent(labels.test)} of the new points are misclassified.</>,
        )}</p>
        <p>{tr(
          <>Sans retouche, 100 arbres profonds gardent {bare.leaves} feuilles et font {num(bare.test, 3)} d’erreur sur de nouveaux points ; en refusant les coupes qui rapportent moins de γ = 0,1, ils gardent {kept.leaves} feuilles et font {num(kept.test, 3)}.</>,
          <>Left alone, 100 deep trees keep {bare.leaves} leaves and make an error of {num(bare.test, 3)} on new points; refusing the splits that gain less than γ = 0.1, they keep {kept.leaves} leaves and make {num(kept.test, 3)}.</>,
        )}</p>
        <p>{tr("Comme tout modèle fait d’arbres, un boosting ne prolonge aucune tendance au-delà des données vues.", "Like any model made of trees, boosting extends no trend beyond the data it has seen.")}</p>
      </section>
    </div>
  );
}

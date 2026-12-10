import type { JSX } from "react";
import { Link } from "react-router-dom";
import { Term } from "../../components/lab/Term";
import { CORAL, TEXT } from "../../components/lab/view";
import { forestRun, forestWeights } from "../../lib/challenges/trees";
import { forestProbability, outOfBag, probabilityOf, type Forest, type Row } from "../../lib/demos/cart";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { B, percent, points } from "./settings";
import { dmath } from "../../lib/dmath";

/** What lies beyond the lesson: the idea in plain words, the formula live, a vote counted by hand, and the pitfalls with their figures. */
export function Deeper({ rows, forest, rho, size, chosen }: { rows: Row[]; forest: Forest; rho: number; size: number; chosen: number }): JSX.Element {
  const floor = rho + (1 - rho) / size;
  const first = forest.trees.slice(0, 5).map((tree, b) => ({ b, times: forest.drawn[b][chosen], p: probabilityOf(tree, rows[chosen].x) }));
  const voted = forestProbability(forest, size, rows[chosen].x);
  const unseen = outOfBag(forest, rows, size, chosen);
  const [one, two] = [forestRun(1), forestRun(2)];
  const final = one.history[B - 1];
  const weights = forestWeights();
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Chaque arbre est entraîné sur un tirage avec remise des mêmes données : certains points y figurent plusieurs fois, environ 37 % n'y sont pas. La forêt répond par la moyenne des arbres.", "Each tree is trained on a draw with replacement of the same data: some points appear several times, about 37% are missing. The forest answers with the average of the trees.")}</p>
        <p>{tr("La moyenne ne réduit la variance que si les arbres diffèrent. En ne proposant à chaque coupe qu'une partie des variables tirée au sort, la forêt aléatoire les rend moins semblables que le simple bagging, comme des actifs peu corrélés dans un portefeuille.", "Averaging only reduces variance if the trees differ. By offering each cut only a randomly drawn part of the features, the random forest makes them less alike than plain bagging, like weakly correlated assets in a portfolio.")}</p>
        <p>{tr("Les points qu'un arbre n'a jamais vus donnent une erreur de validation gratuite, dite hors du sac. Tout cela suppose des observations indépendantes : sur des rendements mensuels, on rééchantillonne des blocs.", "The points a tree has never seen give a free validation error, called out of bag. All this assumes independent observations: on monthly returns, we resample blocks.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>Var = ρσ² + (1 − ρ)σ² / B</>} name={tr(`avec ρ = ${num(rho, 2)} et B = ${size}`, `with ρ = ${num(rho, 2)} and B = ${size}`)} value={`${num(floor, 2)} σ²`} color={CORAL} />
          <span>,</span>
          <Term expr={<>{tr("plancher quand B grandit : ρσ²", "floor as B grows: ρσ²")}</>} name={tr("ce que plus d'arbres n'enlèvent pas", "what more trees do not remove")} value={`${num(rho, 2)} σ²`} color={TEXT} />
        </div>
        <p className="muted small-text">{tr("La formule suppose des arbres de même variance σ² et de même corrélation ρ ; ρ est mesurée entre les prédictions des 30 premiers arbres sur 400 cas neufs.", "The formula assumes trees with the same variance σ² and the same correlation ρ; ρ is measured between the predictions of the first 30 trees on 400 new cases.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr(`Le point entouré, x₁ = ${num(rows[chosen].x[0], 2)} et x₂ = ${num(rows[chosen].x[1], 2)}, ${rows[chosen].y === 1 ? "en défaut" : "remboursé"}. Ce que disent les 5 premiers arbres :`, `The circled point, x₁ = ${num(rows[chosen].x[0], 2)} and x₂ = ${num(rows[chosen].x[1], 2)}, ${rows[chosen].y === 1 ? "in default" : "repaid"}. What the first 5 trees say:`)}</p>
        <div className="panel hand">
          <table aria-label={tr("Vote des arbres pour le point choisi", "The trees’ vote for the chosen point")}>
            <thead><tr><th scope="col">{tr("Arbre", "Tree")}</th><th scope="col">{tr("fois tiré", "times drawn")}</th><th scope="col">{tr("probabilité de défaut", "default probability")}</th></tr></thead>
            <tbody>
              {first.map((t) => <tr key={t.b}><th scope="row">{t.b + 1}</th><td>{t.times === 0 ? tr("0, hors du sac", "0, out of bag") : t.times}</td><td>{percent(t.p, 0)}</td></tr>)}
              <tr><th scope="row">{tr(`Moyenne de ${size}`, `Average of ${size}`)}</th><td /><td>{percent(voted)}</td></tr>
              <tr><th scope="row">{tr("Hors du sac", "Out of bag")}</th><td colSpan={2}>{unseen.trees === 0
                ? (size === 1 ? tr("le seul arbre l'a vu", "the only tree saw it") : tr(`les ${size} arbres l'ont tous vu`, `all ${size} trees saw it`))
                : tr(`${unseen.trees} arbre${unseen.trees > 1 ? "s" : ""} sur ${size} ${unseen.trees > 1 ? "ne l'ont" : "ne l'a"} jamais vu : ${percent(unseen.p)}`, `${unseen.trees} of ${size} ${unseen.trees > 1 ? "trees" : "tree"} never saw it: ${percent(unseen.p)}`)}</td></tr>
            </tbody>
          </table>
        </div>
        <p className="muted small-text">{tr("Probabilité qu'un point manque à un tirage : ", "Probability that a point is missing from a draw: ")}(1 − 1/{rows.length})<sup>{rows.length}</sup> = {num(dmath.pow(1 - 1 / rows.length, rows.length))}.</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "Pitfalls")}</h2>
        <p>{tr(
          <>Noter la forêt sur ses points d’entraînement est trompeur : elle s’y trompe sur {percent(final.training)}, contre {percent(final.oob)} hors du sac et {percent(final.test)} sur du neuf, parce que chaque point a été appris par la plupart des arbres.</>,
          <>Scoring the forest on its training points is misleading: it is wrong on {percent(final.training)} of them, against {percent(final.oob)} out of bag and {percent(final.test)} on new data, because every point was learned by most of the trees.</>,
        )}</p>
        <p>{tr(
          <>Garder toutes les variables à chaque coupe, c’est du bagging : la corrélation entre arbres vaut {num(two.rho, 2)}, contre {num(one.rho, 2)} avec une variable tirée au sort, et l’erreur sur du neuf {percent(two.history[B - 1].test)} contre {percent(final.test)}.</>,
          <>Keeping every feature at each cut is bagging: the correlation between trees is {num(two.rho, 2)}, against {num(one.rho, 2)} with one feature drawn at random, and the error on new data {percent(two.history[B - 1].test)} against {percent(final.test)}.</>,
        )}</p>
        <p>{tr(
          <>L’importance par impureté donne {percent(weights.impurity[2] + weights.impurity[3], 0)} du poids à deux colonnes de pur hasard. Par permutation sur du neuf, les mélanger change l’erreur de {num(weights.permutation[2] * 100, 1)} et {num(weights.permutation[3] * 100, 1)} points ({points(weights.permutation[2])}, {points(weights.permutation[3])}) : elles ne servent à rien.</>,
          <>Importance by impurity gives {percent(weights.impurity[2] + weights.impurity[3], 0)} of the weight to two columns of pure noise. By permutation on new data, shuffling them changes the error by {num(weights.permutation[2] * 100, 1)} and {num(weights.permutation[3] * 100, 1)} points ({points(weights.permutation[2])}, {points(weights.permutation[3])}): they are useless.</>,
        )}</p>
        <p>{tr(
          <>La forêt est une moyenne d’arbres, donc une fonction en escalier fine : elle ne prolonge pas une tendance au-delà des points observés. Pour un seul arbre à lire, voir <Link to="/arbre-de-decision">l’arbre de décision</Link> ; pour la moyenne sans le tirage des variables, <Link to="/bagging">le bagging</Link>.</>,
          <>The forest is an average of trees, hence a fine step function: it does not extend a trend beyond the observed points. For a single tree to read, see <Link to="/arbre-de-decision">the decision tree</Link>; for the average without the draw of features, <Link to="/bagging">bagging</Link>.</>,
        )}</p>
      </section>
    </div>
  );
}

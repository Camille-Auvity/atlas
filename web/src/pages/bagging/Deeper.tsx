import type { JSX } from "react";
import { Link } from "react-router-dom";
import { Term } from "../../components/lab/Term";
import { CORAL, TEXT } from "../../components/lab/view";
import { bagged, blockSpread, error, fit, FULL, SETS, SIZE, SLIDE_DRAWS, spread, TRAIN, trueSpread, unseen } from "../../lib/demos/bagging";
import { num, tiny } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { EACH, three } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the formula live, the slides' example, how much averaging helps, and the pitfalls with their figures. */
export function Deeper({ size, looked, left }: { size: number; looked: number; left: number }): JSX.Element {
  const deep = spread(FULL, 1);
  const averaged = spread(FULL, EACH);
  const stump = spread(1, 1);
  const stumps = spread(1, EACH);
  const line = error(fit(TRAIN, "line"));
  const lines = error(bagged("line", 100).value);
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Un modèle très souple change beaucoup quand l’échantillon change un peu. Avec d’autres échantillons, on pourrait en apprendre plusieurs et faire la moyenne ; on n’en a qu’un.",
          "A very flexible model changes a lot when the sample changes a little. With other samples, you could train several and average them; you have only one.")}</p>
        <p>{tr("Le bootstrap en fabrique d’autres : on tire n observations parmi les n, avec remise. Certaines reviennent plusieurs fois, d’autres manquent.",
          "The bootstrap makes others: you draw n observations out of n, with replacement. Some come back several times, others are missing.")}</p>
        <p>{tr("Le bagging apprend un modèle sur chaque tirage, puis fait la moyenne des réponses. En classement, on moyenne les probabilités ou on prend le vote de la majorité.",
          "Bagging trains a model on each draw, then averages the answers. In classification, you average the probabilities or take the majority vote.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <p>{tr("La probabilité qu’une observation donnée manque à un tirage, avec la taille d’échantillon de l’étape 1.", "The probability that a given observation is missing from a draw, with the sample size of step 1.")}</p>
        <div className="formula panel">
          <Term expr={<>(1 − 1/n)ⁿ</>} name={tr(`avec n = ${size}`, `with n = ${size}`)} value={three(unseen(size))} color={CORAL} />
          <span>,</span>
          <Term expr={<>{tr("tirage n°", "draw #")} {looked}</>} name={tr("la part des clients qui lui manquent", "the share of clients missing from it")} value={three(left)} color={TEXT} />
        </div>
        <p>{tr(`Quand n grandit, la formule tend vers 1/e ≈ 0,368. La moyenne de B modèles s’écrit f(x) = (f₁(x) + … + f_B(x)) / B.`, `As n grows, the formula tends to 1/e ≈ 0.368. The average of B models is written f(x) = (f₁(x) + … + f_B(x)) / B.`)}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <div className="panel hand">
          <table className="fit words" aria-label={tr("Quatre tirages de six maisons, comme sur les diapositives", "Four draws of six houses, as on the slides")}>
            <thead><tr><th scope="col">{tr("tirage", "draw")}</th><th scope="col">{tr("maisons tirées", "houses drawn")}</th><th scope="col">{tr("jamais vues", "never seen")}</th></tr></thead>
            <tbody>{SLIDE_DRAWS.map((d, i) => <tr key={d.drawn}><th scope="row">{i + 1}</th><td>{d.drawn}</td><td>{d.missed}</td></tr>)}</tbody>
          </table>
        </div>
        <p>{tr(
          <>La maison B n’est vue ni par le modèle 1 ni par le modèle 4 : eux seuls la jugent comme une maison neuve. C’est l’idée de <Link to="/foret-aleatoire">l’erreur hors du sac, sur la fiche Forêt aléatoire</Link>.</>,
          <>House B is seen by neither model 1 nor model 4: only they judge it as a new house. This is the idea of <Link to="/foret-aleatoire">the out-of-bag error, in the Random forest entry</Link>.</>,
        )}</p>
        <p>{tr("La diapositive vérifie aussi le bootstrap sur la part de défauts de 21 000 clients : un écart-type de 0,0028 sur 1 000 tirages, contre 0,0029 par la formule.",
          "The slide also checks the bootstrap on the share of defaults of 21,000 clients: a standard deviation of 0.0028 over 1,000 draws, against 0.0029 by the formula.")}</p>
      </section>
      <section>
        <h2>{tr("Combien la moyenne aide", "How much averaging helps")}</h2>
        <p>{tr("Si les B modèles ont la même variance σ² et une corrélation ρ deux à deux, la variance de leur moyenne vaut ρσ² + (1 − ρ)σ²/B. Beaucoup de modèles enlèvent le second terme, jamais le premier.", "If the B models have the same variance σ² and a pairwise correlation ρ, the variance of their average is ρσ² + (1 − ρ)σ²/B. Many models remove the second term, never the first.")}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("La part de la variance d’un arbre qui reste après la moyenne", "The share of a tree’s variance that is left after averaging")}>
            <thead><tr><th scope="col">B</th>{[0, 0.3, 0.6, 0.9].map((r) => <th key={r} scope="col">ρ = {num(r, 1)}</th>)}</tr></thead>
            <tbody>{[1, 10, 100].map((b) => <tr key={b}><th scope="row">{b}</th>{[0, 0.3, 0.6, 0.9].map((r) => <td key={r}>{num(r + (1 - r) / b, 2)}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <p>{tr(
          <>Sur les {SETS} échantillons de la fiche, un arbre profond a une variance de {three(deep.variance)}, la moyenne de {EACH} arbres de {three(averaged.variance)}. Le biais² reste petit : {tiny(deep.bias2)} pour un arbre, {tiny(averaged.bias2)} pour la moyenne, qui y perd même un peu. La variance ne tombe pas à zéro : les tirages se recouvrent et les arbres se ressemblent. La forêt aléatoire cherche à les rendre moins semblables.</>,
          <>Over the {SETS} samples of the entry, a deep tree has a variance of {three(deep.variance)}, the average of {EACH} trees {three(averaged.variance)}. The squared bias stays small: {tiny(deep.bias2)} for one tree, {tiny(averaged.bias2)} for the average, which even loses a little. The variance does not fall to zero: the draws overlap and the trees look alike. The random forest tries to make them less alike.</>,
        )}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "Pitfalls")}</h2>
        <p>{tr(
          <>La moyenne n’enlève pas le biais. Avec des arbres à une seule coupe, le biais² passe de {three(stump.bias2)} à {three(stumps.bias2)} seulement.</>,
          <>Averaging does not remove bias. With one-split trees, the squared bias goes from {three(stump.bias2)} to only {three(stumps.bias2)}.</>,
        )}</p>
        <p>{tr(
          <>Le plus profond n’est pas forcément le meilleur. Sur les {SIZE} points de la fiche, la moyenne de 100 arbres à 3 niveaux se trompe de {three(error(bagged(3, 100).value))}, celle de 100 arbres profonds de {three(error(bagged(FULL, 100).value))}, sur des points neufs.</>,
          <>The deepest is not necessarily the best. On the {SIZE} points of the entry, the average of 100 3-level trees is off by {three(error(bagged(3, 100).value))}, that of 100 deep trees by {three(error(bagged(FULL, 100).value))}, on new points.</>,
        )}</p>
        <p>{tr(
          <>Moyenner un modèle stable ne change presque rien : avec une droite, l’erreur passe de {three(line)} à {three(lines)}.</>,
          <>Averaging a stable model changes almost nothing: with a line, the error goes from {three(line)} to {three(lines)}.</>,
        )}</p>
        <p>{tr(
          <>Le bootstrap suppose des observations indépendantes. Sur la série mensuelle de l’étape 5, tirée mois par mois, il annonce un écart-type de {three(blockSpread(1))} pour la moyenne, alors que le vrai vaut {three(trueSpread())}. Par blocs de 12 mois il annonce {three(blockSpread(12))} : mieux, sans être exact, et la longueur des blocs reste un choix.</>,
          <>The bootstrap assumes independent observations. On the monthly series of step 5, drawn month by month, it reports a standard deviation of {three(blockSpread(1))} for the mean, while the true one is {three(trueSpread())}. With blocks of 12 months it reports {three(blockSpread(12))}: better, without being exact, and the block length remains a choice.</>,
        )}</p>
        <p>{tr("La moyenne d’arbres reste une fonction en escalier : au-delà des points observés, elle demeure plate.", "An average of trees is still a step function: beyond the observed points, it stays flat.")}</p>
      </section>
    </div>
  );
}

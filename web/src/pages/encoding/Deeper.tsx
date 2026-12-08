import type { JSX } from "react";
import { Link } from "react-router-dom";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, MINT, SKY } from "../../components/lab/view";
import { hood } from "../../lib/challenges/encoding";
import { CATEGORIES, HANDLINGS, MEANS, NOISE, trial, UNSEEN, unseenTrial } from "../../lib/demos/encoding";
import { tr } from "../../lib/i18n";
import { HANDLING_OPTIONS, k } from "./settings";

/** What lies beyond the lesson: the formula live, the six ways of writing, the neighborhood never seen, and the pitfalls. */
export function Deeper(): JSX.Element {
  const onehot = trial("onehot");
  const drop = trial("drop");
  const centre = CATEGORIES.indexOf("Centre");
  return (
    <div className="explain course">
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <p>{tr(`Avec une colonne par quartier, le prix donné à « Centre » est son coefficient. Avec une constante et une colonne de moins, c’est la constante plus son coefficient, la constante étant le prix du quartier laissé de côté (« ${CATEGORIES[0]} »).`,
          `With one column per neighborhood, the price given to “${hood("Centre")}” is its coefficient. With an intercept and one column fewer, it is the intercept plus its coefficient, the intercept being the price of the neighborhood left out (“${hood(CATEGORIES[0])}”).`)}</p>
        <div className="formula panel">
          <Term expr={tr(<>β<sub>Centre</sub></>, <>β<sub>{hood("Centre")}</sub></>)} name={tr("le coefficient, une colonne par quartier", "the coefficient, one column per neighborhood")} value={k(onehot.beta[centre])} color={CORAL} />
          <span>=</span>
          <Term expr={<>β<sub>0</sub></>} name={tr("la constante, quartier laissé de côté", "the intercept, neighborhood left out")} value={k(drop.beta[0])} color={SKY} />
          <span>+</span>
          <Term expr={tr(<>β<sub>Centre</sub></>, <>β<sub>{hood("Centre")}</sub></>)} name={tr("l’écart avec ce quartier", "the gap from that neighborhood")} value={k(drop.beta[centre])} color={AMBER} />
          <span>=</span>
          <Term expr={<>ŷ</>} name={tr("le prix donné à « Centre »", `the price given to “${hood("Centre")}”`)} value={k(drop.beta[0] + drop.beta[centre])} color={MINT} />
        </div>
      </section>
      <section>
        <h2>{tr("Plusieurs écritures", "Several ways of writing")}</h2>
        <p>{tr(`Les mêmes ventes d’entraînement, le même modèle de droite, six quartiers écrits de six façons. L’erreur est mesurée sur 600 ventes nouvelles ; le hasard seul en coûte ${k(NOISE)}.`,
          `The same training sales, the same line model, six neighborhoods written six ways. The error is measured on 600 new sales; chance alone costs ${k(NOISE)}.`)}</p>
        <div className="panel hand">
          <table aria-label={tr("L’erreur selon l’écriture du quartier", "The error by way of writing the neighborhood")}>
            <thead>
              <tr>
                <th scope="col">{tr("Écriture", "Way of writing")}</th><th scope="col">{tr("colonnes", "columns")}</th>
                <th scope="col">{tr("indépendantes", "independent")}</th><th scope="col">{tr("erreur", "error")}</th>
              </tr>
            </thead>
            <tbody>
              {([
                [tr("un nombre, ordre alphabétique", "one number, alphabetical order"), "codes", "alphabetical"],
                [tr("un nombre, ordre au hasard", "one number, random order"), "codes", "shuffled"],
                [tr("un nombre, du moins cher au plus cher", "one number, cheapest to most expensive"), "codes", "price"],
                [tr("une colonne par quartier", "one column per neighborhood"), "onehot", "alphabetical"],
                [tr("une colonne de moins et une constante", "one column fewer and an intercept"), "drop", "alphabetical"],
                [tr("toutes les colonnes et une constante", "all the columns and an intercept"), "trap", "alphabetical"],
              ] as const).map(([name, s, o]) => {
                const t = trial(s, o);
                return <tr key={name}><th scope="row">{name}</th><td>{t.columns}</td><td>{t.rank}</td><td>{k(t.test)}</td></tr>;
              })}
            </tbody>
          </table>
        </div>
        <p>{tr(`Les prix réels moyens des quartiers sont ${CATEGORIES.map((name, i) => `${name} ${k(MEANS[i])}`).join(", ")} : ils ne montent pas avec l’ordre alphabétique, et une droite sur les numéros ne peut pas les suivre. Rangés du moins cher au plus cher, les numéros les suivent presque, au prix d’avoir utilisé les prix à prédire pour choisir l’ordre.`,
          `The true mean prices of the neighborhoods are ${CATEGORIES.map((name, i) => `${hood(name)} ${k(MEANS[i])}`).join(", ")}: they do not rise with the alphabetical order, and a line on the numbers cannot follow them. Ordered from cheapest to most expensive, the numbers almost follow them, at the cost of having used the prices to predict in order to choose the order.`)}</p>
      </section>
      <section>
        <h2>{tr("Un quartier jamais vu", "A neighborhood never seen")}</h2>
        <p>{tr(`Quand le quartier « ${CATEGORIES[UNSEEN]} » n’a aucune vente d’entraînement, il faut décider à l’avance ce que le modèle répond.`,
          `When the neighborhood “${hood(CATEGORIES[UNSEEN])}” has no training sale, you have to decide in advance what the model answers.`)}</p>
        <div className="panel hand">
          <table aria-label={tr("Ce que le modèle répond pour un quartier jamais vu", "What the model answers for a neighborhood never seen")}>
            <thead><tr><th scope="col">{tr("Réponse", "Answer")}</th><th scope="col">{tr("prix annoncé", "price announced")}</th><th scope="col">{tr("erreur", "error")}</th></tr></thead>
            <tbody>
              {HANDLINGS.map((h) => {
                const u = unseenTrial(h);
                return <tr key={h}><th scope="row">{HANDLING_OPTIONS.find(([id]) => id === h)![1]}</th><td>{k(u.said)}</td><td>{k(u.error)}</td></tr>;
              })}
            </tbody>
          </table>
        </div>
        <p>{tr("Des zéros partout valent un prix de zéro. Le quartier de référence donne le prix d’un quartier qui n’a rien à voir. Le prix moyen est une réponse que l’on peut défendre : elle se trompe, mais sans absurdité.",
          "Zeros everywhere amount to a price of zero. The reference neighborhood gives the price of a neighborhood that has nothing to do with it. The average price is an answer you can defend: it is wrong, but not absurd.")}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "Pitfalls")}</h2>
        <p>{tr("Le piège des variables indicatrices. Toutes les colonnes et une constante : les colonnes s’additionnent en la constante, il y a une infinité de coefficients pour les mêmes prix, et aucun n’a de sens pris seul. On retire une colonne, ou la constante.",
          "The dummy variable trap. All the columns and an intercept: the columns add up to the intercept, there are infinitely many coefficients for the same prices, and none makes sense taken alone. You drop one column, or the intercept.")}</p>
        <p>{tr("Un ordre qu’on invente. Numéroter ne convient qu’à une catégorie ordonnée. Les méthodes à arbres s’en accommodent mieux, parce qu’elles coupent sur les valeurs sans supposer d’écarts réguliers.",
          "An order you invent. Numbering suits only an ordered category. Tree methods cope better, because they split on values without assuming regular gaps.")}</p>
        <p>{tr("Les catégories rares. Estimer le prix d’un quartier sur deux ventes donne un nombre qui change beaucoup d’un échantillon à l’autre. Le rapprocher de la moyenne générale le calme, au prix d’un biais ; regrouper les rares dans « autre » est plus simple encore.",
          "Rare categories. Estimating a neighborhood’s price from two sales gives a number that changes a lot from one sample to another. Pulling it toward the overall mean calms it, at the cost of some bias; grouping the rare ones into “other” is simpler still.")}</p>
        <p>{tr("La moyenne de la cible. Écrire chaque commune par le prix moyen de ses ventes semble donner une colonne très informative ; si la vente est dans sa propre moyenne, le modèle y retrouve la réponse. On calcule la moyenne sans la vente (par parts), ou on la rapproche de la moyenne générale.",
          "The target mean. Writing each town by the mean price of its sales seems to give a very informative column; if the sale is in its own mean, the model finds the answer there. You compute the mean without the sale (by folds), or pull it toward the overall mean.")}</p>
        <p>{tr("L’écriture est apprise sur l’entraînement, comme la mise à l’échelle : les colonnes, les moyennes et les quartiers connus font partie du modèle.",
          "The way of writing is learned on the training set, like feature scaling: the columns, the means and the known neighborhoods are part of the model.")}</p>
        <p className="muted small-text">{tr(<>Voir aussi <Link to="/mise-a-l-echelle">la mise à l’échelle</Link> · <Link to="/regression-logistique">la régression logistique</Link> · <Link to="/ridge">la régression ridge</Link>.</>,
          <>See also <Link to="/mise-a-l-echelle">feature scaling</Link> · <Link to="/regression-logistique">logistic regression</Link> · <Link to="/ridge">ridge regression</Link>.</>)}</p>
      </section>
    </div>
  );
}

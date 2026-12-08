import type { JSX } from "react";
import { Link } from "react-router-dom";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, MINT, SKY } from "../../components/lab/view";
import { EXTREME } from "../../lib/challenges/scaling";
import { column, DEPTH, K, LAMBDA, methods, TRAIN, TYPICAL, UNITS } from "../../lib/demos/scaling";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { euros, METHODS, percent } from "./settings";

/** What lies beyond the lesson: the formula live, the ways of writing, who is sensitive, and the pitfalls. */
export function Deeper({ extreme }: { extreme: number }): JSX.Element {
  const live = column("zscore", extreme);
  return (
    <div className="explain course">
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <p>{tr(<>Pour un revenu de {euros(TYPICAL)}, avec les clients de la leçon{extreme ? " et leur client hors norme" : ""} :</>, <>For an income of {euros(TYPICAL)}, with the clients of the lesson{extreme ? " and their outlier client" : ""}:</>)}</p>
        <div className="formula panel">
          <Term expr={<>x</>} name={tr("le revenu", "the income")} value={euros(TYPICAL)} color={AMBER} />
          <span>,</span>
          <Term expr={<>μ</>} name={tr("la moyenne d’entraînement", "the training mean")} value={euros(live.column.shift)} color={SKY} />
          <span>,</span>
          <Term expr={<>σ</>} name={tr("l’écart-type d’entraînement", "the training standard deviation")} value={euros(live.column.scale)} color={CORAL} />
          <span>,</span>
          <Term expr={<>(x − μ) / σ</>} name={tr("le revenu standardisé", "the standardized income")} value={num(live.typical, 3)} color={MINT} />
        </div>
      </section>
      <section>
        <h2>{tr("Plusieurs écritures", "Several ways of writing")}</h2>
        <p>{tr(<>Le même revenu, selon la façon d’écrire la colonne des {TRAIN.length} clients d’entraînement. Rogner remplace d’abord tout revenu en deçà du repère des 1 % ou au-delà de celui des 99 % par ce repère.</>,
          <>The same income, depending on how the column of the {TRAIN.length} training clients is written. Clipping first replaces any income below the 1% mark or above the 99% mark with that mark.</>)}</p>
        <div className="panel hand">
          <table aria-label={tr(`Le revenu de ${euros(TYPICAL)} selon l’écriture`, `The income of ${euros(TYPICAL)} by writing`)}>
            <thead><tr><th scope="col">{tr("Écriture", "Writing")}</th><th scope="col">{tr("sans client hors norme", "without an outlier client")}</th><th scope="col">{tr(<>avec un client à {euros(EXTREME)}</>, <>with a client at {euros(EXTREME)}</>)}</th></tr></thead>
            <tbody>
              {([["zscore", tr("centrée-réduite", "standardized")], ["minmax", tr("entre 0 et 1", "between 0 and 1")], ["clipped", tr("rognée, puis centrée-réduite", "clipped, then standardized")]] as const).map(([w, name]) => (
                <tr key={w}><th scope="row">{name}</th><td>{num(column(w, 0).typical, 3)}</td><td>{num(column(w, EXTREME).typical, 3)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>{tr("Qui y est sensible", "Who is sensitive to it")}</h2>
        <div className="panel hand">
          <table aria-label={tr("Qui est sensible à l’échelle", "Who is sensitive to scale")}>
            <thead><tr><th scope="col">{tr("Méthode", "Method")}</th><th scope="col">{tr("ce qu’elle regarde", "what it looks at")}</th><th scope="col">{tr("mettre à l’échelle ?", "scale it?")}</th></tr></thead>
            <tbody>
              {([
                [tr("k plus proches voisins", "k-nearest neighbors"), tr("des distances", "distances"), true],
                [tr("Machine à vecteurs de support", "Support vector machine"), tr("des distances", "distances"), true],
                ["k-means", tr("des distances aux centres", "distances to the centers"), true],
                [tr("Analyse en composantes principales", "Principal component analysis"), tr("des variances", "variances"), true],
                [tr("Ridge et lasso", "Ridge and lasso"), tr("la taille des coefficients", "the size of the coefficients"), true],
                [tr("Réseau de neurones", "Neural network"), tr("la forme de la vallée à descendre", "the shape of the valley to descend"), true],
                [tr("Moindres carrés (prédictions)", "Least squares (predictions)"), tr("des coefficients libres, qui compensent l’unité", "free coefficients, which make up for the unit"), false],
                [tr("Arbres et forêts", "Trees and forests"), tr("l’ordre des valeurs", "the order of the values"), false],
              ] as const).map(([method, what, needed]) => <tr key={method}><th scope="row">{method}</th><td>{what}</td><td>{needed ? tr("oui", "yes") : tr("non", "no")}</td></tr>)}
            </tbody>
          </table>
        </div>
        <p>{tr(<>Sur les clients simulés, {K} voisins, une ridge de pénalité {LAMBDA}, la même droite sans pénalité et un arbre de profondeur {DEPTH} :</>, <>On the simulated clients, {K} neighbors, a ridge with penalty {LAMBDA}, the same line without a penalty and a tree of depth {DEPTH}:</>)}</p>
        <div className="panel hand">
          <table aria-label={tr("L’erreur de quatre méthodes selon l’unité", "The error of four methods by unit")}>
            <thead><tr><th scope="col">{tr("Revenu", "Income")}</th><th scope="col">{tr("voisins", "neighbors")}</th><th scope="col">ridge</th><th scope="col">{tr("sans pénalité", "no penalty")}</th><th scope="col">{tr("arbre", "tree")}</th></tr></thead>
            <tbody>
              {[...UNITS.map((u, i) => [tr(`en ${["euros", "milliers", "millions"][i]}`, `in ${["euros", "thousands", "millions"][i]}`), methods(u, false)] as const), [tr("standardisé", "standardized"), methods(1, true)] as const].map(([name, found]) => (
                <tr key={name}><th scope="row">{name}</th>{METHODS.map(([method]) => <td key={method}>{percent(found.errors[method])}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>{tr("Séance 5 : un réseau entraîné sur les données brutes de crédit atteint 77,2 % de bonnes réponses, sous les 77,9 % qu’on obtient sans jamais prévoir de défaut, avec une AUC de 0,59 et 2,5 % des défauts détectés. Le même réseau sur données standardisées atteint une AUC de 0,755.", "Session 5: a network trained on the raw credit data reaches 77.2% correct answers, below the 77.9% you get by never predicting a default, with an AUC of 0.59 and 2.5% of defaults detected. The same network on standardized data reaches an AUC of 0.755.")}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "Pitfalls")}</h2>
        <p>{tr("La fuite d’information. Calculer la moyenne et l’écart-type sur toutes les lignes avant de couper en entraînement et test fait entrer le test dans le modèle. Enchaînez la mise à l’échelle et le modèle, pour qu’elle soit réapprise sur l’entraînement seul.",
          "Information leakage. Computing the mean and standard deviation on all rows before splitting into training and test lets the test set into the model. Chain the scaling and the model, so that it is relearned on the training set alone.")}</p>
        <p>{tr("Le client hors norme. Une erreur de saisie se corrige. Une vraie valeur extrême se garde ; on peut la rogner, avec des repères calculés sur l’entraînement, au prix de la queue de la distribution, puisque au-delà du repère toutes les valeurs se lisent pareil. La séance 1 y voit un compromis entre biais et variance.",
          "The outlier client. A typing error is corrected. A truly extreme value is kept; you can clip it, with marks computed on the training set, at the cost of the tail of the distribution, since beyond the mark all values read the same. Session 1 sees a trade-off between bias and variance in it.")}</p>
        <p>{tr("Entre 0 et 1, seulement à l’entraînement. Un nouveau revenu plus haut que tous les anciens s’écrit au-delà de 1.", "Between 0 and 1, on the training set only. A new income higher than all the old ones is written beyond 1.")}</p>
        <p className="muted small-text">{tr(<>Voir aussi <Link to="/k-plus-proches-voisins">les plus proches voisins</Link> · <Link to="/ridge">la régression ridge</Link> · <Link to="/acp">l’ACP</Link> · <Link to="/reseau-de-neurones">le réseau de neurones</Link>.</>,
          <>See also <Link to="/k-plus-proches-voisins">k-nearest neighbors</Link> · <Link to="/ridge">ridge regression</Link> · <Link to="/acp">PCA</Link> · <Link to="/reseau-de-neurones">the neural network</Link>.</>)}</p>
      </section>
    </div>
  );
}

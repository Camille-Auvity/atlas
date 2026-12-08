import type { JSX } from "react";
import { Link } from "react-router-dom";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, MINT, SKY } from "../../components/lab/view";
import { residualLoss } from "../../lib/demos/losses";
import { tr } from "../../lib/i18n";
import { fixed, HAND, MEAN, MEDIAN, short, spent, WHICH } from "./settings";

/** What lies beyond the lesson: the formula live, which loss to choose, the hand computation, and the pitfalls. */
export function Deeper({ miss, delta }: { miss: number; delta: number }): JSX.Element {
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Un barème de correction : il dit combien de points coûte chaque faute. L’élève qui le connaît ne s’y prend pas de la même façon selon qu’une grosse faute compte double ou cent fois plus qu’une petite.", "A marking scheme: it says how many points each mistake costs. A student who knows it does not go about things the same way whether a big mistake counts double or a hundred times more than a small one.")}</p>
        <p>{tr("Un modèle fait de même : on lui donne une perte L(y, ŷ), jamais négative, et il cherche les réglages dont la moyenne sur les observations, le risque empirique (1/n) Σ L, est la plus petite.", "A model does the same: you give it a loss L(y, ŷ), never negative, and it looks for the settings whose average over the observations, the empirical risk (1/n) Σ L, is smallest.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>r = y − ŷ</>} name={tr("l’écart du point à la droite des autres", "the gap between the point and the others’ line")} value={fixed(miss, 2)} color={SKY} />
          <span>,</span>
          <Term expr={<>r²</>} name={tr("son coût au carré", "its squared cost")} value={fixed(residualLoss("squared", miss, delta), 2)} color={CORAL} />
          <span>,</span>
          <Term expr={<>|r|</>} name={tr("son coût en valeur absolue", "its absolute cost")} value={fixed(residualLoss("absolute", miss, delta), 2)} color={MINT} />
          <span>,</span>
          <Term expr={<>H(r)</>} name={tr(`son coût selon Huber, seuil ${short(delta)}`, `its Huber cost, threshold ${short(delta)}`)} value={fixed(residualLoss("huber", miss, delta), 2)} color={AMBER} />
        </div>
        <p>{tr("Huber vaut r² tant que |r| ne dépasse pas son seuil δ, puis δ (2|r| − δ) : une droite qui prolonge la courbe sans cassure. Beaucoup l’écrivent divisée par deux, ce qui choisit la même droite.", "Huber equals r² as long as |r| does not exceed its threshold δ, then δ (2|r| − δ): a straight line that continues the curve without a kink. Many write it halved, which picks the same line.")}</p>
        <p>{tr(<>Pour classer, avec y = +1 ou −1 et un score s, tout se lit sur la marge m = y · s : charnière max(0, 1 − m), logistique ln(1 + e<sup>−m</sup>), au carré (1 − m)².</>, <>For classification, with y = +1 or −1 and a score s, everything reads off the margin m = y · s: hinge max(0, 1 − m), logistic ln(1 + e<sup>−m</sup>), squared (1 − m)².</>)}</p>
      </section>
      <section>
        <h2>{tr("Quelle perte choisir, et quand", "Which loss to choose, and when")}</h2>
        <div className="panel hand">
          <table className="fit words" aria-label={tr("Quelle perte choisir, et quand", "Which loss to choose, and when")}>
            <thead><tr><th scope="col">situation</th><th scope="col">{tr("perte", "loss")}</th><th scope="col">{tr("ce que le modèle vise", "what the model aims for")}</th></tr></thead>
            <tbody>{WHICH.map(([situation, loss, aim]) => <tr key={situation}><th scope="row">{situation}</th><td>{loss}</td><td>{aim}</td></tr>)}</tbody>
          </table>
        </div>
        <p>{tr(<>La séance 1 le dit de la perte au carré : la meilleure réponse possible est alors la moyenne de y sachant x. Et la question à se poser d’abord est celle du métier : quelles erreurs coûtent cher ? Voir <Link to="/precision-rappel">précision, rappel et F1</Link>.</>, <>Session 1 says it of the squared loss: the best possible answer is then the mean of y given x. And the first question to ask is the business one: which errors are costly? See <Link to="/precision-rappel">precision, recall and F1</Link>.</>)}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr(`Il faut donner une seule réponse pour cinq valeurs : 1, 2, 3, 4 et 100. Leur moyenne vaut ${MEAN}, leur médiane ${MEDIAN}.`, `You must give a single answer for five values: 1, 2, 3, 4 and 100. Their mean is ${MEAN}, their median ${MEDIAN}.`)}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Une seule réponse pour 1, 2, 3, 4 et 100", "A single answer for 1, 2, 3, 4 and 100")}>
            <thead><tr><th scope="col">{tr("ce que l’on paie", "what you pay")}</th><th scope="col">{tr(`en répondant ${MEAN}`, `answering ${MEAN}`)}</th><th scope="col">{tr(`en répondant ${MEDIAN}`, `answering ${MEDIAN}`)}</th></tr></thead>
            <tbody>
              {HAND.map(([name, loss]) => <tr key={loss}><th scope="row">{name}</th><td className="whole">{spent(loss, MEAN)}</td><td className="whole">{spent(loss, MEDIAN)}</td></tr>)}
            </tbody>
          </table>
        </div>
        <p>{tr("Au carré, la moyenne gagne : elle accepte de manquer tout le monde pour se rapprocher de 100. En valeur absolue comme avec Huber, la médiane gagne largement.", "With the squared loss, the mean wins: it accepts missing everyone to get closer to 100. With the absolute loss, as with Huber, the median wins by a wide margin.")}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "Pitfalls")}</h2>
        <p>{tr("La perte 0/1 est celle qu’on compte à la fin, mais sa pente est nulle presque partout : on ne peut pas la descendre.", "The 0/1 loss is the one you count at the end, but its slope is zero almost everywhere: you cannot descend it.")}</p>
        <p>{tr("Deux pertes différentes ne se comparent pas par leurs valeurs : pour départager deux modèles, mesurez-les avec la même.", "Two different losses cannot be compared by their values: to choose between two models, measure them with the same one.")}</p>
        <p>{tr("La perte absolue et celle de Huber protègent d’une réponse aberrante, pas d’un point isolé loin des autres en x : celui-là peut encore emporter la droite.", "The absolute and Huber losses protect against an outlying answer, not against a point far from the others in x: that one can still drag the line away.")}</p>
        <p>{tr("L’entropie croisée n’a pas de plafond : une seule réponse sûre et fausse peut peser plus que toutes les autres dans la moyenne.", "Cross-entropy has no ceiling: a single answer that is confident and wrong can weigh more than all the others in the average.")}</p>
        <p>{tr("L’erreur au carré sur une probabilité, le score de Brier, reste une bonne note pour juger un modèle. C’est pour apprendre derrière une sigmoïde qu’elle gêne.", "The squared error on a probability, the Brier score, remains a good grade for judging a model. It is for learning behind a sigmoid that it gets in the way.")}</p>
        <p className="muted small-text">{tr(<>Voir aussi <Link to="/regression-lineaire">la régression linéaire</Link> · <Link to="/svm">les vecteurs de support</Link> · <Link to="/neurone">un neurone seul</Link>.</>,
          <>See also <Link to="/regression-lineaire">linear regression</Link> · <Link to="/svm">support vectors</Link> · <Link to="/neurone">a single neuron</Link>.</>)}</p>
      </section>
    </div>
  );
}

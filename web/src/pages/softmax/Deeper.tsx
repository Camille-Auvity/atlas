import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, MINT } from "../../components/lab/view";
import { CLASSES } from "../../lib/challenges/softmax";
import { softmax } from "../../lib/demos/softmax";
import { num, percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { APPLIED, type Done, mostLikely, percent, written } from "./settings";
import { dmath } from "../../lib/dmath";

/** What lies beyond the lesson: the idea in plain words, the formula live, the reader's scores by hand, and the pitfalls. */
export function Deeper({ given, done }: { given: number[]; done: Done }): JSX.Element {
  const z = given.map(APPLIED[done]);
  const shares = softmax(z);
  const top = mostLikely(shares);

  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Chaque classe a sa propre addition pondérée des caractéristiques : son score. Le plus grand score désigne la classe ; softmax dit de combien, en probabilités.", "Each class has its own weighted sum of the features: its score. The largest score picks the class; softmax says by how much, in probabilities.")}</p>
        <p>{tr("Avec deux classes, c’est exactement la régression logistique, appliquée à l’écart entre les deux scores.", "With two classes, it is exactly logistic regression, applied to the gap between the two scores.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>pₖ = exp(zₖ / T) / Σ exp(z<sub>j</sub> / T)</>} name={tr("la probabilité de la classe en tête, avec T = 1", "the probability of the top class, with T = 1")} value={percent(shares[top])} color={MINT} />
          <span>,</span>
          <Term expr={<>zₖ = wₖ · x + bₖ</>} name={tr("le score de la classe en tête", "the score of the top class")} value={num(z[top], 1)} color={AMBER} />
          <span>,</span>
          <Term expr={<>{tr("perte", "loss")} = −ln p({tr("vraie classe", "true class")})</>} name={tr("si la classe en tête est la bonne", "if the top class is the right one")} value={num(-dmath.log(shares[top]), 3)} color={CORAL} />
        </div>
        <p>{tr("La température T ne change jamais la classe en tête : elle règle seulement l’assurance avec laquelle on l’annonce. C’est le même réglage que celui des modèles de langage.", "The temperature T never changes the top class: it only sets how confidently it is announced. It is the same setting as in language models.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr("L’exponentielle de chaque score, puis la part de chacune dans la somme. Les scores sont ceux de la première étape.", "The exponential of each score, then the share of each in the sum. The scores are those of the first step.")}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Le calcul à la main", "The calculation by hand")}>
            <thead><tr><th scope="col">{tr("classe", "class")}</th><th scope="col">z</th><th scope="col">exp(z)</th><th scope="col">p</th></tr></thead>
            <tbody>
              {CLASSES.map((name, k) => <tr key={name}><th scope="row">{name}</th><td>{num(z[k], 1)}</td><td>{written(dmath.exp(z[k]))}</td><td>{percent(shares[k], 1)}</td></tr>)}
              <tr><th scope="row">{tr("somme", "sum")}</th><td /><td>{written(z.reduce((t, v) => t + dmath.exp(v), 0))}</td><td>{percentOf(1)}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>{tr("Les pièges", "Pitfalls")}</h2>
        <p>{tr("Softmax partage toujours 100 % entre les classes qu’elle connaît, même pour un cas qui ne ressemble à aucune. Prévoyez un seuil en dessous duquel un humain décide.", "Softmax always shares 100% among the classes it knows, even for a case that resembles none of them. Set a threshold below which a human decides.")}</p>
        <p>{tr("Une classe rare peut ne presque jamais l’emporter : regardez ce que le modèle retrouve classe par classe, pas seulement l’erreur totale. Et si les classes ne s’excluent pas, un client pouvant en avoir plusieurs, ce sont des réponses séparées qu’il faut, pas softmax.", "A rare class may almost never win: look at what the model finds class by class, not only the total error. And if the classes do not exclude each other, a client being able to have several, what you need is separate answers, not softmax.")}</p>
      </section>
    </div>
  );
}

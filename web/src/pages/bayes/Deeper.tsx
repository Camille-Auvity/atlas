import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL } from "../../components/lab/view";
import { TRAINING, wordName } from "../../lib/challenges/bayes";
import { badness, fitWords, VOCABULARY } from "../../lib/demos/bayes";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { percent, SMOOTHING, written } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the formulas live, a headline redone by hand, and the pitfalls. */
export function Deeper({ words }: { words: number[] }): JSX.Element {
  const model = fitWords(TRAINING, SMOOTHING);
  const verdict = badness(model, words);
  const product = (c: "bad" | "good") => words.reduce((t, w) => t * model.p[c][w], c === "bad" ? model.prior : 1 - model.prior);

  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Avant de lire un titre, on sait déjà quelle part des titres annonce une mauvaise nouvelle : c’est l’a priori. Puis chaque mot fait pencher la balance, selon qu’il est plus courant dans les mauvaises nouvelles ou dans les bonnes.", "Before reading a headline, you already know what share of headlines announce bad news: that is the prior. Then each word tips the scale, depending on whether it is more common in bad news or in good.")}</p>
        <p>{tr("La règle est exacte ; la naïveté est de multiplier les facteurs comme si les mots arrivaient indépendamment les uns des autres. C’est faux, mais cela permet d’apprendre avec très peu de données.", "The rule is exact; the naivety is multiplying the factors as if the words arrived independently of one another. That is false, but it lets you learn from very little data.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>{tr("P(mauvaise | mots) ∝ P(mauvaise) × Π P(mot | mauvaise)", "P(bad | words) ∝ P(bad) × Π P(word | bad)")}</>} name={tr("la probabilité d’une mauvaise nouvelle", "the probability of bad news")} value={percent(verdict.p, 0)} color={CORAL} />
          <span>,</span>
          <Term expr={<>{tr("P(mot | classe) = (n + α) / (N + α V)", "P(word | class) = (n + α) / (N + α V)")}</>} name={tr("le comptage ajouté à chaque mot", "the count added to each word")} value={`α = ${num(SMOOTHING, 1)}`} color={AMBER} />
        </div>
        <p>{tr(<>n compte les apparitions du mot dans la classe, N tous les mots de la classe, et V = {VOCABULARY.length} est la taille du vocabulaire. Pour des mesures continues, P(mot | classe) laisse la place à la densité d’une loi normale.</>, <>n counts the word’s appearances in the class, N all the words of the class, and V = {VOCABULARY.length} is the size of the vocabulary. For continuous measurements, P(word | class) gives way to the density of a normal distribution.</>)}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr("Une ligne par facteur, puis le produit de chaque colonne. Les mots sont ceux choisis dans la première étape.", "One row per factor, then the product of each column. The words are those chosen in the first step.")}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Le titre à la main", "The headline by hand")}>
            <thead><tr><th scope="col">{tr("facteur", "factor")}</th><th scope="col">{tr("mauvaise", "bad")}</th><th scope="col">{tr("bonne", "good")}</th></tr></thead>
            <tbody>
              <tr><th scope="row">{tr("a priori", "prior")}</th><td>{num(model.prior, 3)}</td><td>{num(1 - model.prior, 3)}</td></tr>
              {words.map((w) => <tr key={w}><th scope="row">{wordName(w)}</th><td>{num(model.p.bad[w], 3)}</td><td>{num(model.p.good[w], 3)}</td></tr>)}
              <tr><th scope="row">{tr("produit", "product")}</th><td>{written(product("bad"))}</td><td>{written(product("good"))}</td></tr>
            </tbody>
          </table>
        </div>
        <p>{tr(<>La probabilité de mauvaise nouvelle est le produit de sa colonne divisé par la somme des deux produits : {percent(verdict.p, 0)}.</>, <>The probability of bad news is the product of its column divided by the sum of the two products: {percent(verdict.p, 0)}.</>)}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "Pitfalls")}</h2>
        <p>{tr("Les probabilités annoncées sont souvent trop tranchées, car des indices liés sont comptés comme des preuves séparées. Si vous avez besoin d’une probabilité, et pas seulement d’un classement, vérifiez qu’elle tient parole sur des données mises de côté.", "The announced probabilities are often too extreme, because linked clues are counted as separate pieces of evidence. If you need a probability, and not just a ranking, check that it keeps its word on data set aside.")}</p>
        <p>{tr("Un modèle entraîné sur des classes rééquilibrées garde l’a priori de cet échantillon : remplacez-le par la part réelle de la population. Et sur des clients où deux colonnes ne comptent qu’ensemble, chaque cloche prise seule ne voit rien.", "A model trained on rebalanced classes keeps that sample’s prior: replace it with the real share of the population. And on clients where two columns matter only together, each bell curve taken alone sees nothing.")}</p>
      </section>
    </div>
  );
}

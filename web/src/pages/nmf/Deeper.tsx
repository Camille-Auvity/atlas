import { useState, type JSX } from "react";
import { Choice } from "../../components/lab/Controls";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, MINT, SKY } from "../../components/lab/view";
import { factorAnalysis, oneFactor, pcaLoadings } from "../../lib/demos/nmf";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";

const WEAK: [number, string][] = [0.3, 0.6, 0.9].map((v) => [v, num(v, 1)]);

/** What lies beyond the lesson: factor analysis beside PCA, the idea in words, the quantities live, and the table by hand. */
export function Deeper(): JSX.Element {
  const [weak, setWeak] = useState(0.3);
  const truth = [0.9, 0.8, 0.7, weak];
  const R = oneFactor(truth);
  const fa = factorAnalysis(R);
  const pc = pcaLoadings(R);
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L’idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("NMF cherche des parties qui s’additionnent. L’analyse de facteurs, elle, cherche ce que des variables ont en commun : une cause cachée, le facteur, que chaque variable reflète plus ou moins (sa charge), plus un bruit qui n’appartient qu’à elle, son unicité. Un test de mathématiques, de lecture et de calcul mental reflètent tous une aptitude générale, mais chacun a sa part de hasard.",
          "NMF looks for parts that add up. Factor analysis looks for what variables have in common: a hidden cause, the factor, that each variable reflects more or less (its loading), plus noise that belongs only to it, its uniqueness. A test of mathematics, of reading and of mental arithmetic all reflect a general aptitude, but each has its share of chance.")}</p>
        <p>{tr("PCA ressemble à cette analyse, mais ne fait pas la différence : elle cherche la direction de plus grande variance, bruit propre compris. Une variable très bruyante, mais peu liée aux autres, tire donc la première composante vers elle et se voit créditer une charge trop forte. L’analyse de facteurs retire ce bruit propre de la diagonale de la matrice avant de chercher la direction, et la retrouve exactement quand les données suivent son modèle.",
          "PCA resembles this analysis but does not make the difference: it looks for the direction of greatest variance, specific noise included. A very noisy variable, only weakly tied to the others, thus pulls the first component towards it and is credited with too strong a loading. Factor analysis removes this specific noise from the diagonal of the matrix before looking for the direction, and finds it exactly when the data follow its model.")}</p>
      </section>
      <section>
        <h2>{tr("Les grandeurs, en direct", "The quantities, live")}</h2>
        <p className="muted small-text">{tr("Quatre variables qui reflètent un seul facteur, avec des charges de 0,9, 0,8 et 0,7, et une quatrième dont vous réglez la charge. Les corrélations sont celles du modèle, sans hasard.", "Four variables reflecting a single factor, with loadings of 0.9, 0.8 and 0.7, and a fourth whose loading you set. The correlations are those of the model, with no chance.")}</p>
        <Choice question={tr("Quelle charge pour la quatrième variable ?", "Which loading for the fourth variable?")} value={weak} options={WEAK} onChange={setWeak} />
        <div className="formula panel">
          <Term expr={<>λ₄</>} name={tr("charge de la 4ᵉ variable, analyse de facteurs", "loading of the 4th variable, factor analysis")} value={num(fa.loadings[3], 3)} color={CORAL} />
          <span>,</span>
          <Term expr={<>v₄√μ</>} name={tr("charge de la 4ᵉ variable, 1ʳᵉ composante de PCA", "loading of the 4th variable, 1st component of PCA")} value={num(pc[3], 3)} color={SKY} />
          <span>,</span>
          <Term expr={<>ψ₄ = 1 − λ₄²</>} name={tr("unicité de la 4ᵉ variable", "uniqueness of the 4th variable")} value={num(fa.uniqueness[3], 3)} color={AMBER} />
          <span>,</span>
          <Term expr={<>{tr("écart de PCA", "PCA's gap")}</>} name={tr("surestimation par PCA", "overestimate by PCA")} value={num(pc[3] - fa.loadings[3], 3)} color={MINT} />
        </div>
        <p className="muted small-text">{tr("Plus la charge de la quatrième variable est faible, plus son bruit propre pèse, et plus PCA la surestime. Quand elle égale les autres, l’écart devient faible.", "The weaker the loading of the fourth variable, the more its specific noise weighs, and the more PCA overestimates it. When it equals the others, the gap becomes small.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr("La matrice de corrélation du modèle a pour terme (i, j) le produit des charges λᵢλⱼ, et 1 sur la diagonale. L’analyse de facteurs remplace cette diagonale par λᵢ², l’unicité en moins, puis cherche la première direction propre, jusqu’à ce que les charges ne changent plus.", "The correlation matrix of the model has the product of the loadings λᵢλⱼ as its (i, j) term, and 1 on the diagonal. Factor analysis replaces this diagonal by λᵢ², the uniqueness removed, then looks for the first eigen-direction, until the loadings no longer change.")}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("L’analyse de facteurs et PCA sur quatre variables", "Factor analysis and PCA on four variables")}>
            <thead><tr><th scope="col" />{[1, 2, 3, 4].map((i) => <th key={i} scope="col">{tr("variable", "variable")} {i}</th>)}</tr></thead>
            <tbody>
              <tr><th scope="row">{tr("charge réelle", "true loading")}</th>{truth.map((v, i) => <td key={i}>{num(v, 3)}</td>)}</tr>
              <tr><th scope="row">{tr("analyse de facteurs", "factor analysis")}</th>{fa.loadings.map((v, i) => <td key={i}>{num(v, 3)}</td>)}</tr>
              <tr><th scope="row">{tr("1ʳᵉ composante de PCA", "1st component of PCA")}</th>{pc.map((v, i) => <td key={i}>{num(v, 3)}</td>)}</tr>
              <tr><th scope="row">{tr("unicité", "uniqueness")}</th>{fa.uniqueness.map((v, i) => <td key={i}>{num(v, 3)}</td>)}</tr>
            </tbody>
          </table>
        </div>
        <p className="muted small-text">{tr("L’analyse de facteurs retrouve les charges réelles ; PCA les gonfle, d’autant plus que la variable est bruyante.", "Factor analysis finds the true loadings; PCA inflates them, all the more so as the variable is noisy.")}</p>
      </section>
    </div>
  );
}

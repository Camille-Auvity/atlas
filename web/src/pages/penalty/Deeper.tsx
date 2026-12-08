import type { JSX } from "react";
import { HandCalculation, LiveFormula } from "../../components/lab/explain";
import type { PenaltyKind } from "../../lib/challenges/penalty";
import { tr } from "../../lib/i18n";

const IDEA: Record<PenaltyKind, JSX.Element> = {
  ridge: tr(
    <>
      <p>Avec un polynôme de degré 9 et une quinzaine de points, les moindres carrés peuvent passer tout près de chaque observation, quitte à inventer de grands virages entre elles. Ces virages demandent de gros coefficients.</p>
      <p>Ridge ajoute donc une facture : la somme des carrés des coefficients, multipliée par λ. Quand λ monte, les coefficients se resserrent vers zéro sans être annulés pour de bon. C'est la différence avec LASSO.</p>
      <p>Les variables sont standardisées avant le calcul, pour que la pénalité les traite à égalité.</p>
    </>,
    <>
      <p>With a degree-9 polynomial and about fifteen points, least squares can pass very close to every observation, even if it has to invent big swings between them. Those swings call for large coefficients.</p>
      <p>Ridge therefore adds a bill: the sum of the squared coefficients, multiplied by λ. As λ rises, the coefficients shrink toward zero without being wiped out for good. That is the difference with LASSO.</p>
      <p>The features are standardized before the calculation, so that the penalty treats them equally.</p>
    </>,
  ),
  lasso: tr(
    <>
      <p>La facture de LASSO additionne les tailles des coefficients, sans les mettre au carré. Elle garde un coin en zéro : pour une variable peu utile, la meilleure décision est un coefficient exactement nul.</p>
      <p>Un modèle avec peu de variables est plus facile à expliquer et à entretenir. Mais ici les puissances de x se ressemblent beaucoup, et la sélection change facilement d'un échantillon à l'autre. Les variables gardées ne sont pas « les causes ».</p>
    </>,
    <>
      <p>LASSO’s bill adds up the sizes of the coefficients, without squaring them. It keeps a corner at zero: for a feature that is not very useful, the best decision is a coefficient of exactly zero.</p>
      <p>A model with few features is easier to explain and to maintain. But here the powers of x look a lot alike, and the selection changes easily from one sample to the next. The features that are kept are not “the causes”.</p>
    </>,
  ),
  elastic: tr(
    <>
      <p>Elastic Net additionne une pénalité L1, comme LASSO, et une pénalité L2, comme Ridge. Le curseur α règle le mélange : à 1 on retrouve LASSO, à 0 Ridge.</p>
      <p>La part L1 produit encore des zéros exacts. La part L2 rend la solution unique et plus stable, et tend à garder ensemble des variables corrélées au lieu d'en choisir une au hasard.</p>
      <p>En pratique, λ et α se choisissent tous les deux par validation croisée.</p>
    </>,
    <>
      <p>Elastic Net adds an L1 penalty, as in LASSO, and an L2 penalty, as in Ridge. The α slider sets the mix: at 1 you get LASSO back, at 0 Ridge.</p>
      <p>The L1 part still produces exact zeros. The L2 part makes the solution unique and more stable, and tends to keep correlated features together instead of picking one at random.</p>
      <p>In practice, λ and α are both chosen by cross-validation.</p>
    </>,
  ),
};

/** What lies beyond the lesson: the idea in plain words, the objective with its terms live, and a two-variable case solved by hand. */
export function Deeper({ kind, n, trainError, weights, lambda, lambdaText, alpha }: {
  kind: PenaltyKind; n: number; trainError: number; weights: number[]; lambda: number; lambdaText: string; alpha: number;
}): JSX.Element {
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        {IDEA[kind]}
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <LiveFormula kind={kind} n={n} trainError={trainError} weights={weights} lambda={lambda} lambdaText={lambdaText} alpha={kind === "lasso" ? 1 : alpha} />
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <HandCalculation kind={kind} n={n} lambda={lambda} alpha={kind === "lasso" ? 1 : alpha} />
      </section>
    </div>
  );
}

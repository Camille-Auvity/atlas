import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of Poisson regression, to revise from. */
export function PoissonMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("La régression de Poisson modélise un compte : le logarithme de sa moyenne est une droite, donc la moyenne est positive et chaque unité de x la multiplie par e^b. Elle suppose que la variance égale la moyenne ; sinon, on corrige.",
        "Poisson regression models a count: the logarithm of its mean is a line, so the mean is positive and each unit of x multiplies it by e^b. It assumes the variance equals the mean; if not, it is corrected.")}
      formula={<>ln μ<sub>i</sub> = a + b x<sub>i</sub> (+ ln t<sub>i</sub>), y<sub>i</sub> ~ Poisson(μ<sub>i</sub>)</>}
      formulaNote={tr("μ : la moyenne du compte ; t : la durée d’observation, en décalage (offset, coefficient fixé à 1). Maximum de vraisemblance, par Newton : pas de formule fermée. Dispersion φ = Σ (y − μ)² / μ / (n − 2), proche de 1 pour du vrai Poisson.",
        "μ: the mean of the count; t: the observation time, as an offset (coefficient fixed at 1). Maximum likelihood, by Newton: no closed formula. Dispersion φ = Σ (y − μ)² / μ / (n − 2), close to 1 for true Poisson.")}
      use={[
        tr("Compter des événements : appels, sinistres, pannes, visites, défauts de paiement, par période ou par exposition.", "Count events: calls, claims, failures, visits, defaults, per period or per exposure."),
        tr("Lire un effet en taux : « une unité de plus multiplie le taux par 1,3 », plus parlant qu’une pente en nombre de comptes.", "Read an effect as a rate: “one more unit multiplies the rate by 1.3”, more telling than a slope in numbers of counts."),
      ]}
      pitfalls={[
        { name: tr("Oublier la durée ou l’exposition", "Forgetting the time or the exposure"), text: tr("Si les durées d’observation diffèrent et sont liées à x, la pente est faussée. On ajoute log(durée) en décalage pour modéliser un taux.", "If observation times differ and are tied to x, the slope is biased. log(time) is added as an offset to model a rate.") },
        { name: tr("Des intervalles trop étroits", "Intervals that are too narrow"), text: tr("Si les comptes varient plus que leur moyenne (dispersion au-dessus de 1), les erreurs types classiques sont trop petites. On les multiplie par √φ (quasi-Poisson) ou on passe à la loi binomiale négative.", "If counts vary more than their mean (dispersion above 1), the classic standard errors are too small. They are multiplied by √φ (quasi-Poisson) or the model moves to the negative binomial.") },
        { name: tr("Trop de zéros", "Too many zeros"), text: tr("Si beaucoup plus de comptes sont nuls que Poisson ne l’admet (des gens qui n’appellent jamais), un modèle à excès de zéros convient mieux.", "If many more counts are zero than Poisson allows (people who never call), a zero-inflated model fits better.") },
        { name: tr("Lire b comme un ajout", "Reading b as an addition"), text: tr("b n’ajoute rien au compte : e^b est le facteur par lequel un pas de x multiplie le taux.", "b adds nothing to the count: e^b is the factor by which a step of x multiplies the rate.") },
      ]}
      know={[
        tr("Les résidus (compte − moyenne) s’annulent en somme, et pondérés par chaque variable : ce sont les équations du maximum de vraisemblance.", "The residuals (count − mean) sum to zero, and weighted by each variable: these are the equations of maximum likelihood."),
        tr("Poisson est un cas de modèle linéaire généralisé, comme la régression logistique : une loi, un lien, un maximum de vraisemblance.", "Poisson is a case of a generalized linear model, like logistic regression: a law, a link, maximum likelihood."),
      ]}
      see={[
        { to: "/regression-lineaire", name: tr("Régression linéaire", "Linear regression") },
        { to: "/regression-logistique", name: tr("Régression logistique", "Logistic regression") },
        { to: "/regression-quantile", name: tr("Régression quantile", "Quantile regression") },
      ]}
      source={tr("Source : McCullagh et Nelder, Generalized Linear Models, 1989 ; Cameron et Trivedi, Regression Analysis of Count Data, 2013. Données simulées, calculs en JavaScript dans votre navigateur.", "Source: McCullagh and Nelder, Generalized Linear Models, 1989; Cameron and Trivedi, Regression Analysis of Count Data, 2013. Simulated data, computed in JavaScript in your browser.")} />
  );
}

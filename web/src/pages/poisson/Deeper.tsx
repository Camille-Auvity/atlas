import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { CORAL, MINT, SKY, TEXT } from "../../components/lab/view";
import { COUNTS, obsOf } from "../../lib/challenges/poisson";
import { fitPoisson } from "../../lib/demos/poisson";
import { dmath } from "../../lib/dmath";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";

const OBS = obsOf(COUNTS.seed, COUNTS.n);
const FIT = fitPoisson(OBS);

/** What lies beyond the lesson: the idea in plain words, the formula live, and the calculation redone by hand. */
export function Deeper(): JSX.Element {
  const rows = [...OBS].sort((p, q) => p.x - q.x).filter((_, i) => i % 10 === 4);
  const mu = (x: number) => FIT.f(x);
  const sumResidual = OBS.reduce((s, o) => s + o.y - mu(o.x), 0);
  const sumWeighted = OBS.reduce((s, o) => s + (o.y - mu(o.x)) * o.x, 0);
  const pearson = OBS.reduce((s, o) => s + ((o.y - mu(o.x)) * (o.y - mu(o.x))) / mu(o.x), 0);
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L’idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Une régression de Poisson est une régression linéaire pour le logarithme de la moyenne : log(moyenne) = a + b x. C’est un modèle linéaire généralisé : une loi pour le compte (Poisson), un lien (le logarithme) qui rattache la moyenne à la droite, et un maximum de vraisemblance pour trouver a et b. La régression logistique en est un autre cas, avec une loi de Bernoulli et le lien logit.",
          "A Poisson regression is a linear regression for the logarithm of the mean: log(mean) = a + b x. It is a generalized linear model: a law for the count (Poisson), a link (the logarithm) that ties the mean to the line, and maximum likelihood to find a and b. Logistic regression is another case, with a Bernoulli law and the logit link.")}</p>
        <p>{tr("Pas de formule fermée : on cherche a et b par la méthode de Newton. À chaque étape, on lit les écarts (compte − moyenne) et on corrige a et b, comme pour des moindres carrés pondérés où chaque point pèse sa moyenne. À l’arrivée, deux équations tiennent : la somme des écarts est nulle, et la somme des écarts multipliés par x aussi.",
          "No closed formula: a and b are found by Newton's method. At each step, the gaps (count − mean) are read and a and b are corrected, as in a weighted least squares where each point weighs its mean. At the end, two equations hold: the sum of the gaps is zero, and so is the sum of the gaps multiplied by x.")}</p>
        <p>{tr("La déviance, 2 Σ [y ln(y/μ) − (y − μ)], joue le rôle de la somme des carrés : on la minimise. Elle compte une erreur relative, pas absolue : se tromper de 2 sur un taux de 1 coûte bien plus que sur un taux de 20.",
          "The deviance, 2 Σ [y ln(y/μ) − (y − μ)], plays the part of the sum of squares: it is minimized. It counts a relative error, not an absolute one: being off by 2 on a rate of 1 costs far more than on a rate of 20.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>ln μ = a + b x</>} name="a" value={num(FIT.a, 2)} color={CORAL} />
          <span>,</span>
          <Term expr={<>e<sup>b</sup></>} name={tr("facteur par unité de x", "factor per unit of x")} value={num(dmath.exp(FIT.b), 2)} color={MINT} />
          <span>,</span>
          <Term expr={<>2 Σ [y ln(y/μ) − (y − μ)]</>} name={tr("déviance", "deviance")} value={num(FIT.deviance, 1)} color={SKY} />
          <span>,</span>
          <Term expr={<>φ = Σ (y − μ)² / μ / (n − 2)</>} name={tr("dispersion", "dispersion")} value={num(FIT.phi, 2)} color={TEXT} />
        </div>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr(`Avec a = ${num(FIT.a, 2)} et b = ${num(FIT.b, 2)}, voici ${rows.length} des ${OBS.length} observations : la moyenne μ = exp(a + b x), l’écart y − μ, et la part (y − μ)² / μ de la dispersion.`,
          `With a = ${num(FIT.a, 2)} and b = ${num(FIT.b, 2)}, here are ${rows.length} of the ${OBS.length} observations: the mean μ = exp(a + b x), the gap y − μ, and the share (y − μ)² / μ of the dispersion.`)}</p>
        <div className="panel hand">
          <table>
            <thead><tr><th scope="col">x</th><th scope="col">y</th><th scope="col">μ = exp(a + b x)</th><th scope="col">y − μ</th><th scope="col">(y − μ)² / μ</th></tr></thead>
            <tbody>
              {rows.map((o, i) => (
                <tr key={i}><td>{num(o.x)}</td><td>{o.y}</td><td>{num(mu(o.x))}</td><td>{num(o.y - mu(o.x))}</td><td>{num(((o.y - mu(o.x)) * (o.y - mu(o.x))) / mu(o.x))}</td></tr>
              ))}
              <tr><th scope="row">{tr(`Sur les ${OBS.length} points`, `On all ${OBS.length} points`)}</th><td colSpan={4}>
                {tr(`Σ (y − μ) = ${num(sumResidual, 2)} ; Σ (y − μ) x = ${num(sumWeighted, 2)} ; dispersion = ${num(pearson, 1)} / ${OBS.length - 2} = ${num(pearson / (OBS.length - 2), 2)}`,
                  `Σ (y − μ) = ${num(sumResidual, 2)}; Σ (y − μ) x = ${num(sumWeighted, 2)}; dispersion = ${num(pearson, 1)} / ${OBS.length - 2} = ${num(pearson / (OBS.length - 2), 2)}`)}
              </td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

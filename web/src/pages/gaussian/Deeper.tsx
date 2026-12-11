import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, MINT, SKY } from "../../components/lab/view";
import { covariance, fitGp, predictGp, type Hyper } from "../../lib/demos/gaussian";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";

// Two points and one input in between, small enough to follow every number.
const H: Hyper = { length: 0.8, amplitude: 1, noise: 0.2 };
const X = [1, 2];
const Y = [0.5, -0.5];
const AT = 1.5;
const gp = fitGp(X, Y, H);
const k = X.map((b) => covariance(H, AT, b));
const p = predictGp(gp, [AT]);

/** What lies beyond the lesson: the idea in plain words, the formula live, and the calculation redone by hand. */
export function Deeper(): JSX.Element {
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L’idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Une régression ordinaire choisit une courbe dans une famille (une droite, un polynôme) en réglant quelques paramètres. Un processus gaussien raisonne autrement : il part d’une loi sur toutes les courbes, un prior, dont le noyau fixe la forme (lisse ou nerveuse, de grande ou de petite amplitude), puis ne garde que celles qui passent près des points observés.",
          "An ordinary regression chooses a curve from a family (a line, a polynomial) by setting a few parameters. A Gaussian process reasons differently: it starts from a distribution over all curves, a prior, whose kernel fixes the shape (smooth or lively, large or small in amplitude), then keeps only those that pass near the observed points.")}</p>
        <p>{tr("Ce qui rend le calcul possible, c’est que tout reste gaussien : conditionner sur les points donne, en chaque x, une loi gaussienne dont la moyenne et la variance s’écrivent avec la matrice du noyau entre les points, celle de la fiche précédente. La moyenne est une somme de noyaux centrés sur chaque point, pondérés par α = (K + σₙ²I)⁻¹y. La variance part de celle du prior et lui retire ce que les points apprennent.",
          "What makes the computation possible is that everything stays Gaussian: conditioning on the points gives, at each x, a Gaussian distribution whose mean and variance are written with the kernel matrix between the points, the one of the previous fiche. The mean is a sum of kernels centred on each point, weighted by α = (K + σₙ²I)⁻¹y. The variance starts from the prior’s and removes what the points teach.")}</p>
        <p>{tr("Les réglages du noyau (portée, amplitude) et le bruit supposé se choisissent sur la vraisemblance des points : −½ yᵀ(K + σₙ²I)⁻¹y mesure l’accord avec les points, −½ log |K + σₙ²I| punit un modèle trop souple. C’est un compromis du même genre que le biais et la variance, obtenu sans mettre de point de côté.",
          "The settings of the kernel (reach, amplitude) and the noise assumed are chosen on the evidence of the points: −½ yᵀ(K + σₙ²I)⁻¹y measures the agreement with the points, −½ log |K + σₙ²I| punishes a model that is too flexible. It is a trade-off of the same kind as bias and variance, obtained without setting any point aside.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <p className="muted small-text">{tr(`Deux points, (${X[0]} ; ${num(Y[0], 1)}) et (${X[1]} ; ${num(Y[1], 1)}), une portée de ${num(H.length, 1)}, une amplitude de ${num(H.amplitude, 0)} et un bruit supposé de ${num(H.noise, 1)}. On prédit en x = ${num(AT, 1)}.`, `Two points, (${X[0]}; ${num(Y[0], 1)}) and (${X[1]}; ${num(Y[1], 1)}), a reach of ${num(H.length, 1)}, an amplitude of ${num(H.amplitude, 0)} and a noise assumed of ${num(H.noise, 1)}. We predict at x = ${num(AT, 1)}.`)}</p>
        <div className="formula panel">
          <Term expr={<>k(x)ᵀα</>} name={tr("moyenne", "mean")} value={num(p.mean[0], 3)} color={CORAL} />
          <span>,</span>
          <Term expr={<>σ²(x)</>} name={tr("variance de la courbe", "variance of the curve")} value={num(p.variance[0], 3)} color={SKY} />
          <span>,</span>
          <Term expr={<>√(σ² + σₙ²)</>} name={tr("incertitude d’un nouveau point", "uncertainty of a new point")} value={num(p.spread[0], 3)} color={AMBER} />
          <span>,</span>
          <Term expr={<>log p(y)</>} name={tr("vraisemblance", "evidence")} value={num(gp.logEvidence, 2)} color={MINT} />
        </div>
        <p className="muted small-text">{tr(`La variance du prior vaut 1 : en x = ${num(AT, 1)}, entre les deux points, il n’en reste que ${num(p.variance[0], 2)}.`, `The variance of the prior is 1: at x = ${num(AT, 1)}, between the two points, only ${num(p.variance[0], 2)} is left.`)}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr(`On remplit la matrice du noyau entre les deux points, avec le bruit sur la diagonale, puis le noyau entre x = ${num(AT, 1)} et chacun d’eux. Les poids α remplacent les points : la moyenne est la somme de leurs noyaux, pondérés par α.`, `We fill the kernel matrix between the two points, with the noise on the diagonal, then the kernel between x = ${num(AT, 1)} and each of them. The weights α replace the points: the mean is the sum of their kernels, weighted by α.`)}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Le calcul d’un processus gaussien à la main", "A Gaussian process by hand")}>
            <thead><tr><th scope="col" /><th scope="col">{tr("point 1", "point 1")}</th><th scope="col">{tr("point 2", "point 2")}</th></tr></thead>
            <tbody>
              <tr><th scope="row">K + σₙ²I, {tr("ligne 1", "row 1")}</th><td>{num(covariance(H, X[0], X[0]) + H.noise * H.noise, 3)}</td><td>{num(covariance(H, X[0], X[1]), 3)}</td></tr>
              <tr><th scope="row">K + σₙ²I, {tr("ligne 2", "row 2")}</th><td>{num(covariance(H, X[1], X[0]), 3)}</td><td>{num(covariance(H, X[1], X[1]) + H.noise * H.noise, 3)}</td></tr>
              <tr><th scope="row">k(x)</th><td>{num(k[0], 3)}</td><td>{num(k[1], 3)}</td></tr>
              <tr><th scope="row">α = (K + σₙ²I)⁻¹y</th><td>{num(gp.alpha[0], 3)}</td><td>{num(gp.alpha[1], 3)}</td></tr>
              <tr><th scope="row">k(x) × α</th><td>{num(k[0] * gp.alpha[0], 3)}</td><td>{num(k[1] * gp.alpha[1], 3)}</td></tr>
            </tbody>
          </table>
        </div>
        <p className="muted small-text">{tr(`La somme de la dernière ligne, ${num(k[0] * gp.alpha[0] + k[1] * gp.alpha[1], 3)}, est la moyenne en x = ${num(AT, 1)}.`, `The sum of the last row, ${num(k[0] * gp.alpha[0] + k[1] * gp.alpha[1], 3)}, is the mean at x = ${num(AT, 1)}.`)}</p>
      </section>
    </div>
  );
}

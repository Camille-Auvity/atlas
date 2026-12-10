import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, MUTED, SKY, TEXT } from "../../components/lab/view";
import { decomposeAt } from "../../lib/demos/foundations";
import { truth } from "../../lib/demos/penalized";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { NOISE } from "./settings";
import type { Fits } from "./views";
import { dmath } from "../../lib/dmath";

/** What lies beyond the lesson: the decomposition as a formula, live, the calculation by hand, and noise. */
export function Deeper({ fits, x0 }: { fits: Fits; x0: number }): JSX.Element {
  const parts = decomposeAt(fits, x0, NOISE);
  const byHand = decomposeAt(fits.slice(0, 5), x0, NOISE);
  const f0 = truth(x0);
  return (
    <div className="explain course">
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>E(y<sub>0</sub> − f̂(x<sub>0</sub>))<sup>2</sup></>} name={tr("erreur attendue", "expected error")} value={num(parts.total, 4)} color={TEXT} />
          <span>=</span>
          <Term expr={<>σ<sup>2</sup></>} name={tr("bruit", "noise")} value={num(parts.noise2, 4)} color={MUTED} />
          <span>+</span>
          <Term expr={<>(f(x<sub>0</sub>) − E f̂(x<sub>0</sub>))<sup>2</sup></>} name={tr("biais²", "bias²")} value={num(parts.bias2, 4)} color={SKY} />
          <span>+</span>
          <Term expr={<>E(f̂(x<sub>0</sub>) − E f̂(x<sub>0</sub>))<sup>2</sup></>} name="variance" value={num(parts.variance, 4)} color={AMBER} />
        </div>
        <p className="muted small-text">{tr(`Les espérances sont estimées par la moyenne sur les ${fits.length} tirages de la leçon, en x₀ = ${num(x0, 2)}. Le bruit est connu, puisque les données sont simulées.`,
          `The expectations are estimated by the average over the ${fits.length} draws of the lesson, at x₀ = ${num(x0, 2)}. The noise is known, since the data are simulated.`)}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr(`Prenez les ${byHand.predictions.length} premiers tirages et leurs prédictions en x₀ = ${num(x0, 2)}, où la vraie valeur est f(x₀) = ${num(f0)}.`, `Take the first ${byHand.predictions.length} draws and their predictions at x₀ = ${num(x0, 2)}, where the true value is f(x₀) = ${num(f0)}.`)}</p>
        <div className="panel hand">
          <table>
            <thead><tr><th scope="col">{tr("Tirage", "Draw")}</th><th scope="col">f̂(x₀)</th><th scope="col">{tr("écart à la moyenne", "gap to the average")}</th><th scope="col">{tr("écart au carré", "squared gap")}</th></tr></thead>
            <tbody>
              {byHand.predictions.map((v, i) => (
                <tr key={i}><th scope="row">{i + 1}</th><td>{num(v)}</td><td>{num(v - byHand.mean)}</td><td>{num(dmath.pow(v - byHand.mean, 2), 4)}</td></tr>
              ))}
              <tr><th scope="row">{tr("Moyenne", "Average")}</th><td>{num(byHand.mean)}</td><td colSpan={2}>{tr(`variance = moyenne des carrés = ${num(byHand.variance, 4)}`, `variance = average of the squares = ${num(byHand.variance, 4)}`)}</td></tr>
              <tr><th scope="row">{tr("Biais²", "Bias²")}</th><td colSpan={3}>({num(f0)} − {num(byHand.mean)})² = {num(byHand.bias2, 4)}</td></tr>
              <tr><th scope="row">Total</th><td colSpan={3}>{num(byHand.noise2, 4)} + {num(byHand.bias2, 4)} + {num(byHand.variance, 4)} = {num(byHand.total, 4)}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>{tr("Le bruit, en finance", "Noise, in finance")}</h2>
        <p>{tr("Il reste le bruit, qu’aucun modèle ne peut battre. En finance, il forme la plus grande part de la variance des rendements, d’où l’avantage fréquent des modèles simples.",
          "What remains is noise, which no model can beat. In finance, it makes up most of the variance of returns, hence the frequent advantage of simple models.")}</p>
      </section>
    </div>
  );
}

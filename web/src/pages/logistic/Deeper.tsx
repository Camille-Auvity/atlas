import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL } from "../../components/lab/view";
import { contribution, COURSE, logLikelihood, probability, type Logit, type Obs } from "../../lib/demos/logit";
import { num, percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { likelihood } from "./settings";
import { dmath } from "../../lib/dmath";

const percent0 = (v: number) => percentOf(v, 0);

/** What lies beyond the lesson: the idea in plain words, the formula live, and the calculation redone by hand. */
export function Deeper({ obs, model }: { obs: Obs[]; model: Logit }): JSX.Element {
  const rows = obs.slice(0, 5);
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("La cible vaut 0 ou 1. On modélise la probabilité qu'elle vaille 1 par une courbe en S, qui reste toujours entre 0 et 1. Les coefficients sont ceux qui rendent les issues observées les plus vraisemblables.",
          "The target is 0 or 1. We model the probability that it is 1 with an S-curve, which always stays between 0 and 1. The coefficients are those that make the observed outcomes the most likely.")}</p>
        <p>
          e<sup>β₁</sup>{tr(" est le rapport des cotes : quand l'écart de taux augmente d'un point, la cote p / (1 − p) est multipliée par e", " is the odds ratio: when the rate spread rises by one point, the odds p / (1 − p) are multiplied by e")}<sup>β₁</sup>
          {Math.abs(model.b1) > 12
            ? tr(". Ici β₁ s'emballe et ce rapport n'a plus de sens.", ". Here β₁ runs away and this ratio no longer means anything.")
            : tr(`, soit ${num(dmath.exp(model.b1))} pour ce modèle.`, `, that is ${num(dmath.exp(model.b1))} for this model.`)}
        </p>
        <p>{tr("Le modèle suppose des observations indépendantes, une relation linéaire sur l'échelle logit, aucune séparation parfaite et assez d'événements. Dans les données mensuelles du cours, 869 mois ne contiennent qu'une dizaine de récessions et les horizons de 12 mois se chevauchent : la précision réelle est bien plus faible que la taille de l'échantillon ne le suggère.",
          "The model assumes independent observations, a linear relationship on the logit scale, no perfect separation and enough events. In the course’s monthly data, 869 months contain only about ten recessions and the 12-month horizons overlap: the real precision is much lower than the sample size suggests.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>{tr("P(récession | s)", "P(recession | s)")} = 1 / (1 + e<sup>−(β₀ + β₁s)</sup>)</>} name={tr("probabilité à écart nul", "probability at zero spread")} value={percent0(probability(model, 0))} color={CORAL} />
          <span>,</span>
          <Term expr={<>ℓ = Σ [y log p + (1 − y) log(1 − p)]</>} name={tr("log-vraisemblance", "log-likelihood")} value={likelihood(logLikelihood(obs, model))} color={AMBER} />
        </div>
        <div className="panel hand">
          <table aria-label={tr("Probabilités selon l'écart de taux", "Probabilities by rate spread")}>
            <thead><tr><th scope="col">{tr("Écart de taux", "Rate spread")}</th><th scope="col">{tr("ce modèle", "this model")}</th><th scope="col">{tr("modèle du cours", "course model")}</th></tr></thead>
            <tbody>
              {[2, 0, -1].map((s) => (
                <tr key={s}><th scope="row">{s > 0 ? `+${s}` : num(s, 0)}</th><td>{percent0(probability(model, s))}</td><td>{percent0(probability(COURSE, s))}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr(`Avec β₀ = ${num(model.b0)} et β₁ = ${num(model.b1)}, voici les 5 premiers mois. La somme porte sur les ${obs.length}.`, `With β₀ = ${num(model.b0)} and β₁ = ${num(model.b1)}, here are the first 5 months. The sum runs over all ${obs.length}.`)}</p>
        <div className="panel hand">
          <table aria-label={tr("Calcul de la log-vraisemblance", "Computing the log-likelihood")}>
            <thead><tr><th scope="col">s</th><th scope="col">y</th><th scope="col">β₀ + β₁s</th><th scope="col">p</th><th scope="col">{tr("apport à ℓ", "contribution to ℓ")}</th></tr></thead>
            <tbody>
              {rows.map((o, i) => (
                <tr key={i}><td>{num(o.s)}</td><td>{o.y}</td><td>{num(model.b0 + model.b1 * o.s)}</td><td>{num(probability(model, o.s))}</td><td>{num(contribution(model, o))}</td></tr>
              ))}
              <tr><th scope="row">Total</th><td colSpan={4}>ℓ = {likelihood(logLikelihood(obs, model))} {tr("sur", "over")} {obs.length} {tr("mois", "months")}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

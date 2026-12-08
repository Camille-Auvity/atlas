import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, TEXT } from "../../components/lab/view";
import { percent } from "../../lib/challenges/regimes";
import { COURSE, density, duration, longRun, type Params } from "../../lib/demos/regimes";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { when } from "./settings";

export type Month = { t: number; value: number; previous: number; params: Params; now: { predicted: number; calm: number; turbulent: number; filtered: number } };

/** What lies beyond the lesson: the idea in plain words, the formula live and one step of the filter by hand. */
export function Deeper({ t, value, previous, params, now }: Month): JSX.Element {
  const month = { posterior: now.filtered, prior: now.predicted, f: [density(value, params.mu[0], params.sigma[0]), density(value, params.mu[1], params.sigma[1])] };
  return (
    <div className="explain course">
        <section>
          <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
          <p>{tr("Chaque mois, le marché est dans un régime caché : calme ou agité. On ne voit que le rendement, tiré d'une loi normale propre au régime. Un mois à −8 % ressemble bien plus à l'agitation qu'un mois à +1 %.",
            "Each month, the market is in a hidden regime: calm or turbulent. You only see the return, drawn from a normal law specific to the regime. A month at −8% looks far more like turbulence than a month at +1%.")}</p>
          <p>{tr("Les régimes ont une mémoire : l'agitation dure. Le filtre combine ce qu'on croyait hier, poussé d'un mois par les probabilités de transition, avec ce que dit le rendement d'aujourd'hui.",
            "Regimes have a memory: turbulence lasts. The filter combines what we believed yesterday, moved forward a month by the transition probabilities, with what today’s return says.")}</p>
          <p>{tr("La probabilité lissée relit l'histoire avec tout ce qui a suivi. Elle décrit bien le passé, mais elle ne doit jamais piloter une décision : c'est regarder le futur.",
            "The smoothed probability rereads history with everything that followed. It describes the past well, but it must never drive a decision: that is looking at the future.")}</p>
        </section>
        <section>
          <h2>{tr("La formule, en direct", "The formula, live")}</h2>
          <div className="formula panel">
            <Term expr={tr(<>P(agité | r)</>, <>P(turbulent | r)</>)} name={tr("après le rendement", "after the return")} value={percent(month.posterior, 1)} color={CORAL} />
            <span>=</span>
            <Term expr={tr(<>f<sub>agité</sub>(r) × a priori</>, <>f<sub>turbulent</sub>(r) × prior</>)} name={tr("agité explique le mois", "turbulent explains the month")} value={num(month.f[1] * month.prior, 4)} color={AMBER} />
            <span>/</span>
            <Term expr={tr(<>somme des deux régimes</>, <>sum of the two regimes</>)} name={tr("vraisemblance du mois", "likelihood of the month")} value={num(month.f[0] * (1 - month.prior) + month.f[1] * month.prior, 4)} color={TEXT} />
          </div>
          <p className="muted small-text">{tr("L'a priori est la probabilité d'hier poussée d'un mois par les transitions.", "The prior is yesterday’s probability moved forward a month by the transitions.")}</p>
        </section>
        <section>
          <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
          <p>{tr(`Un pas du filtre pour le mois affiché (${when(t)}), de rendement ${num(value, 1)} %. Hier, la probabilité d'agitation valait ${percent(previous, 1)}.`, `One step of the filter for the month shown (${when(t)}), with a return of ${num(value, 1)}%. Yesterday, the probability of turbulence was ${percent(previous, 1)}.`)}</p>
          <div className="panel hand">
            <table aria-label={tr("Un pas du filtre", "One step of the filter")}>
              <thead><tr><th scope="col">{tr("Étape", "Step")}</th><th scope="col">{tr("calme", "calm")}</th><th scope="col">{tr("agité", "turbulent")}</th></tr></thead>
              <tbody>
                <tr><th scope="row">{tr("Vers ce régime depuis le calme", "To this regime from calm")}</th><td>{num(params.stay[0], 3)}</td><td>{num(1 - params.stay[0], 3)}</td></tr>
                <tr><th scope="row">{tr("Vers ce régime depuis l'agité", "To this regime from turbulent")}</th><td>{num(1 - params.stay[1], 3)}</td><td>{num(params.stay[1], 3)}</td></tr>
                <tr><th scope="row">{tr("A priori", "Prior")}</th><td>{num(1 - now.predicted, 3)}</td><td>{num(now.predicted, 3)}</td></tr>
                <tr><th scope="row">{tr("Densité du rendement", "Density of the return")}</th><td>{num(density(value, params.mu[0], params.sigma[0]), 4)}</td><td>{num(density(value, params.mu[1], params.sigma[1]), 4)}</td></tr>
                <tr><th scope="row">{tr("Produit", "Product")}</th><td>{num(now.calm, 4)}</td><td>{num(now.turbulent, 4)}</td></tr>
                <tr><th scope="row">{tr("Divisé par la somme", "Divided by the sum")}</th><td>{num(1 - now.filtered, 3)}</td><td>{num(now.filtered, 3)}</td></tr>
              </tbody>
            </table>
          </div>
          <p>{tr(<>Le cours estime p<sub>calme→calme</sub> = {num(COURSE.stay[0], 3)} et p<sub>agité→agité</sub> = {num(COURSE.stay[1], 3)} : un calme dure en moyenne 1 / (1 − {num(COURSE.stay[0], 3)}) = {num(duration(COURSE.stay[0]), 0)} mois, une agitation {num(duration(COURSE.stay[1]), 0)} mois, et {percent(longRun(COURSE)[0])} des mois sont calmes à long terme.</>,
            <>The course estimates p<sub>calm→calm</sub> = {num(COURSE.stay[0], 3)} and p<sub>turbulent→turbulent</sub> = {num(COURSE.stay[1], 3)}: a calm spell lasts on average 1 / (1 − {num(COURSE.stay[0], 3)}) = {num(duration(COURSE.stay[0]), 0)} months, a turbulent one {num(duration(COURSE.stay[1]), 0)} months, and {percent(longRun(COURSE)[0])} of months are calm in the long run.</>)}</p>
        </section>
    </div>
  );
}

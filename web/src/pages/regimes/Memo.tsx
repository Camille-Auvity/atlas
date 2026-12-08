import type { JSX } from "react";
import { MemoSheet } from "../../components/fiche/Memo";
import { tr } from "../../lib/i18n";

/** The memo of regime detection, to revise from. */
export function RegimeMemo(): JSX.Element {
  return (
    <MemoSheet
      summary={tr("Chaque mois, le marché est dans un régime caché, calme ou agité ; on ne voit que le rendement, tiré d’une loi propre au régime. Le filtre donne, mois après mois, la probabilité d’agitation avec ce qu’on savait à la date.",
        "Each month, the market is in a hidden regime, calm or turbulent; you only see the return, drawn from a law specific to the regime. The filter gives, month after month, the probability of turbulence with what was known at the date.")}
      formula={tr(<>P(agité | r) = f<sub>agité</sub>(r) π / (f<sub>calme</sub>(r) (1 − π) + f<sub>agité</sub>(r) π)</>,
        <>P(turbulent | r) = f<sub>turbulent</sub>(r) π / (f<sub>calm</sub>(r) (1 − π) + f<sub>turbulent</sub>(r) π)</>)}
      formulaNote={tr("π est l’a priori : la probabilité d’agitation d’hier, poussée d’un mois par les probabilités de transition. f est la densité normale du rendement dans chaque régime. Un calme dure en moyenne 1 / (1 − p) mois, p étant la chance de rester calme.",
        "π is the prior: yesterday’s probability of turbulence, moved forward a month by the transition probabilities. f is the normal density of the return in each regime. A calm spell lasts on average 1 / (1 − p) months, p being the chance of staying calm.")}
      use={[
        tr("On cherche des périodes aux comportements différents (calme, agitée) que personne n’annonce.", "You look for periods of different behavior (calm, turbulent) that nobody announces."),
        tr("On veut une probabilité de régime à chaque date, pas une étiquette définitive.", "You want a regime probability at each date, not a final label."),
        tr("Le régime dure : l’agitation d’aujourd’hui prévient de celle de demain.", "The regime lasts: today’s turbulence warns of tomorrow’s."),
      ]}
      pitfalls={[
        { name: tr("Regarder le futur", "Looking at the future"), text: tr("La probabilité lissée relit le passé avec tout ce qui a suivi : elle décrit bien l’histoire, mais ne doit jamais piloter une décision. Utilisez les filtrées, paramètres réestimés à chaque date.", "The smoothed probability rereads the past with everything that followed: it describes history well, but must never drive a decision. Use the filtered ones, with the parameters re-estimated at each date.") },
        { name: tr("Sans mémoire", "Without memory"), text: tr("Si le régime peut changer sans lien avec le mois d’avant, le filtre oscille à chaque rendement un peu extrême.", "If the regime can change with no link to the month before, the filter flickers at every somewhat extreme return.") },
        { name: tr("Peu d’histoire", "Little history"), text: tr("Six paramètres demandent beaucoup d’épisodes agités : sur dix ans, l’estimation est instable.", "Six parameters take many turbulent episodes: over ten years, the estimate is unstable.") },
        { name: tr("Le nombre de régimes", "The number of regimes"), text: tr("C’est une hypothèse, pas une découverte : des queues épaisses suffisent à faire « trouver » un second régime.", "It is an assumption, not a discovery: fat tails are enough to make a second regime be “found”.") },
        { name: tr("Un krach isolé", "An isolated crash"), text: tr("Un modèle qui croit à une agitation durable prend un seul mois extrême pour le début d’une période agitée.", "A model that believes turbulence lasts takes a single extreme month for the start of a turbulent period.") },
      ]}
      know={[
        tr("Les paramètres sont estimés par EM, comme pour un mélange gaussien, avec en plus la mémoire des transitions.", "The parameters are estimated by EM, as for a Gaussian mixture, with the memory of the transitions on top."),
        tr("Le filtre est la même formule de Bayes à chaque mois : l’a priori d’un mois est la probabilité du mois d’avant.", "The filter is the same Bayes formula every month: the prior of one month is the probability of the month before."),
      ]}
      see={[
        { to: "/melanges-gaussiens", name: tr("Mélanges gaussiens et EM", "Gaussian mixtures and EM") },
        { to: "/k-means", name: "k-means" },
        { to: "/dbscan", name: "DBSCAN" },
        { to: "/classification-hierarchique", name: tr("Classification hiérarchique", "Hierarchical clustering") },
      ]}
      source={tr("Source : Introduction to Machine Learning, séance 6. Rendements simulés à partir des paramètres du cours, estimation et filtre calculés en JavaScript dans votre navigateur.",
        "Source: Introduction to Machine Learning, session 6. Returns simulated from the course’s parameters, estimation and filter computed in JavaScript in your browser.")} />
  );
}

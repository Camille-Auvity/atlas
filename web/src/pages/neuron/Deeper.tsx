import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, MINT, SKY } from "../../components/lab/view";
import { computeRun, PROBE, TARGET, trialRun } from "../../lib/challenges/neuron";
import { chain, type Activation } from "../../lib/demos/neuron";
import { tr } from "../../lib/i18n";
import { fixed, HAND_AFTER, HAND_BEFORE, HAND_NAMES, short } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the formula live, the calculation by hand, and the pitfalls. */
export function Deeper({ w, b, g }: { w: number; b: number; g: Activation }): JSX.Element {
  const here = computeRun(w, b, g);
  // The third term of the formula, for the neuron of the lesson and an answer of 1.
  const pull = chain(g === "sigmoid" ? "log" : "squared", g, here.z, TARGET).delta * PROBE;
  const dark = trialRun("off", { sure: "squared", start: -2, origin: "none" });
  const lit = trialRun("off", { sure: "squared", start: -0.5, origin: "none" });
  const bare = trialRun("origin", { sure: "squared", start: -2, origin: "none" });
  const biased = trialRun("origin", { sure: "squared", start: -2, origin: "bias" });
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Un juré qui pèse chaque indice, ajoute son penchant de départ, puis annonce sa réponse. Apprendre, c’est ajuster les poids et le penchant après avoir vu la bonne réponse.",
          "A juror who weighs each clue, adds a leaning of their own, then announces an answer. Learning means adjusting the weights and the leaning after seeing the right answer.")}</p>
        <p>{tr("Un seul neurone ne sait tracer qu’une frontière droite ; en les empilant, on obtient le réseau de neurones.",
          "A single neuron can only draw a straight boundary; stack them and you get the neural network.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>z = b + w · x</>} name={tr("la somme pondérée", "the weighted sum")} value={fixed(here.z, 2)} color={SKY} />
          <span>,</span>
          <Term expr={<>a = g(z)</>} name={tr("la sortie", "the output")} value={fixed(here.a, 3)} color={MINT} />
          <span>,</span>
          <Term expr={<>∂ℓ/∂w = ℓ′(a) · g′(z) · x</>} name={tr("la pente, pour une bonne réponse de 1", "the slope, for a right answer of 1")} value={fixed(pull, 4)} color={AMBER} />
        </div>
        <p>{tr(<>La sigmoïde vaut 1 / (1 + e<sup>−z</sup>) et la ReLU max(0,&nbsp;z). La perte est la log-loss derrière une sigmoïde, la perte au carré sinon. Pour le biais, l’entrée est remplacée par 1.</>,
          <>The sigmoid is 1 / (1 + e<sup>−z</sup>) and the ReLU is max(0,&nbsp;z). The loss is the log loss behind a sigmoid, the squared loss otherwise. For the bias, the input is replaced by 1.</>)}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr("Le premier neurone caché du calcul à la main de la séance 5, pour l’observation (1 ; 2), avec ici une sigmoïde, la log-loss, une bonne réponse de 1 et un pas de 1.", "The first hidden neuron of the by-hand calculation of session 5, for the observation (1; 2), here with a sigmoid, the log loss, a right answer of 1 and a step of 1.")}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Un pas à la main", "One step by hand")}>
            <thead><tr><th scope="col">{tr("grandeur", "quantity")}</th><th scope="col">{tr("avant", "before")}</th><th scope="col">{tr("après un pas", "after one step")}</th></tr></thead>
            <tbody>
              {HAND_NAMES.map((name, i) => (
                <tr key={name}><th scope="row">{name}</th><td className="whole">{HAND_BEFORE[i]}</td><td className="whole">{HAND_AFTER[i]}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>{tr("L’écart a − y vaut −0,62 : chaque poids le reçoit multiplié par son entrée, le biais tel quel. Avec la perte au carré, il serait encore multiplié par g′(z) = 0,235 : un pas environ quatre fois plus petit.", "The gap a − y is −0.62: each weight receives it multiplied by its input, the bias as is. With the squared loss, it would be multiplied again by g′(z) = 0.235: a step about four times smaller.")}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "The pitfalls")}</h2>
        <p>{tr(`Sans biais, la frontière est forcée de passer par l’origine : sur deux classes séparées par une droite qui n’y passe pas, le neurone se trompe sur ${bare.wrong.length} observations sur ${bare.data.length} et manque ${fixed(bare.fresh * 100, 1)} % des nouvelles, même avec dix fois plus de passages. Avec un biais, ${biased.wrong.length === 0 ? "aucune erreur" : `${biased.wrong.length} erreurs`} et ${fixed(biased.fresh * 100, 1)} % de nouvelles manquées.`,
          `Without a bias, the boundary is forced through the origin: on two classes separated by a line that does not pass through it, the neuron gets ${bare.wrong.length} of ${bare.data.length} observations wrong and misses ${fixed(bare.fresh * 100, 1)}% of new ones, even with ten times more epochs. With a bias, ${biased.wrong.length === 0 ? "no errors" : `${biased.wrong.length} errors`} and ${fixed(biased.fresh * 100, 1)}% of new ones missed.`)}</p>
        <p>{tr("Loin de 0, la sigmoïde est plate : avec la perte au carré, un neurone sûr de lui et dans l’erreur n’apprend presque plus. La log-loss compense exactement cette platitude.", "Far from 0, the sigmoid is flat: with the squared loss, a neuron that is confident and wrong hardly learns anymore. The log loss exactly cancels out this flatness.")}</p>
        <p>{tr(`Une ReLU éteinte sur toutes les observations ne reçoit plus aucune correction : avec un biais de départ de −2, elle ne s’allume sur aucune des ${dark.data.length} observations et rien ne bouge en ${dark.epochs} passages (erreur quadratique ${fixed(2 * dark.last, 3)}). Avec un biais de ${short(-0.5)}, elle s’allume sur ${lit.lit} et l’erreur tombe à ${fixed(2 * lit.last, 3)}.`,
          `A ReLU that is off on every observation receives no correction anymore: with a starting bias of −2, it lights on none of the ${dark.data.length} observations and nothing moves in ${dark.epochs} epochs (mean squared error ${fixed(2 * dark.last, 3)}). With a starting bias of ${short(-0.5)}, it lights on ${lit.lit} and the error falls to ${fixed(2 * lit.last, 3)}.`)}</p>
      </section>
    </div>
  );
}

import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, MINT, SKY } from "../../components/lab/view";
import { piecesRun, trialRun } from "../../lib/challenges/forward";
import { courseSteps } from "../../lib/demos/forward";
import { COURSE_NET, forward } from "../../lib/demos/net";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { HAND_ROWS, short } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the formula live, the calculation by hand, and the pitfalls. */
export function Deeper({ x1, x2 }: { x1: number; x2: number }): JSX.Element {
  const here = courseSteps([x1, x2]);
  const squashed = (final: "relu" | "sigmoid" | "none") => trialRun("final", { flat: "none", units: "raw", final }).loss;
  const flat = piecesRun(4, "none");
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Une chaîne d’ateliers : chacun reçoit ce que le précédent a fabriqué, le transforme un peu et le passe au suivant. Au bout, la réponse.", "A chain of workshops: each receives what the previous one made, transforms it a little and passes it on. At the end, the answer.")}</p>
        <p>{tr("Rien n’est appris pendant ce trajet : les poids sont fixés, on ne fait que calculer.", "Nothing is learned along the way: the weights are fixed, we only compute.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>h = max(0,&nbsp;W x + b)</>} name={tr("la couche cachée", "the hidden layer")} value={`(${here.hidden.map((n) => short(n.h)).join(tr(" ; ", ", "))})`} color={SKY} />
          <span>,</span>
          <Term expr={<>ŷ = c + v · h</>} name={tr("la sortie", "the output")} value={short(here.output)} color={MINT} />
          <span>,</span>
          <Term expr={<>W₂(W₁x) = (W₂W₁)x</>} name={tr("sans la ReLU, deux couches n’en font qu’une", "without the ReLU, two layers make just one")} value={tr(`ŷ = ${short(forward(COURSE_NET, [x1, x2], "none").output)} ici`, `ŷ = ${short(forward(COURSE_NET, [x1, x2], "none").output)} here`)} color={AMBER} />
        </div>
        <p>{tr("Chaque ligne de W contient les poids d’un neurone de la couche ; la fonction s’applique à chaque somme séparément.", "Each row of W holds the weights of one neuron of the layer; the function is applied to each sum separately.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr("La passe avant de la séance 5, pour l’observation (1 ; 2) et la cible 2.", "The forward pass from session 5, for the observation (1, 2) and the target 2.")}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("La passe à la main", "The pass by hand")}>
            <thead><tr><th scope="col">{tr("étape", "step")}</th><th scope="col">{tr("calcul", "calculation")}</th><th scope="col">{tr("résultat", "result")}</th></tr></thead>
            <tbody>
              {HAND_ROWS.map(([name, work, found]) => <tr key={name}><th scope="row">{name}</th><td>{work}</td><td className="whole">{found}</td></tr>)}
            </tbody>
          </table>
        </div>
        <p>{tr("Le premier neurone est éteint pour cette observation : sa somme vaut −0,5, il n’ajoute rien à la sortie.", "The first neuron is off for this observation: its sum is −0.5, it adds nothing to the output.")}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "The pitfalls")}</h2>
        <p>{tr("Les nouvelles observations doivent être mises à l’échelle avec les mêmes nombres qu’à l’entraînement, pas avec les leurs.", "New observations must be scaled with the same numbers as in training, not with their own.")}</p>
        <p>{tr(`La sortie doit pouvoir prendre toutes les valeurs de la cible : sur la fonction en V, l’erreur quadratique moyenne est de ${num(squashed("none"), 4)} sans fonction à la sortie, ${num(squashed("relu"), 4)} avec une ReLU, qui y interdit le négatif, et ${num(squashed("sigmoid"), 4)} avec une sigmoïde, qui interdit tout ce qui sort de 0 à 1.`,
          `The output must be able to take every value of the target: on the V-shaped function, the mean squared error is ${num(squashed("none"), 4)} with no function at the output, ${num(squashed("relu"), 4)} with a ReLU, which rules out negatives there, and ${num(squashed("sigmoid"), 4)} with a sigmoid, which rules out anything outside 0 to 1.`)}</p>
        <p>{tr(`Empiler des couches sans fonction ajoute des poids, mais rien à ce que le réseau sait dessiner : quatre couches de quatre neurones, ${flat.weights} poids et biais, et le plan reste d’un seul morceau.`,
          `Stacking layers with no function adds weights, but nothing to what the network can draw: four layers of four neurons, ${flat.weights} weights and biases, and the plane stays in a single piece.`)}</p>
      </section>
    </div>
  );
}

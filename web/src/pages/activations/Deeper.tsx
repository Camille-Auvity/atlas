import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, MINT, TEXT } from "../../components/lab/view";
import { BROKEN, percent, run } from "../../lib/challenges/activations";
import { DATA, FNS, outcome, slope, slopes, start, USUAL, value, WIDTH, type Fn } from "../../lib/demos/activations";
import { num, powers } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { DEPTH, NAME_OF, OFF, OTHER, plain, SCALES, SEED, steep, WHICH } from "./settings";
import { dmath } from "../../lib/dmath";

/** What lies beyond the lesson: the idea in plain words, the formula live, the tables, the calculation by hand, and the pitfalls. */
export function Deeper({ fn, z }: { fn: Fn; z: number }): JSX.Element {
  const large = SCALES[SCALES.length - 1];
  // The six sigmoid layers of the first challenge, with large and usual weights, on two draws.
  const sigmoidDeep = (c: number, seed: number) => outcome("sigmoid", DEPTH, c, BROKEN.deep.rate, seed).right;
  const lucky = outcome("relu", DEPTH, USUAL.relu, 0.1, SEED);
  const unlucky = run("dead", BROKEN.dead);
  const mute = lucky.silent.reduce((s, n) => s + n, 0);
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Chaque neurone fait une somme, puis la passe dans une fonction. Sans elle, des couches empilées ne feraient jamais mieux qu’une droite.", "Each neuron computes a sum, then passes it through a function. Without it, stacked layers would never do better than a straight line.")}</p>
        <p>{tr("Sa forme dit ce que le neurone répond. Sa pente compte autant : pendant l’apprentissage, l’erreur remonte les couches, et chaque neurone la multiplie par la pente de sa fonction.", "Its shape says what the neuron answers. Its slope matters just as much: during learning, the error travels back up the layers, and each neuron multiplies it by the slope of its function.")}</p>
        <p>{tr("Quand cette pente est petite couche après couche, les premières ne reçoivent presque plus rien et n’apprennent pas.", "When that slope is small layer after layer, the first layers receive almost nothing and do not learn.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <p>{tr(`Avec la fonction et la somme de la leçon : ici la ${NAME_OF[fn]}.`, `With the function and the sum of the lesson: here the ${NAME_OF[fn]}.`)}</p>
        <div className="formula panel">
          <Term expr={<>z</>} name={tr("la somme du neurone", "the neuron’s sum")} value={num(z, 1)} color={TEXT} />
          <span>,</span>
          <Term expr={<>g(z)</>} name={tr("ce qu’il répond", "what it answers")} value={num(value(fn, z))} color={MINT} />
          <span>,</span>
          <Term expr={<>g′(z)</>} name={tr("ce qu’il laisse remonter", "what it lets back up")} value={steep(slope(fn, z))} color={AMBER} />
        </div>
        <p>{tr("Dans le retour en arrière, l’erreur qui traverse un neurone est multipliée par g′(z), puis par les poids qui le relient à la couche d’avant.", "On the way back, the error that passes through a neuron is multiplied by g′(z), then by the weights that connect it to the previous layer.")}</p>
      </section>
      <section>
        <h2>{tr("Les quatre fonctions", "The four functions")}</h2>
        <div className="panel hand">
          <table className="fit words" aria-label={tr("Les quatre fonctions", "The four functions")}>
            <thead><tr><th scope="col">{tr("fonction", "function")}</th><th scope="col">g(z)</th><th scope="col">{tr("pente", "slope")}</th></tr></thead>
            <tbody>
              <tr><th scope="row">{NAME_OF.sigmoid}</th><td>1 / (1 + e⁻ᶻ)</td><td>{tr(`g (1 − g), au plus ${num(0.25, 2)}`, `g (1 − g), at most ${num(0.25, 2)}`)}</td></tr>
              <tr><th scope="row">tanh</th><td>(eᶻ − e⁻ᶻ) / (eᶻ + e⁻ᶻ)</td><td>{tr("1 − g², au plus 1", "1 − g², at most 1")}</td></tr>
              <tr><th scope="row">ReLU</th><td>max(0, z)</td><td>{tr("1 si z > 0, sinon 0", "1 if z > 0, otherwise 0")}</td></tr>
              <tr><th scope="row">{NAME_OF.leaky}</th><td>{tr(`z si z > 0, sinon ${num(0.01, 2)} z`, `z if z > 0, otherwise ${num(0.01, 2)} z`)}</td><td>{tr(`1 si z > 0, sinon ${num(0.01, 2)}`, `1 if z > 0, otherwise ${num(0.01, 2)}`)}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>{tr("Quelle fonction choisir, et où", "Which function to choose, and where")}</h2>
        <div className="panel hand">
          <table className="fit words" aria-label={tr("Quelle fonction choisir, et où", "Which function to choose, and where")}>
            <thead><tr><th scope="col">{tr("situation", "situation")}</th><th scope="col">{tr("choix", "choice")}</th><th scope="col">{tr("pourquoi", "why")}</th></tr></thead>
            <tbody>{WHICH.map(([where, choice, why]) => <tr key={where}><th scope="row">{where}</th><td>{choice}</td><td>{why}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr(`Dans le calcul de la séance 5, le premier neurone caché reçoit z = 1 + ${num(0.5, 1)} × 1 − 1 × 2 = −${num(0.5, 1)}.`, `In the session 5 calculation, the first hidden neuron receives z = 1 + ${num(0.5, 1)} × 1 − 1 × 2 = −${num(0.5, 1)}.`)}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Le premier neurone caché du cours, avec chaque fonction", "The course’s first hidden neuron, with each function")}>
            <thead><tr><th scope="col">{tr("fonction", "function")}</th><th scope="col">{tr("sortie", "output")}</th><th scope="col">{tr("pente", "slope")}</th></tr></thead>
            <tbody>{FNS.map((kind) => <tr key={kind}><th scope="row">{NAME_OF[kind]}</th><td>{num(value(kind, OFF))}</td><td>{num(slope(kind, OFF))}</td></tr>)}</tbody>
          </table>
        </div>
        <p>{tr("Avec la ReLU du cours, ce neurone est éteint : cette observation ne lui apporte aucune correction.", "With the course’s ReLU, this neuron is off: this observation brings it no correction.")}</p>
        <p>{tr(`Six sigmoïdes à la suite multiplient l’erreur par au plus ${num(0.25, 2)}⁶ = ${powers(dmath.pow(0.25, 6))}, avant même de compter les poids.`, `Six sigmoids in a row multiply the error by at most ${num(0.25, 2)}⁶ = ${powers(dmath.pow(0.25, 6))}, before even counting the weights.`)}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "The pitfalls")}</h2>
        <p>{tr(`La pente n’est qu’un facteur, les poids multiplient aussi l’erreur : en fin d’entraînement, à η = ${plain(BROKEN.deep.rate)} et c = ${plain(large)}, la sigmoïde à ${DEPTH} couches classe bien ${percent(sigmoidDeep(large, SEED))} des points avec un tirage, ${percent(sigmoidDeep(large, OTHER))} avec un autre ; à c = 1, aucun des deux ne dépasse ${percent(Math.max(sigmoidDeep(1, SEED), sigmoidDeep(1, OTHER)))}. De grands poids peuvent aider, sans garantie.`,
          `The slope is only one factor, the weights multiply the error too: at the end of training, at η = ${plain(BROKEN.deep.rate)} and c = ${plain(large)}, the ${DEPTH}-layer sigmoid classifies ${percent(sigmoidDeep(large, SEED))} of the points correctly with one draw, ${percent(sigmoidDeep(large, OTHER))} with another; at c = 1, neither exceeds ${percent(Math.max(sigmoidDeep(1, SEED), sigmoidDeep(1, OTHER)))}. Large weights can help, with no guarantee.`)}</p>
        <p>{tr(`Un tirage peut tout changer : à η = ${plain(BROKEN.dead.rate)}, la ReLU à ${DEPTH} couches classe bien ${percent(lucky.right)} des points avec un tirage, ${percent(unlucky.right)} avec un autre. C’est rare : sur vingt tirages essayés pour la fiche, un seul finit avec une couche entière muette. D’où l’intérêt d’en essayer plusieurs avant de conclure.`,
          `A draw can change everything: at η = ${plain(BROKEN.dead.rate)}, the ${DEPTH}-layer ReLU classifies ${percent(lucky.right)} of the points correctly with one draw, ${percent(unlucky.right)} with another. It is rare: out of twenty draws tried for the entry, only one ends with an entire layer silent. Hence the value of trying several before concluding.`)}</p>
        <p>{tr(`Quelques neurones muets ne sont pas un drame : dans le réseau qui apprend, ${mute} neurones sur ${DEPTH * WIDTH} ne sont jamais positifs. Une couche entière, si.`,
          `A few silent neurons are no tragedy: in the network that learns, ${mute} neurons out of ${DEPTH * WIDTH} are never positive. An entire layer is.`)}</p>
        <p>{tr(`Des poids trop grands font exploser les pentes des ReLU : à c = ${plain(large)} et ${DEPTH} couches, la première couche reçoit au départ une pente de ${powers(slopes(start(DEPTH, large, SEED), DATA, "relu")[0])}.`,
          `Weights that are too large make ReLU slopes explode: at c = ${plain(large)} and ${DEPTH} layers, the first layer starts out receiving a slope of ${powers(slopes(start(DEPTH, large, SEED), DATA, "relu")[0])}.`)}</p>
      </section>
    </div>
  );
}

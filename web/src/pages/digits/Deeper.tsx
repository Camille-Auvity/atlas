import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, MINT, SKY } from "../../components/lab/view";
import { parameterCount } from "../../lib/demos/cnn";
import { SHAPE, SIDE, type Weighed } from "../../lib/demos/digits";
import { chance } from "../../lib/readings";
import { tr } from "../../lib/i18n";
import { SOFTMAX, TOTAL, two, written } from "./settings";
import { dmath } from "../../lib/dmath";

/** What lies beyond the lesson: the idea in plain words, the formula live, a softmax and a count by hand, the traps and the data. */
export function Deeper({ seen, truth }: { seen: Weighed | null; truth: number | null }): JSX.Element {
  const loss = seen && truth !== null ? two(-dmath.log(Math.max(1e-12, seen.probabilities[truth]))) : "—";
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr(<>Une image de {SIDE} cases de côté, ce sont {SIDE * SIDE} nombres entre 0, le fond, et 1, l’encre. Le réseau ne voit rien d’autre. Il y fait glisser des filtres, garde ce qui répond le plus, recommence sur les cartes obtenues, puis laisse les 192 cases restantes voter pour chacun des dix chiffres.</>, <>An image {SIDE} cells on a side is {SIDE * SIDE} numbers between 0, the background, and 1, the ink. The network sees nothing else. It slides filters over it, keeps what responds most, starts again on the maps obtained, then lets the 192 remaining cells vote for each of the ten digits.</>)}</p>
        <p>{tr("Au départ ses poids sont tirés au hasard. Par petits lots de 20 images, chacun est corrigé dans le sens qui diminue l’erreur.", "At the start its weights are drawn at random. In small batches of 20 images, each is corrected in the direction that lowers the error.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>s_k = w_k · x + b_k</>} name={tr("le score du chiffre k, tiré des 192 cases x", "the score of digit k, drawn from the 192 cells x")} value={seen ? tr(`avance de ${two(seen.lead)}`, `ahead by ${two(seen.lead)}`) : "—"} color={SKY} />
          <span>,</span>
          <Term expr={<>p_k = e^(s_k) / Σ e^(s_j)</>} name={tr("la probabilité du chiffre reconnu", "the probability of the digit recognized")} value={seen ? chance(seen.probabilities[seen.first]) : "—"} color={MINT} />
          <span>,</span>
          <Term expr={<>{tr("perte", "loss")} = − ln p_{tr("vrai", "true")}</>} name={tr("l’erreur sur une image dont on connaît le chiffre", "the error on an image whose digit is known")} value={loss} color={AMBER} />
        </div>
        <p>{tr("L’apprentissage cherche les poids qui rendent la perte petite en moyenne. La rétropropagation donne sa pente selon chaque poids, et Adam avance contre cette pente.", "Learning looks for the weights that make the loss small on average. Backpropagation gives its slope with respect to each weight, and Adam moves against that slope.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr(<>Le softmax, sur trois scores seulement, pour la place. Chaque score passe dans l’exponentielle, puis chaque résultat est divisé par leur somme, ici {two(TOTAL)}.</>, <>The softmax, on three scores only, to save room. Each score goes through the exponential, then each result is divided by their sum, here {two(TOTAL)}.</>)}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Un softmax à la main", "A softmax by hand")}>
            <thead><tr><th scope="col">{tr("chiffre", "digit")}</th><th scope="col">score</th><th scope="col">{tr("exponentielle", "exponential")}</th><th scope="col">{tr("probabilité", "probability")}</th></tr></thead>
            <tbody>{SOFTMAX.map(([digit, score, power, p]) => <tr key={digit}><th scope="row">{digit}</th><td>{score}</td><td>{power}</td><td className="whole">{p}</td></tr>)}</tbody>
          </table>
        </div>
        <p>{tr("Les nombres que le réseau apprend, un biais compris par filtre et par chiffre :", "The numbers the network learns, with one bias per filter and per digit:")}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Les nombres du réseau", "The network’s numbers")}>
            <thead><tr><th scope="col">{tr("étage", "stage")}</th><th scope="col">{tr("calcul", "calculation")}</th><th scope="col">{tr("nombres", "numbers")}</th></tr></thead>
            <tbody>
              <tr><th scope="row">{tr("Filtres de la couche 1", "Filters of layer 1")}</th><td>6 × (25 + 1)</td><td className="whole">156</td></tr>
              <tr><th scope="row">{tr("Filtres de la couche 2", "Filters of layer 2")}</th><td>12 × (6 × 25 + 1)</td><td className="whole">{written(1812)}</td></tr>
              <tr><th scope="row">{tr("Couche reliée", "Connected layer")}</th><td>10 × (192 + 1)</td><td className="whole">{written(1930)}</td></tr>
              <tr><th scope="row">Total</th><td /><td className="whole">{written(parameterCount(SHAPE))}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>{tr("Les pièges", "The traps")}</h2>
        <p>{tr("Le softmax répartit toujours 100 % entre les dix chiffres : devant une croix ou un gribouillis, le réseau nomme tout de même un chiffre, parfois avec assurance.", "The softmax always spreads 100% among the ten digits: faced with a cross or a scribble, the network still names a digit, sometimes with confidence.")}</p>
        <p>{tr("L’image doit ressembler à celles de l’apprentissage : encre claire sur fond sombre, chiffre cadré et centré. Les deux premiers défis montrent ce qu’il en coûte sinon.", "The image must look like those it learnt from: light ink on a dark background, digit framed and centered. The first two challenges show what it costs otherwise.")}</p>
        <p>{tr("La réussite mesurée sur les images de MNIST ne promet pas la même sur vos dessins : une souris, un doigt ou une autre façon d’écrire un 1 ou un 7, et le réseau se trompe plus souvent.", "Success measured on MNIST images does not promise the same on your drawings: a mouse, a finger or another way of writing a 1 or a 7, and the network is wrong more often.")}</p>
        <p>{tr(<>Un réseau de {written(parameterCount(SHAPE))} nombres reste petit. Ceux qui lisent de vrais documents sont bien plus grands.</>, <>A network of {written(parameterCount(SHAPE))} numbers is still small. Those that read real documents are far larger.</>)}</p>
      </section>
      <section>
        <h2>{tr("Les données", "The data")}</h2>
        <p>{tr(<>Les chiffres viennent de MNIST, de Yann LeCun et Corinna Cortes, tiré de collections du NIST : 5&nbsp;000 images pour apprendre et 1&nbsp;000 mises de côté pour mesurer la réussite. Cette sélection est distribuée avec le site sous la même licence, <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>.</>, <>The digits come from MNIST, by Yann LeCun and Corinna Cortes, drawn from NIST collections: 5,000 images to learn from and 1,000 set aside to measure success. This selection is distributed with the site under the same license, <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>.</>)}</p>
        <p>{tr(<>Votre dessin est préparé comme ces images l’ont été : mis à l’échelle dans un carré de 20 cases, puis placé pour que son centre de masse tombe au milieu des {SIDE}. Il ne quitte pas votre navigateur.</>, <>Your drawing is prepared the way these images were: scaled into a square of 20 cells, then placed so that its center of mass falls in the middle of the {SIDE}. It never leaves your browser.</>)}</p>
      </section>
    </div>
  );
}

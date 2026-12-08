import type { JSX } from "react";
import { Link } from "react-router-dom";
import { Term } from "../../components/lab/Term";
import { AMBER, MINT, TEXT } from "../../components/lab/view";
import { BROKEN, right, run } from "../../lib/challenges/backprop";
import { COURSE_NET, cost, measured, moved, read, walk, type Weight } from "../../lib/demos/backprop";
import { num, powers } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { timesText } from "../../lib/times";
import { DEPTHS, factors, INPUTS, LABELS, plain, rows, SLOPE_OF, whole, WIDTHS, WEIGHT_PART, type Row } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the formula live, the calculation by hand, the cost, and the traps. */
export function Deeper({ name, shift, x, y }: { name: Weight; shift: number; x: number[]; y: number }): JSX.Element {
  const slides = walk(COURSE_NET, [1, 2], 2);
  const corner = moved(COURSE_NET, "b1", 0.5);
  const there = walk(moved(COURSE_NET, name, shift), x, y);
  const [reaching, entered] = factors(name, x, there);
  const sizes = [8, 128, 512].map((w) => ({ w, ...cost(INPUTS, w, 2) }));
  const shares = WIDTHS.flatMap((w) => DEPTHS.map((d) => { const c = cost(INPUTS, w, d); return c.backward / c.forward; }));
  const epoch = run("reset", { ...BROKEN.reset, reset: "epoch" }).late;
  const good = right("reset", BROKEN.reset.rate).late;
  const hand: Row[] = [2, 4].flatMap((at) => rows(at, [1, 2], 2, slides)).map(([what, how, found]) => [what.replace(SLOPE_OF, ""), how, found]);
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Le réseau répond, on mesure son erreur. La rétropropagation fait remonter cette erreur de la sortie vers les entrées, et dit à chaque poids de combien la perte changerait s’il bougeait un peu.", "The network answers, and we measure its error. Backpropagation sends that error back from the output toward the inputs, and tells each weight by how much the loss would change if it moved a little.")}</p>
        <p>{tr("C’est la règle de la chaîne : on multiplie les pentes rencontrées sur le chemin, depuis la perte jusqu’au poids, en réutilisant ce que le passage avant a calculé.", "It is the chain rule: you multiply the slopes met along the way, from the loss to the weight, reusing what the forward pass computed.")}</p>
        <p>{tr("Le retour ne change aucun poids. C’est la descente, SGD ou Adam, qui fait ensuite un pas contre ces pentes.", "The backward pass changes no weight. It is the descent, SGD or Adam, that then takes a step against these slopes.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <p>{tr(<>Avec le poids de la partie « {WEIGHT_PART} » : ici {LABELS[name]}.</>, <>With the weight from the “{WEIGHT_PART}” part: here {LABELS[name]}.</>)}</p>
        <div className="formula panel">
          <Term expr={<>δ</>} name={tr("l’erreur arrivée au neurone", "the error reaching the neuron")} value={num(reaching)} color={AMBER} />
          <span>×</span>
          <Term expr={<>e</>} name={tr("ce qui est entré par ce poids", "what entered through this weight")} value={num(entered)} color={MINT} />
          <span>=</span>
          <Term expr={<>∂ℓ/∂w</>} name={tr("la pente de ce poids", "the slope of this weight")} value={num(there.slope[name])} color={TEXT} />
        </div>
        <p>{tr("En sortie, δ vaut l’erreur ŷ − y. À un neurone caché, δ = (ŷ − y) × v × g′(z) : l’erreur de la sortie, le poids qui l’y relie, et la pente de sa fonction. Pour un biais, ce qui entre vaut 1.", "At the output, δ is the error ŷ − y. At a hidden neuron, δ = (ŷ − y) × v × g′(z): the output’s error, the weight that links it there, and the slope of its function. For a bias, what enters is 1.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr(<>L’exemple de la séance 5 : x = (1 ; 2), y = 2. Le passage avant donne ŷ = {num(slides.output, 1)}, l’erreur vaut {num(slides.error, 1)}, et le neurone 1 est éteint. La fiche Réseau de neurones montre ensuite <Link to="/reseau-de-neurones">un pas de descente sur le même exemple</Link>.</>, <>The example from session 5: x = (1, 2), y = 2. The forward pass gives ŷ = {num(slides.output, 1)}, the error is {num(slides.error, 1)}, and neuron 1 is switched off. The Neural network entry then shows <Link to="/reseau-de-neurones">a descent step on the same example</Link>.</>)}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Le retour sur l’exemple du cours", "The backward pass on the course example")}>
            <thead><tr><th scope="col">{tr("poids", "weight")}</th><th scope="col">{tr("calcul", "calculation")}</th><th scope="col">{tr("pente", "slope")}</th></tr></thead>
            <tbody>{hand.map(([what, how, found]) => <tr key={what}><th scope="row">{what}</th><td>{how}</td><td>{num(found)}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>{tr("Pourquoi un seul retour suffit", "Why one backward pass is enough")}</h2>
        <p>{tr("L’erreur arrivée à un neurone sert à tous les poids qui y entrent, puis à tous les neurones d’avant : elle n’est calculée qu’une fois.", "The error that reached a neuron serves every weight entering it, then every neuron before it: it is computed only once.")}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Ce que coûtent toutes les pentes", "What all the slopes cost")}>
            <thead><tr><th scope="col">{tr("neurones par couche", "neurons per layer")}</th><th scope="col">{tr("aller et retour", "forward and backward")}</th><th scope="col">{tr("un poids à la fois", "one weight at a time")}</th></tr></thead>
            <tbody>{sizes.map((s) => <tr key={s.w}><th scope="row">{s.w}</th><td>{whole(s.forward + s.backward)}</td><td>{whole(s.oneByOne)}</td></tr>)}</tbody>
          </table>
        </div>
        <p className="muted small-text">{tr(<>Multiplications pour une observation, avec {INPUTS} entrées et deux couches cachées.</>, <>Multiplications for one observation, with {INPUTS} inputs and two hidden layers.</>)}</p>
        <p>{tr(<>La diapositive annonce la pente de tous les poids « pour environ le coût de deux passages avant » (traduit de l’anglais). Sur les réseaux de la troisième partie, en multiplications, le retour seul coûte de {num(Math.min(...shares), 1)} à {num(Math.max(...shares), 1)} passages avant, et l’aller avec le retour de {num(1 + Math.min(...shares), 1)} à {num(1 + Math.max(...shares), 1)}.</>, <>The slide announces the slope of every weight “for about the cost of two forward passes”. On the networks of the third part, counted in multiplications, the backward pass alone costs {num(Math.min(...shares), 1)} to {num(Math.max(...shares), 1)} forward passes, and the forward pass with the backward pass {num(1 + Math.min(...shares), 1)} to {num(1 + Math.max(...shares), 1)}.</>)}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "The traps")}</h2>
        <p>{tr("Un neurone éteint bloque l’erreur : les poids qui y entrent ne reçoivent rien de cette observation. De même, une entrée nulle ne corrige pas son poids.", "A switched-off neuron blocks the error: the weights entering it receive nothing from this observation. Likewise, a zero input does not correct its weight.")}</p>
        <p>{tr(<>La ReLU a un coude en 0, où sa pente n’est pas définie : au coude b₁ = {plain(read(COURSE_NET, "b1") + 0.5)}, le retour donne {num(walk(corner, [1, 2], 2).slope.b1)} et la mesure {num(measured(corner, [1, 2], 2, "b1"))}. Une vérification faite là semble échouer à tort.</>, <>The ReLU has a kink at 0, where its slope is not defined: at the kink b₁ = {plain(read(COURSE_NET, "b1") + 0.5)}, the backward pass gives {num(walk(corner, [1, 2], 2).slope.b1)} and the measurement {num(measured(corner, [1, 2], 2, "b1"))}. A check made there seems to fail wrongly.</>)}</p>
        <p>{tr(<>Une perte qui descend ne prouve pas que le retour est juste : en vidant les pentes une fois par époque seulement, la fiche obtient sur ce tirage une perte de {powers(epoch)} contre {powers(good)} avec le calcul juste, soit une perte {timesText(epoch, good)}, avec des pentes fausses. Les restes agissent comme un élan que personne n’a réglé.</>, <>A loss that goes down does not prove the backward pass is right: by clearing the slopes only once per epoch, the entry gets on this draw a loss of {powers(epoch)} against {powers(good)} with the correct calculation, a loss {timesText(epoch, good)}, with wrong slopes. The leftovers act like a momentum nobody tuned.</>)}</p>
        <p>{tr("En PyTorch, les pentes s’ajoutent tant qu’on ne les remet pas à zéro : c’est le rôle de zero_grad dans la boucle d’apprentissage.", "In PyTorch, slopes add up until you reset them to zero: that is the role of zero_grad in the training loop.")}</p>
      </section>
    </div>
  );
}

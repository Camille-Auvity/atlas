import { useMemo, useState, type JSX } from "react";
import { Choice, Slider } from "../../components/lab/Controls";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL } from "../../components/lab/view";
import { backward, COURSE_NET, COURSE_SAMPLE, forward, gradientStep, lossOf, zeros, type Net } from "../../lib/demos/net";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";

const corrections: [string, (n: Net) => number][] = [
  [tr("biais de sortie c", "output bias c"), (n) => n[1].b[0]],
  [tr("poids de sortie v₁", "output weight v₁"), (n) => n[1].w[0][0]],
  [tr("poids de sortie v₂", "output weight v₂"), (n) => n[1].w[0][1]],
  [tr("neurone 1 : biais", "neuron 1: bias"), (n) => n[0].b[0]],
  [tr("neurone 2 : biais", "neuron 2: bias"), (n) => n[0].b[1]],
  [tr("neurone 2 : poids de x₁", "neuron 2: weight of x₁"), (n) => n[0].w[1][0]],
  [tr("neurone 2 : poids de x₂", "neuron 2: weight of x₂"), (n) => n[0].w[1][1]],
];

/** What lies beyond the lesson: the idea in plain words, the formula live on a trained network, and the course example by hand. */
export function Deeper({ net }: { net: Net }): JSX.Element {
  const [neuron, setNeuron] = useState(0);
  const [handEta, setHandEta] = useState(0.05);
  const first = net[0];
  const chosen = Math.min(neuron, first.b.length - 1);
  const weights = first.w[chosen];
  const hand = useMemo(() => {
    const pass = forward(COURSE_NET, COURSE_SAMPLE.x);
    const slope = zeros(COURSE_NET);
    backward(COURSE_NET, COURSE_SAMPLE, "regression", slope);
    return { pass, slope };
  }, []);
  const stepped = gradientStep(COURSE_NET, [COURSE_SAMPLE], "regression", handEta);
  const after = forward(stepped, COURSE_SAMPLE.x).output;
  const loss = lossOf(after, COURSE_SAMPLE.y, "regression");
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Un neurone fait une somme pondérée de ses entrées, comme une régression, puis la passe dans une fonction. Avec ReLU, il ne transmet rien en dessous de zéro : chaque neurone ajoute un pli, et le réseau construit une courbe avec des morceaux droits.",
          "A neuron takes a weighted sum of its inputs, like a regression, then passes it through a function. With ReLU, it passes nothing on below zero: each neuron adds a bend, and the network builds a curve out of straight pieces.")}</p>
        <p>{tr("L'entraînement est une descente de gradient. La rétropropagation fait remonter l'erreur de la sortie vers les entrées et corrige chaque poids en proportion de l'erreur qui l'atteint et de l'entrée qu'il a reçue.",
          "Training is a gradient descent. Backpropagation sends the error back from the output toward the inputs and corrects each weight in proportion to the error that reaches it and the input it received.")}</p>
        <p>{tr("La perte a plusieurs vallées : une autre graine donne un autre réseau. Comparez les réglages sur plusieurs graines, moyennez les réseaux, et sur un tableau bruité de taille moyenne, confrontez-le toujours à une forêt et à une régression pénalisée.",
          "The loss has several valleys: another seed gives another network. Compare settings across several seeds, average the networks, and on a noisy table of medium size, always test it against a forest and a penalized regression.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <p>{tr("Sur le réseau entraîné de la première étape.", "On the network trained in the first step.")}</p>
        <Choice question={tr("Quel neurone de la première couche ?", "Which neuron of the first layer?")} value={chosen} options={first.b.map((_, j): [number, string] => [j, String(j + 1)])} onChange={setNeuron} />
        <div className="formula panel">
          <Term expr={<>z = b + w x</>} name={tr(`neurone ${chosen + 1} de la première couche`, `neuron ${chosen + 1} of the first layer`)}
            value={`${num(first.b[chosen], 2)} + (${num(weights[0], 2)}) x`} color={CORAL} />
          <span>,</span>
          <Term expr={<>h = max(0, z)</>} name={tr("il plie en x = −b / w", "it bends at x = −b / w")} value={num(-first.b[chosen] / weights[0], 2)} color={AMBER} />
        </div>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr("L'exemple du cours : deux entrées x = (1 ; 2), deux neurones ReLU, une sortie, et la cible y = 2.", "The course example: two inputs x = (1, 2), two ReLU neurons, one output, and the target y = 2.")}</p>
        <div className="panel hand">
          <table aria-label={tr("Passage avant du cours", "The course’s forward pass")}>
            <thead><tr><th scope="col">{tr("Étape", "Step")}</th><th scope="col">{tr("calcul", "calculation")}</th><th scope="col">{tr("résultat", "result")}</th></tr></thead>
            <tbody>
              <tr><th scope="row">{tr("Neurone 1", "Neuron 1")}</th><td>{tr("z = 1 + 0,5 × 1 − 1 × 2", "z = 1 + 0.5 × 1 − 1 × 2")}</td><td>z = {num(hand.pass.z[0][0], 1)}, h = {num(hand.pass.h[1][0], 0)}</td></tr>
              <tr><th scope="row">{tr("Neurone 2", "Neuron 2")}</th><td>{tr("z = −1 + 1 × 1 + 0,5 × 2", "z = −1 + 1 × 1 + 0.5 × 2")}</td><td>z = {num(hand.pass.z[0][1], 0)}, h = {num(hand.pass.h[1][1], 0)}</td></tr>
              <tr><th scope="row">{tr("Sortie", "Output")}</th><td>{tr("ŷ = 0,5 + 1 × 0 + 2 × 1", "ŷ = 0.5 + 1 × 0 + 2 × 1")}</td><td>ŷ = {num(hand.pass.output, 1)}</td></tr>
              <tr><th scope="row">{tr("Perte", "Loss")}</th><td>½ (ŷ − y)²</td><td>{num(lossOf(hand.pass.output, COURSE_SAMPLE.y, "regression"))}</td></tr>
            </tbody>
          </table>
        </div>
        <p>{tr("Puis le retour en arrière : la pente de la perte pour chaque poids, et un pas de descente. Le neurone 1 est éteint, il ne reçoit rien.", "Then the way back: the slope of the loss for each weight, and one descent step. Neuron 1 is switched off, it receives nothing.")}</p>
        <Slider question={tr("Pas du calcul à la main", "Step of the hand calculation")} value={handEta} output={num(handEta, 2)} min={0.01} max={0.2} step={0.01} onChange={setHandEta} />
        <div className="panel hand">
          <table aria-label={tr("Rétropropagation et un pas de descente", "Backpropagation and one descent step")}>
            <thead><tr><th scope="col">{tr("Poids", "Weight")}</th><th scope="col">{tr("avant", "before")}</th><th scope="col">{tr("pente", "slope")}</th><th scope="col">{tr("après un pas", "after one step")}</th></tr></thead>
            <tbody>
              {corrections.map(([name, read]) => <tr key={name}><th scope="row">{name}</th><td>{num(read(COURSE_NET), 2)}</td><td>{num(read(hand.slope), 2)}</td><td>{num(read(stepped), 3)}</td></tr>)}
              <tr><th scope="row">{tr("Nouvelle perte", "New loss")}</th><td colSpan={3}>ŷ = {num(after)}, {tr("perte", "loss")} {num(loss)}{loss > 0.125 ? tr(" : le pas est trop grand, la perte monte", ": the step is too big, the loss goes up") : ""}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

import { useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { AlongWeight, BackDiagram } from "../components/lab/backCharts";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { LogLines } from "../components/lab/descentCharts";
import { Legend } from "../components/lab/lossCharts";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { BACK_CHALLENGES, BROKEN, RATES, right, run, type BackChallenge, type BackKnobs } from "../lib/challenges/backprop";
import {
  BATCH, COURSE_NET, cost, EPOCHS, HIDDEN, measured, moved, POINTS, read, walk, WEIGHTS, type Walk, type Weight,
} from "../lib/demos/backprop";
import { num, powers } from "../lib/format";
import { backwardReading, costReading, weightReading } from "../lib/readings";
import { timesText } from "../lib/times";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { LANG, LOCALE, tr } from "../lib/i18n";

const WEIGHT_PART = tr("Un poids à la loupe", "A weight up close");
const PARTS = [{ id: "walk", name: tr("Remonter l’erreur", "Sending the error back") }, { id: "weight", name: WEIGHT_PART }, { id: "cost", name: tr("Ce que ça coûte", "What it costs") }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  walk: tr("Le réseau à deux neurones du cours. Après le passage avant, faites remonter l’erreur une étape à la fois, et changez l’observation.", "The two-neuron network of the course. After the forward pass, send the error back one step at a time, and change the observation."),
  weight: tr("Choisissez un poids et déplacez-le seul : la courbe montre la perte. La droite en tirets porte la pente que donne la rétropropagation.", "Pick a weight and move it alone: the curve shows the loss. The dashed line carries the slope that backpropagation gives."),
  cost: tr("Pour descendre, il faut la pente de tous les poids. Comparez la rétropropagation avec la mesure d’un poids après l’autre.", "To go down, you need the slope of every weight. Compare backpropagation with measuring one weight after another."),
};

const STEP = tr("À quelle étape en est le calcul ?", "Which step is the calculation at?");
const FIRST = tr("Que vaut x₁ ?", "What is x₁?");
const SECOND = tr("Que vaut x₂ ?", "What is x₂?");
const WANTED = tr("Quelle réponse attendait-on ?", "What answer was expected?");
const WHICH = tr("Quel poids regarder ?", "Which weight to look at?");
const MOVE = tr("Où placer ce poids ?", "Where to put this weight?");
const WIDE = tr("Combien de neurones par couche ?", "How many neurons per layer?");
const DEEP = tr("Combien de couches cachées ?", "How many hidden layers?");

/** The forward pass, then the four stages of the way back. */
const STEPS = 5;
const LABELS: Record<Weight, string> = { w11: "w₁₁", w12: "w₁₂", w21: "w₂₁", w22: "w₂₂", b1: "b₁", b2: "b₂", v1: "v₁", v2: "v₂", c: "c" };
const OPTIONS = WEIGHTS.map((name): [Weight, string] => [name, LABELS[name]]);
const WIDTHS = [2, 8, 32, 128, 512];
const DEPTHS = [1, 2, 4, 8];
const INPUTS = 20;
const OPENING = { step: 0, x1: 1, x2: 2, y: 2, name: "w22" as Weight, shift: 0, width: 8, depth: 2 };

/** A setting, without needless zeros. */
const plain = (v: number) => {
  const text = String(Math.round(v * 1000) / 1000).replace("-", "−");
  return LANG === "en" ? text : text.replace(".", ",");
};
/** The same number inside a calculation, in brackets when negative. */
const n = (v: number) => (v < 0 ? `(${plain(v)})` : plain(v));
/**
 * A difference of two losses is never quite zero where nothing moves, least of
 * all at a corner. No slope the settings can reach is this small without being zero.
 */
const clean = (v: number) => (Math.abs(v) < 1e-4 ? 0 : v);
const whole = (v: number) => (v < 1e9 ? Math.round(v).toLocaleString(LOCALE) : powers(v));

type Row = [name: string, calculation: string, result: number];

/** What a row says in front of a weight: "pente sur v₁", cut back to "v₁" in the table of the course. */
const SLOPE_OF = tr("pente sur ", "slope of ");

/** The calculations of one step, on the observation shown. */
function rows(step: number, x: number[], y: number, pass: Walk): Row[] {
  const [first, last] = COURSE_NET;
  const sum = (j: number) => `${n(first.b[j])} + ${n(first.w[j][0])} × ${n(x[0])} + ${n(first.w[j][1])} × ${n(x[1])}`;
  if (step === 0) {
    return [
      ["z₁", sum(0), pass.z[0]],
      ["h₁", "max(0, z₁)", pass.h[0]],
      ["z₂", sum(1), pass.z[1]],
      ["h₂", "max(0, z₂)", pass.h[1]],
      ["ŷ", `${n(last.b[0])} + ${n(last.w[0][0])} × ${n(pass.h[0])} + ${n(last.w[0][1])} × ${n(pass.h[1])}`, pass.output],
    ];
  }
  if (step === 1) {
    return [[tr("erreur", "error"), `${n(pass.output)} − ${n(y)}`, pass.error], [tr("perte", "loss"), `½ × ${n(pass.error)}²`, pass.loss]];
  }
  if (step === 2) {
    return [
      [`${SLOPE_OF}v₁`, `${n(pass.error)} × ${n(pass.h[0])}`, pass.slope.v1],
      [`${SLOPE_OF}v₂`, `${n(pass.error)} × ${n(pass.h[1])}`, pass.slope.v2],
      [`${SLOPE_OF}c`, `${n(pass.error)} × 1`, pass.slope.c],
    ];
  }
  if (step === 3) {
    return [0, 1].map((j): Row => [tr(`erreur au neurone ${j + 1}`, `error at neuron ${j + 1}`), `${n(pass.error)} × ${n(last.w[0][j])} × ${pass.z[j] > 0 ? 1 : 0}`, pass.reaching[j]]);
  }
  return [0, 1].flatMap((j): Row[] => [
    [`${SLOPE_OF}w${"₁₂"[j]}₁`, `${n(pass.reaching[j])} × ${n(x[0])}`, pass.slope[j === 0 ? "w11" : "w21"]],
    [`${SLOPE_OF}w${"₁₂"[j]}₂`, `${n(pass.reaching[j])} × ${n(x[1])}`, pass.slope[j === 0 ? "w12" : "w22"]],
    [`${SLOPE_OF}b${"₁₂"[j]}`, `${n(pass.reaching[j])} × 1`, pass.slope[j === 0 ? "b1" : "b2"]],
  ]);
}

/** The error that reaches the neuron of a weight, and what entered through that weight. */
function factors(name: Weight, x: number[], pass: Walk): [reaching: number, entered: number] {
  if (name === "c") return [pass.error, 1];
  if (name === "v1" || name === "v2") return [pass.error, pass.h[name === "v1" ? 0 : 1]];
  const j = name === "w11" || name === "w12" || name === "b1" ? 0 : 1;
  return [pass.reaching[j], name === "b1" || name === "b2" ? 1 : x[name === "w11" || name === "w21" ? 0 : 1]];
}

/** The picture of a broken backward pass: its loss along the epochs, beside the right calculation. */
function Challenged({ challenge, knobs }: { challenge: BackChallenge; knobs: BackKnobs }): JSX.Element {
  return (
    <>
      <LogLines xName={tr("époques", "epochs")} span={EPOCHS} label={tr("La perte au fil des époques, avec votre retour et avec le calcul juste", "The loss over the epochs, with your backward pass and with the correct calculation")}
        series={[
          { name: tr("vous", "you"), color: CORAL, values: run(challenge.id, knobs).losses },
          { name: tr("juste", "correct"), color: MINT, values: right(challenge.id, knobs.rate).losses, dashed: true },
        ]} />
      <Legend entries={[[CORAL, tr("votre retour", "your backward pass")], [MINT, tr("le calcul juste au même pas (tirets)", "the correct calculation at the same step (dashes)")]]} />
      <p className="muted small-text">
        {tr(
          <>{POINTS.length} points en forme de V, une entrée, {HIDDEN} neurones ReLU, {EPOCHS} époques par mini-lots de {BATCH}. La perte, ½ (ŷ − y)² en moyenne, est tracée en échelle logarithmique.
        La vérification compare, au deuxième mini-lot, les pentes utilisées avec celles mesurées en bougeant chaque nombre du réseau d’un millionième.</>,
          <>{POINTS.length} points in a V shape, one input, {HIDDEN} ReLU neurons, {EPOCHS} epochs in mini-batches of {BATCH}. The loss, ½ (ŷ − y)² on average, is drawn on a logarithmic scale.
        The check compares, on the second mini-batch, the slopes used with those measured by nudging each number of the network by a millionth.</>,
        )}
      </p>
    </>
  );
}

export default function Backprop(): JSX.Element {
  useDocumentTitle(tr("Atlas — Rétropropagation", "Atlas — Backpropagation"));

  const [part, setPart] = useState<Part>("walk");
  const [step, setStep] = useState(OPENING.step);
  const [x1, setX1] = useState(OPENING.x1);
  const [x2, setX2] = useState(OPENING.x2);
  const [y, setY] = useState(OPENING.y);
  const [name, setName] = useState<Weight>(OPENING.name);
  const [shift, setShift] = useState(OPENING.shift);
  const [width, setWidth] = useState(OPENING.width);
  const [depth, setDepth] = useState(OPENING.depth);
  const [broken, setBroken] = useState(() => untouched(BACK_CHALLENGES));

  const x = [x1, x2];
  const here = walk(COURSE_NET, x, y);
  const net = moved(COURSE_NET, name, shift);
  const there = walk(net, x, y);
  const counted = cost(INPUTS, width, depth);
  const ratio = counted.oneByOne / (counted.forward + counted.backward);

  const result = () => {
    if (part === "walk") {
      const headline: [string, string] = step === 0 ? [tr("La réponse du réseau, ŷ", "The network’s answer, ŷ"), num(here.output)]
        : step === 1 ? [tr("L’erreur en sortie, ŷ − y", "The output error, ŷ − y"), num(here.error)]
        : step === 2 ? [tr("La pente sur v₂", "The slope of v₂"), num(here.slope.v2)]
        : step === 3 ? [tr("L’erreur arrivée au neurone 2", "The error reaching neuron 2"), num(here.reaching[1])]
        : [tr("Pentes nulles", "Zero slopes"), tr(`${Object.values(here.slope).filter((v) => v === 0).length} sur ${WEIGHTS.length}`, `${Object.values(here.slope).filter((v) => v === 0).length} of ${WEIGHTS.length}`)];
      return <ResultCard wide headline={headline} reading={backwardReading({ step, pass: here })} figures={[[tr("Réponse attendue", "Expected answer"), num(y)], [tr("Perte, ½ (ŷ − y)²", "Loss, ½ (ŷ − y)²"), num(here.loss)]]} />;
    }
    if (part === "weight") {
      const slope = there.slope[name];
      const nudged = clean(measured(net, x, y, name));
      return (
        <ResultCard wide headline={[tr("La pente par rétropropagation", "The slope by backpropagation"), num(slope)]} reading={weightReading({ slope, measured: nudged })}
          figures={[[tr("Mesurée en bougeant le poids", "Measured by moving the weight"), num(nudged)], [tr(`Le poids ${LABELS[name]} vaut`, `The weight ${LABELS[name]} is`), num(read(net, name), 1)], [tr("Perte ici", "Loss here"), num(there.loss)]]} />
      );
    }
    return (
      <ResultCard wide headline={[tr("Un poids à la fois, face à la rétropropagation", "One weight at a time, against backpropagation"), tr(`${whole(ratio)} fois plus`, `${whole(ratio)} times more`)]} reading={costReading({ ratio })}
        figures={[
          [tr("Nombres à corriger", "Numbers to correct"), whole(counted.parameters)],
          [tr("Rétropropagation", "Backpropagation"), whole(counted.forward + counted.backward)],
          [tr("Un poids à la fois", "One weight at a time"), whole(counted.oneByOne)],
          [tr("Le retour, en passages avant", "The way back, in forward passes"), num(counted.backward / counted.forward, 1)],
        ]} />
    );
  };

  const chart = () => {
    if (part === "walk") {
      return (
        <>
          <BackDiagram x={x} pass={here} step={step} label={tr("Le réseau du cours sur cette observation, avec ce que le retour a déjà atteint", "The course network on this observation, with what the way back has already reached")} />
          <Legend entries={[[MINT, tr("à l’aller : les valeurs", "on the way forward: the values")], [AMBER, tr("au retour : les erreurs et les pentes", "on the way back: the errors and the slopes")]]} />
          <ul className="calc" aria-label={tr("Le calcul de cette étape", "The calculation of this step")}>
            {rows(step, x, y, here).map(([what, how, found]) => <li key={what}><b>{what}</b> = <span>{how}</span> = <b>{num(found)}</b></li>)}
          </ul>
          <p className="muted small-text">{tr(<>L’aller refait la fiche voisine : <Link to="/propagation-avant">le passage avant en détail</Link>.</>, <>The way forward redoes the neighboring entry: <Link to="/propagation-avant">the forward pass in detail</Link>.</>)}</p>
        </>
      );
    }
    if (part === "weight") {
      return (
        <>
          <AlongWeight name={name} shift={shift} x={x} y={y} slope={there.slope[name]} label={tr("Sur le réseau du cours, la perte selon ce poids, et la pente à l’endroit choisi", "On the course network, the loss as a function of this weight, and the slope at the chosen spot")} />
          <Legend entries={[[MINT, tr("la perte", "the loss")], [AMBER, tr("la pente par rétropropagation (tirets)", "the slope by backpropagation (dashes)")]]} />
          <p className="muted small-text">
            {tr(
              <>L’observation est celle de la première partie : x₁ = {plain(x1)}, x₂ = {plain(x2)}, réponse attendue {plain(y)}. Dans le nom d’un poids caché, le premier chiffre est le neurone et le second l’entrée : w₂₁ va de x₁ au neurone 2. v₁ et v₂ vont des neurones à la sortie ; b₁, b₂ et c sont les biais.
            La mesure bouge le poids d’un millionième de chaque côté et divise l’écart des deux pertes par la distance.</>,
              <>The observation is the one from the first part: x₁ = {plain(x1)}, x₂ = {plain(x2)}, expected answer {plain(y)}. In the name of a hidden weight, the first digit is the neuron and the second the input: w₂₁ goes from x₁ to neuron 2. v₁ and v₂ go from the neurons to the output; b₁, b₂ and c are the biases.
            The measurement moves the weight by a millionth on each side and divides the gap between the two losses by the distance.</>,
            )}
          </p>
        </>
      );
    }
    const counts = WIDTHS.map((w) => cost(INPUTS, w, depth));
    return (
      <>
        <LogLines xName={tr("neurones par couche", "neurons per layer")} span={WIDTHS.length - 1} floor={10} ceiling={1e15} count={WIDTHS.indexOf(width)}
          ticks={WIDTHS.map((w, i) => [i, String(w)])} label={tr("Les multiplications selon la largeur du réseau, pour les deux façons d’obtenir toutes les pentes", "The multiplications by network width, for the two ways of getting all the slopes")}
          series={[
            { name: tr("un par un", "one by one"), color: CORAL, values: counts.map((c) => c.oneByOne) },
            { name: tr("retour", "backward"), color: MINT, values: counts.map((c) => c.forward + c.backward) },
          ]} />
        <Legend entries={[[CORAL, tr("un poids à la fois", "one weight at a time")], [MINT, tr("rétropropagation : un aller et un retour", "backpropagation: one forward and one backward pass")]]} />
        <p className="muted small-text">
          {tr(
            <>Réseau de {INPUTS} entrées et une sortie, pour une observation ; seules les multiplications sont comptées. Un passage avant en fait une par poids.
          Un poids à la fois : un passage avant pour partir, puis un de plus par nombre bougé d’un seul côté ; le bouger des deux côtés coûterait le double.</>,
            <>A network of {INPUTS} inputs and one output, for one observation; only the multiplications are counted. A forward pass makes one per weight.
          One weight at a time: one forward pass to start, then one more per number nudged on one side only; nudging it on both sides would cost double.</>,
          )}
        </p>
      </>
    );
  };

  const observation = (
    <>
      <Slider question={FIRST} value={x1} output={plain(x1)} min={-2} max={2} step={0.5} ends={["−2", "2"]} onChange={setX1} />
      <Slider question={SECOND} value={x2} output={plain(x2)} min={-2} max={2} step={0.5} ends={["−2", "2"]} onChange={setX2} />
      <Slider question={WANTED} value={y} output={plain(y)} min={-2} max={4} step={0.5} ends={["−2", "4"]} onChange={setY} />
    </>
  );

  const controls = () => {
    if (part === "walk") {
      return (
        <>
          <Slider question={STEP} value={step} output={tr(`${step + 1} sur ${STEPS}`, `${step + 1} of ${STEPS}`)} min={0} max={STEPS - 1} ends={[tr("l’aller", "forward pass"), tr("fin du retour", "end of the way back")]} onChange={setStep} />
          <button type="button" className="btn small" disabled={step === STEPS - 1} onClick={() => setStep(step + 1)}>{tr("Étape suivante", "Next step")}</button>
          {observation}
          <button type="button" className="btn small" onClick={() => { setStep(OPENING.step); setX1(OPENING.x1); setX2(OPENING.x2); setY(OPENING.y); }}>{tr("Réinitialiser", "Reset")}</button>
        </>
      );
    }
    if (part === "weight") {
      return (
        <>
          <Choice question={WHICH} value={name} options={OPTIONS} onChange={(next) => { setName(next); setShift(0); }} />
          <Slider question={MOVE} value={shift} output={`${LABELS[name]} = ${plain(read(net, name))}`} min={-3} max={3} step={0.1} ends={[tr("plus bas", "lower"), tr("plus haut", "higher")]} onChange={setShift} />
          <button type="button" className="btn small" onClick={() => setShift(0)}>{tr("Revenir à la valeur du cours", "Back to the course value")}</button>
        </>
      );
    }
    return (
      <>
        <Slider question={WIDE} value={WIDTHS.indexOf(width)} output={String(width)} min={0} max={WIDTHS.length - 1} ends={["2", "512"]} onChange={(i) => setWidth(WIDTHS[i])} />
        <Slider question={DEEP} value={DEPTHS.indexOf(depth)} output={String(depth)} min={0} max={DEPTHS.length - 1} ends={["1", "8"]} onChange={(i) => setDepth(DEPTHS[i])} />
      </>
    );
  };

  return (
    <ThreeMoments to="/retropropagation" title={tr("Rétropropagation", "Backpropagation")}
      lead={tr("Comment l’erreur remonte un réseau et dit à chaque poids dans quel sens bouger.", "How the error travels back up a network and tells each weight which way to move.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={BACK_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.id === "slope" && (
                <Choice question={tr("Par quoi multiplier l’erreur qui traverse un neurone ?", "What to multiply the error by as it passes through a neuron?")} value={knobs.through}
                  options={[["nothing", tr("par rien", "by nothing")], ["value", tr("par g(z)", "by g(z)")], ["slope", tr("par g′(z)", "by g′(z)")]]} onChange={(through) => set({ through })} />
              )}
              {challenge.id === "early" && (
                <Choice question={tr("Quand corriger les poids de sortie ?", "When to update the output weights?")} value={knobs.when}
                  options={[["early", tr("dès que leur pente est connue", "as soon as their slope is known")], ["after", tr("après tout le retour", "after the whole backward pass")]]} onChange={(when) => set({ when })} />
              )}
              {challenge.id === "reset" && (
                <Choice question={tr("Quand remettre les pentes à zéro ?", "When to reset the slopes to zero?")} value={knobs.reset}
                  options={[["never", tr("jamais", "never")], ["epoch", tr("à chaque époque", "every epoch")], ["batch", tr("à chaque mini-lot", "every mini-batch")]]} onChange={(reset) => set({ reset })} />
              )}
              <Slider question={tr("Quelle taille de pas ?", "What step size?")} value={RATES.indexOf(knobs.rate)} output={`η = ${plain(knobs.rate)}`} min={0} max={RATES.length - 1} ends={[tr("petit", "small"), tr("grand", "large")]} onChange={(i) => set({ rate: RATES[i] })} />
            </>
          )} />
      )}
      course={() => {
        const slides = walk(COURSE_NET, [1, 2], 2);
        const corner = moved(COURSE_NET, "b1", 0.5);
        const [reaching, entered] = factors(name, x, there);
        const sizes = [8, 128, 512].map((w) => ({ w, ...cost(INPUTS, w, 2) }));
        const shares = WIDTHS.flatMap((w) => DEPTHS.map((d) => { const c = cost(INPUTS, w, d); return c.backward / c.forward; }));
        const epoch = run("reset", { ...BROKEN.reset, reset: "epoch" }).late;
        const good = right("reset", BROKEN.reset.rate).late;
        const hand: Row[] = [2, 4].flatMap((at) => rows(at, [1, 2], 2, slides)).map(([what, how, found]) => [what.replace(SLOPE_OF, ""), how, found]);
        return (
          <CourseSheet
            retain={tr([
              "Le passage avant calcule et garde les valeurs ; le retour les réutilise.",
              "La pente d’un poids, c’est l’erreur arrivée à son neurone multipliée par ce qui est entré par ce poids.",
              "Un seul retour donne la pente de tous les poids, pour environ le coût de deux passages avant.",
              "Un retour écrit à la main se vérifie en bougeant les poids : une perte qui descend ne prouve rien.",
            ], [
              "The forward pass computes and keeps the values; the backward pass reuses them.",
              "The slope of a weight is the error that reached its neuron times what entered through that weight.",
              "A single backward pass gives the slope of every weight, for about the cost of two forward passes.",
              "A backward pass written by hand is checked by nudging the weights: a loss that goes down proves nothing.",
            ])}
            source={<>{tr("Source : Introduction to Machine Learning, séance 5 : la règle de la chaîne, le passage avant qui garde ses valeurs, l’erreur qui remonte, le neurone éteint qui n’apprend rien et la boucle d’apprentissage. La méthode a été popularisée par l’article de Rumelhart, Hinton et Williams, 1986. La vérification en bougeant les poids, le compte des multiplications, le coude de la ReLU en 0, zero_grad et les trois erreurs vont au-delà des diapositives. Points simulés pour la fiche, réseaux entraînés en JavaScript dans votre navigateur. Voir aussi", "Source: Introduction to Machine Learning, session 5: the chain rule, the forward pass that keeps its values, the error that travels back, the switched-off neuron that learns nothing and the training loop. The method was popularized by the article by Rumelhart, Hinton and Williams, 1986. Checking by nudging the weights, the count of multiplications, the kink of the ReLU at 0, zero_grad and the three mistakes go beyond the slides. Simulated points for the entry, networks trained in JavaScript in your browser. See also")}{" "}
              <Link to="/neurone">{tr("le neurone seul", "the single neuron")}</Link> · <Link to="/propagation-avant">{tr("la propagation avant", "forward propagation")}</Link> · <Link to="/reseau-de-neurones">{tr("le réseau de neurones", "the neural network")}</Link> · <Link to="/fonctions-activation">{tr("les fonctions d’activation", "activation functions")}</Link> · <Link to="/descente-de-gradient">{tr("la descente de gradient", "gradient descent")}</Link></>}>
            <section>
              <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
              <p>{tr("Le réseau répond, on mesure son erreur. La rétropropagation fait remonter cette erreur de la sortie vers les entrées, et dit à chaque poids de combien la perte changerait s’il bougeait un peu.", "The network answers, and we measure its error. Backpropagation sends that error back from the output toward the inputs, and tells each weight by how much the loss would change if it moved a little.")}</p>
              <p>{tr("C’est la règle de la chaîne : on multiplie les pentes rencontrées sur le chemin, depuis la perte jusqu’au poids, en réutilisant ce que le passage avant a calculé.", "It is the chain rule: you multiply the slopes met along the way, from the loss to the weight, reusing what the forward pass computed.")}</p>
              <p>{tr("Le retour ne change aucun poids. C’est la descente, SGD ou Adam, qui fait ensuite un pas contre ces pentes.", "The backward pass changes no weight. It is the descent, SGD or Adam, that then takes a step against these slopes.")}</p>
            </section>
            <section>
              <h2>{tr("La formule, en direct", "The formula, live")}</h2>
              <p>{tr(<>Avec le poids de la partie « Un poids à la loupe » : ici {LABELS[name]}.</>, <>With the weight from the “{WEIGHT_PART}” part: here {LABELS[name]}.</>)}</p>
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
              <p>{tr(<>La ReLU a un coude en 0, où sa pente n’est pas définie : au coude b₁ = {plain(1.5)}, le retour donne {num(walk(corner, [1, 2], 2).slope.b1)} et la mesure {num(measured(corner, [1, 2], 2, "b1"))}. Une vérification faite là semble échouer à tort.</>, <>The ReLU has a kink at 0, where its slope is not defined: at the kink b₁ = {plain(1.5)}, the backward pass gives {num(walk(corner, [1, 2], 2).slope.b1)} and the measurement {num(measured(corner, [1, 2], 2, "b1"))}. A check made there seems to fail wrongly.</>)}</p>
              <p>{tr(<>Une perte qui descend ne prouve pas que le retour est juste : en vidant les pentes une fois par époque seulement, la fiche obtient sur ce tirage une perte de {powers(epoch)} contre {powers(good)} avec le calcul juste, soit une perte {timesText(epoch, good)}, avec des pentes fausses. Les restes agissent comme un élan que personne n’a réglé.</>, <>A loss that goes down does not prove the backward pass is right: by clearing the slopes only once per epoch, the entry gets on this draw a loss of {powers(epoch)} against {powers(good)} with the correct calculation, a loss {timesText(epoch, good)}, with wrong slopes. The leftovers act like a momentum nobody tuned.</>)}</p>
              <p>{tr("En PyTorch, les pentes s’ajoutent tant qu’on ne les remet pas à zéro : c’est le rôle de zero_grad dans la boucle d’apprentissage.", "In PyTorch, slopes add up until you reset them to zero: that is the role of zero_grad in the training loop.")}</p>
            </section>
          </CourseSheet>
        );
      }} />
  );
}

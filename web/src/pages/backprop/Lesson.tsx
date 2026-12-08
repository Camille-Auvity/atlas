import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice } from "../../components/lab/Controls";
import { BACK_CHALLENGES, BROKEN, right, run } from "../../lib/challenges/backprop";
import { capital, compare, SIDES } from "../../lib/compare";
import { COURSE_NET, cost, measured, moved, RIGHT, walk, WEIGHTS, type Bug, type Weight } from "../../lib/demos/backprop";
import { num, powers } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { backwardReading, costReading, weightReading } from "../../lib/readings";
import { timesText } from "../../lib/times";
import { Deeper } from "./Deeper";
import { clean, factors, INPUTS, OPENING, plain, STEPS, THROUGH, THROUGH_OPTIONS, WHEN, WHEN_OPTIONS, whole } from "./settings";
import { Along, Back, Challenged, Costs, Observation, Size, Stage, Which } from "./views";

/** What a run ends at, beside the correct calculation, and how far its slopes are from the measured ones. */
const fate = (here: { late: number; check: number }, good: { late: number }) => tr(
  `Perte finale ${powers(here.late)}, contre ${powers(good.late)} avec le calcul juste ; écart avec la vérification : ${powers(here.check)}.`,
  `Final loss ${powers(here.late)}, against ${powers(good.late)} with the correct calculation; gap with the check: ${powers(here.check)}.`,
);

const SLOPE = BACK_CHALLENGES.find((c) => c.id === "slope")!;
const EARLY = BACK_CHALLENGES.find((c) => c.id === "early")!;

/** The lesson of backpropagation: the way back step by step, one weight's slope, the cost, and two backward passes that look fine and are wrong. */
export function BackpropLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [step, setStep] = useState(OPENING.step);
  const [x1, setX1] = useState(OPENING.x1);
  const [x2, setX2] = useState(OPENING.x2);
  const [y, setY] = useState(OPENING.y);
  const [name, setName] = useState<Weight>(OPENING.name);
  const [shift, setShift] = useState(OPENING.shift);
  const [width, setWidth] = useState(OPENING.width);
  const [depth, setDepth] = useState(OPENING.depth);
  const [through, setThrough] = useState<Bug["through"]>(BROKEN.slope.through);
  const [when, setWhen] = useState<Bug["when"]>(BROKEN.early.when);
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the runs themselves, not written down.
  const x = [x1, x2];
  const here = walk(COURSE_NET, x, y);
  const net = moved(COURSE_NET, name, shift);
  const there = walk(net, x, y);
  const nudged = clean(measured(net, x, y, name));
  const counted = cost(INPUTS, width, depth);
  const ratio = counted.oneByOne / (counted.forward + counted.backward);

  const course = walk(COURSE_NET, [OPENING.x1, OPENING.x2], OPENING.y);
  const silent = WEIGHTS.filter((w) => course.slope[w] === 0).length;
  const options0 = [course.error, OPENING.x1, course.slope.w11];
  const right0 = options0.indexOf(course.slope.w11);

  const [reaching, entered] = factors("w22", [OPENING.x1, OPENING.x2], course);
  const options1 = [reaching + entered, reaching * entered, course.error];
  const right1 = options1.indexOf(reaching * entered);
  const check1 = clean(measured(COURSE_NET, [OPENING.x1, OPENING.x2], OPENING.y, "w22"));

  const sample = cost(INPUTS, OPENING.width, OPENING.depth);
  const sampleRatio = sample.oneByOne / (sample.forward + sample.backward);
  const level2 = sampleRatio < 2 ? "same" : sampleRatio < 50 ? "ten" : "hundred";
  const labels2 = { ten: tr("une dizaine de fois plus", "about ten times more"), hundred: tr("une centaine de fois plus", "about a hundred times more"), same: tr("à peu près autant", "about as much") };
  const order2 = ["ten", "hundred", "same"] as const;
  const right2 = order2.indexOf(level2);

  const slopeKnobs = { ...RIGHT, through, rate: BROKEN.slope.rate };
  const earlyKnobs = { ...RIGHT, when, rate: BROKEN.early.rate };
  const slopeJudged = SLOPE.judge(slopeKnobs);
  const earlyJudged = EARLY.judge(earlyKnobs);
  const slopeRun = run("slope", slopeKnobs);
  const slopeGood = right("slope", slopeKnobs.rate);
  const earlyRun = run("early", earlyKnobs);
  const earlyGood = right("early", earlyKnobs.rate);
  // The broken settings, whatever the choices made in the lesson.
  const brokenSlope = { here: run("slope", BROKEN.slope), good: right("slope", BROKEN.slope.rate) };
  const brokenEarly = { here: run("early", BROKEN.early), good: right("early", BROKEN.early.rate) };
  const slopeSide = compare(brokenSlope.here.late, brokenSlope.good.late);
  const earlyFound = compare(brokenEarly.here.late, brokenEarly.good.late);
  const earlySide = earlyFound === "same" || earlyFound === "lower" ? earlyFound : "higher";
  const slopeLabels = SIDES;
  const slopeOrder = ["tenfold", "same", "few", "lower"] as const;
  const earlyLabels = { same: tr("à peu près la même", "about the same"), higher: tr("nettement plus haute", "clearly higher"), lower: tr("plus basse", "lower") };
  const earlyOrder = ["same", "higher", "lower"] as const;

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("étape", "step")} <b>{step + 1} / {STEPS}</b></span>
          <span>{tr("perte", "loss")} <b>{num(here.loss)}</b></span>
          <span>{tr("pentes nulles", "zero slopes")} <b>{WEIGHTS.filter((w) => here.slope[w] === 0).length} / {WEIGHTS.length}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("pente par rétropropagation", "slope by backpropagation")} <b>{num(there.slope[name])}</b></span>
          <span>{tr("pente mesurée", "measured slope")} <b>{num(nudged)}</b></span>
          <span>{tr("perte", "loss")} <b>{num(there.loss)}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("nombres à corriger", "numbers to correct")} <b>{whole(counted.parameters)}</b></span>
          <span>{tr("un poids à la fois", "one weight at a time")} <b>{tr(`${whole(ratio)} fois plus`, `${whole(ratio)} times more`)}</b></span>
        </div>
      );
    }
    const judged = active === 3 ? slopeJudged : earlyJudged;
    return (
      <div className="lesson-readout">
        <span>{judged.measure[0]} <b>{judged.measure[1]}</b></span>
        {judged.figures.slice(0, 2).map(([label, value]) => <span key={label}>{label} <b>{value}</b></span>)}
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <Back x={x} y={y} here={here} step={step} />}
      {active === 1 && <Along name={name} shift={shift} x={x} y={y} slope={there.slope[name]} />}
      {active === 2 && <Costs width={width} depth={depth} />}
      {active === 3 && <Challenged challenge={SLOPE} knobs={slopeKnobs} />}
      {active === 4 && <Challenged challenge={EARLY} knobs={earlyKnobs} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Remonter l’erreur, une étape à la fois", "Sending the error back, one step at a time")}
          keep={guessed.walk ? tr("la rétropropagation part de l’erreur en sortie et la fait remonter neurone après neurone, en multipliant les pentes rencontrées. Un neurone éteint bloque l’erreur : les poids qui y entrent ne reçoivent rien.", "backpropagation starts from the output error and sends it back neuron after neuron, multiplying the slopes met. A switched-off neuron blocks the error: the weights entering it receive nothing.") : undefined}>
          <p>{tr(`Le réseau de la séance 5 répond ${num(course.output, 1)} à l’observation (${plain(OPENING.x1)} ; ${plain(OPENING.x2)}), pour une cible de ${plain(OPENING.y)} : l’erreur vaut ${num(course.error, 1)}. Le retour la fait remonter de la sortie vers les entrées et donne à chaque poids sa pente, c’est-à-dire de combien la perte changerait s’il bougeait un peu.`,
            `The network of session 5 answers ${num(course.output, 1)} to the observation (${plain(OPENING.x1)}, ${plain(OPENING.x2)}), for a target of ${plain(OPENING.y)}: the error is ${num(course.error, 1)}. The way back sends it from the output toward the inputs and gives each weight its slope, that is, by how much the loss would change if it moved a little.`)}</p>
          <Quiz question={tr(`Le neurone 1 est éteint (z₁ = ${plain(course.z[0])}). Quelle pente le retour donne-t-il à w₁₁, le poids qui y entre depuis x₁ ?`, `Neuron 1 is off (z₁ = ${plain(course.z[0])}). What slope does the way back give to w₁₁, the weight entering it from x₁?`)}
            options={options0.map(plain)}
            right={right0}
            onAnswer={() => { guess("walk"); setStep(STEPS - 1); }}
            why={tr(`${plain(course.slope.w11)} : la pente de la ReLU est nulle sur un neurone éteint, et l’erreur ne passe pas. Au total, ${silent} pentes sur ${WEIGHTS.length} sont nulles pour cette observation.`,
              `${plain(course.slope.w11)}: the slope of the ReLU is zero on a switched-off neuron, and the error does not pass. In all, ${silent} slopes out of ${WEIGHTS.length} are zero for this observation.`)} />
          <Do>
            <Stage step={step} onChange={setStep} />
            <Observation x1={x1} x2={x2} y={y} onX1={setX1} onX2={setX2} onY={setY} />
            <button type="button" className="btn small" onClick={() => { setStep(OPENING.step); setX1(OPENING.x1); setX2(OPENING.x2); setY(OPENING.y); }}>{tr("Réinitialiser", "Reset")}</button>
          </Do>
          <See>{backwardReading({ step, pass: here })}</See>
        </Step>

        <Step title={tr("La pente d’un poids : l’erreur arrivée fois ce qui entre", "A weight’s slope: the error that arrived times what enters")}
          keep={guessed.weight ? tr("la pente d’un poids, c’est l’erreur arrivée à son neurone multipliée par ce qui est entré par ce poids (1 pour un biais). Bouger le poids d’un millionième de chaque côté donne la même pente : c’est la vérification.", "the slope of a weight is the error that reached its neuron times what entered through that weight (1 for a bias). Nudging the weight by a millionth on each side gives the same slope: that is the check.") : undefined}>
          <p>{tr(`Prenons w₂₂ : il apporte x₂ = ${plain(OPENING.x2)} au neurone 2. L’erreur arrivée au neurone 2 vaut ${plain(reaching)}. La courbe montre la perte quand on bouge ce seul poids ; la droite en tirets porte la pente que donne le retour.`,
            `Take w₂₂: it brings x₂ = ${plain(OPENING.x2)} to neuron 2. The error that reached neuron 2 is ${plain(reaching)}. The curve shows the loss as this single weight moves; the dashed line carries the slope the way back gives.`)}</p>
          <Quiz question={tr(`L’erreur arrivée au neurone 2 vaut ${plain(reaching)}, et ${plain(entered)} entre par w₂₂. La pente de w₂₂ vaut…`, `The error that reached neuron 2 is ${plain(reaching)}, and ${plain(entered)} enters through w₂₂. The slope of w₂₂ is…`)}
            options={options1.map(plain)}
            right={right1}
            onAnswer={() => { guess("weight"); setName("w22"); setShift(0); }}
            why={tr(`${plain(reaching * entered)} : l’erreur arrivée au neurone fois ce qui est entré par ce poids. En bougeant w₂₂ d’un millionième de chaque côté, on mesure ${num(check1)} : la même pente.`,
              `${plain(reaching * entered)}: the error that reached the neuron times what entered through this weight. Nudging w₂₂ by a millionth on each side measures ${num(check1)}: the same slope.`)} />
          <Do><Which name={name} shift={shift} net={net} onName={setName} onShift={setShift} /></Do>
          <See>{weightReading({ slope: there.slope[name], measured: nudged })}</See>
        </Step>

        <Step title={tr("Un seul retour pour tous les poids", "A single way back for every weight")}
          keep={guessed.cost ? tr("l’erreur arrivée à un neurone sert à tous les poids qui y entrent, puis aux neurones d’avant : un seul retour donne la pente de tous les poids, pour environ le coût de deux passages avant.", "the error that reached a neuron serves every weight entering it, then the neurons before: a single way back gives the slope of every weight, for about the cost of two forward passes.") : undefined}>
          <p>{tr(`Pour descendre, il faut la pente de tous les poids. On pourrait les mesurer un par un, en bougeant chacun : un passage avant par poids. Un réseau de ${INPUTS} entrées et deux couches cachées de ${OPENING.width} neurones a ${whole(sample.parameters)} nombres à corriger.`,
            `To go down, you need the slope of every weight. You could measure them one by one, nudging each: one forward pass per weight. A network of ${INPUTS} inputs and two hidden layers of ${OPENING.width} neurons has ${whole(sample.parameters)} numbers to correct.`)}</p>
          <Quiz question={tr("Obtenir ainsi la pente de chacun coûte, face à un aller et un retour de rétropropagation…", "Getting the slope of each this way costs, against one forward and one backward pass of backpropagation…")}
            options={order2.map((id) => labels2[id])}
            right={right2}
            onAnswer={() => { guess("cost"); setWidth(OPENING.width); setDepth(OPENING.depth); }}
            why={tr(`${whole(sampleRatio)} fois plus : ${whole(sample.oneByOne)} multiplications, contre ${whole(sample.forward + sample.backward)} pour l’aller et le retour. Le retour seul coûte ${num(sample.backward / sample.forward, 1)} passages avant.`,
              `${whole(sampleRatio)} times more: ${whole(sample.oneByOne)} multiplications, against ${whole(sample.forward + sample.backward)} for the forward and backward passes. The backward pass alone costs ${num(sample.backward / sample.forward, 1)} forward passes.`)} />
          <Do><Size width={width} depth={depth} onWidth={setWidth} onDepth={setDepth} /></Do>
          <See>{costReading({ ratio })}</See>
        </Step>

        <Step title={tr("Le retour qui oublie g′(z)", "The backward pass that forgets g′(z)")}
          keep={guessed.slope ? tr("à chaque neurone caché, l’erreur se multiplie par la pente g′(z) de sa fonction. L’oublier fait traverser l’erreur par les neurones éteints : la perte descend quand même, mais bien moins bas.", "at each hidden neuron, the error is multiplied by the slope g′(z) of its function. Forgetting it lets the error flow through switched-off neurons: the loss still goes down, but far less.") : undefined}>
          <p>{tr(`Un retour écrit à la main, sur ${40} points en forme de V et ${8} neurones ReLU, entraîné par mini-lots. Celui-ci saute g′(z) : l’erreur traverse tous les neurones cachés, éteints compris.`,
            `A backward pass written by hand, on ${40} points in a V shape and ${8} ReLU neurons, trained in mini-batches. This one skips g′(z): the error flows through every hidden neuron, switched-off ones included.`)}</p>
          <Quiz question={tr("À la fin de l’entraînement, sa perte est, par rapport au calcul juste…", "At the end of the training, its loss is, compared with the correct calculation…")}
            options={slopeOrder.map((id) => slopeLabels[id])}
            right={slopeOrder.indexOf(slopeSide)}
            onAnswer={() => { guess("slope"); setThrough("nothing"); }}
            why={tr(`${capital(slopeLabels[slopeSide])} : ${powers(brokenSlope.here.late)}, contre ${powers(brokenSlope.good.late)} avec le calcul juste, soit une perte ${timesText(brokenSlope.here.late, brokenSlope.good.late)}. Elle descend pourtant : c’est la vérification qui voit la faute, avec un écart égal à ${powers(brokenSlope.here.check)} fois la plus grande pente mesurée entre les pentes utilisées et celles qu’on mesure.`,
              `${capital(slopeLabels[slopeSide])}: ${powers(brokenSlope.here.late)}, against ${powers(brokenSlope.good.late)} with the correct calculation, a loss ${timesText(brokenSlope.here.late, brokenSlope.good.late)}. It does go down, though: it is the check that sees the mistake, with a gap of ${powers(brokenSlope.here.check)} times the largest measured slope between the slopes used and those measured.`)} />
          <Do><Choice question={THROUGH} value={through} options={THROUGH_OPTIONS} onChange={setThrough} /></Do>
          <See>{fate(slopeRun, slopeGood)}</See>
        </Step>

        <Step title={tr("La perte ne suffit pas à vérifier", "The loss is not enough to check")}
          keep={guessed.early ? tr("une perte qui descend ne prouve pas que le retour est juste. Pour le savoir, comparez les pentes utilisées avec celles qu’on mesure en bougeant chaque poids d’un millionième.", "a loss that goes down does not prove the backward pass is right. To know, compare the slopes used with those measured by nudging each weight by a millionth.") : undefined}>
          <p>{tr("Second retour fautif : les poids de sortie font leur pas dès que leur pente est connue, puis l’erreur repasse par eux, déjà changés. Rien n’est faux en apparence.",
            "A second faulty backward pass: the output weights take their step as soon as their slope is known, then the error flows back through them, already changed. Nothing looks wrong.")}</p>
          <Quiz question={tr("À la fin de l’entraînement, sa perte est, par rapport au calcul juste…", "At the end of the training, its loss is, compared with the correct calculation…")}
            options={earlyOrder.map((id) => earlyLabels[id])}
            right={earlyOrder.indexOf(earlySide)}
            onAnswer={() => { guess("early"); setWhen("early"); }}
            why={tr(`${capital(earlyLabels[earlySide])} : ${powers(brokenEarly.here.late)}, contre ${powers(brokenEarly.good.late)} avec le calcul juste. La perte ne dit rien de la faute : la vérification, elle, mesure un écart égal à ${powers(brokenEarly.here.check)} fois la plus grande pente mesurée entre les pentes utilisées et celles qu’on mesure.`,
              `${capital(earlyLabels[earlySide])}: ${powers(brokenEarly.here.late)}, against ${powers(brokenEarly.good.late)} with the correct calculation. The loss says nothing of the mistake: the check, though, measures a gap of ${powers(brokenEarly.here.check)} times the largest measured slope between the slopes used and those measured.`)} />
          <Do><Choice question={WHEN} value={when} options={WHEN_OPTIONS} onChange={setWhen} /></Do>
          <See>{fate(earlyRun, earlyGood)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("La pente d’un poids est…", "The slope of a weight is…"),
          options: [tr("l’erreur arrivée à son neurone fois ce qui est entré par ce poids", "the error that reached its neuron times what entered through that weight"), tr("la perte divisée par la valeur du poids", "the loss divided by the value of the weight")], right: 0,
          why: tr(`Pour w₂₂ : ${plain(reaching)} × ${plain(entered)} = ${plain(reaching * entered)}.`, `For w₂₂: ${plain(reaching)} × ${plain(entered)} = ${plain(reaching * entered)}.`),
        },
        {
          question: tr("Pour obtenir la pente de tous les poids…", "To get the slope of every weight…"),
          options: [tr("un passage avant par poids est nécessaire", "one forward pass per weight is needed"), tr("un seul retour suffit", "a single backward pass is enough")], right: 1,
          why: tr(`Sur le réseau de ${whole(sample.parameters)} nombres, un poids à la fois coûte ${whole(sampleRatio)} fois plus de multiplications.`, `On the network of ${whole(sample.parameters)} numbers, one weight at a time costs ${whole(sampleRatio)} times more multiplications.`),
        },
        {
          question: tr("Une perte qui descend prouve que le retour est juste ?", "Does a loss that goes down prove the backward pass is right?"),
          options: [tr("Oui", "Yes"), tr("Non : il faut comparer avec les pentes mesurées", "No: it has to be compared with the measured slopes")], right: 1,
          why: tr(`Corrigé trop tôt, le retour finit à ${powers(brokenEarly.here.late)} de perte, contre ${powers(brokenEarly.good.late)} avec le calcul juste, avec un écart égal à ${powers(brokenEarly.here.check)} fois la plus grande pente mesurée sur les pentes.`, `Corrected too early, the backward pass ends at a loss of ${powers(brokenEarly.here.late)}, against ${powers(brokenEarly.good.late)} with the correct calculation, with a gap of ${powers(brokenEarly.here.check)} times the largest measured slope on the slopes.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Le passage avant calcule et garde les valeurs ; le retour les réutilise.", "The forward pass computes and keeps the values; the backward pass reuses them.")}</li>
          <li>{tr("La pente d’un poids, c’est l’erreur arrivée à son neurone multipliée par ce qui est entré par ce poids.", "The slope of a weight is the error that reached its neuron times what entered through that weight.")}</li>
          <li>{tr("Un seul retour donne la pente de tous les poids, pour environ le coût de deux passages avant.", "A single backward pass gives the slope of every weight, for about the cost of two forward passes.")}</li>
          <li>{tr("Un retour écrit à la main se vérifie en bougeant les poids : une perte qui descend ne prouve rien.", "A backward pass written by hand is checked by nudging the weights: a loss that goes down proves nothing.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct, le calcul à la main, le coût et les pièges", "The idea in plain words, the formula live, the calculation by hand, the cost and the traps")}</summary>
          <Deeper name={name} shift={shift} x={x} y={y} />
        </details>
      </div>
    </>
  );
}

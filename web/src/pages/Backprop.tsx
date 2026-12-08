import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { BACK_CHALLENGES, RATES } from "../lib/challenges/backprop";
import { COURSE_NET, cost, measured, moved, read, walk, WEIGHTS } from "../lib/demos/backprop";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { backwardReading, costReading, weightReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { BackpropLesson } from "./backprop/Lesson";
import { BackpropMemo } from "./backprop/Memo";
import { ASK, clean, INPUTS, LABELS, OPENING, PARTS, plain, RATE, RESET, RESET_OPTIONS, THROUGH, THROUGH_OPTIONS, WHEN, WHEN_OPTIONS, whole, type Part } from "./backprop/settings";
import { Along, Back, Challenged, Costs, Observation, Size, Stage, Which } from "./backprop/views";

export default function Backprop(): JSX.Element {
  useDocumentTitle(tr("Atlas — Rétropropagation", "Atlas — Backpropagation"));

  const [part, setPart] = useState<Part>("walk");
  const [step, setStep] = useState(OPENING.step);
  const [x1, setX1] = useState(OPENING.x1);
  const [x2, setX2] = useState(OPENING.x2);
  const [y, setY] = useState(OPENING.y);
  const [name, setName] = useState(OPENING.name);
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
      const zeros = Object.values(here.slope).filter((v) => v === 0).length;
      const headline: [string, string] = step === 0 ? [tr("La réponse du réseau, ŷ", "The network’s answer, ŷ"), num(here.output)]
        : step === 1 ? [tr("L’erreur en sortie, ŷ − y", "The output error, ŷ − y"), num(here.error)]
        : step === 2 ? [tr("La pente sur v₂", "The slope of v₂"), num(here.slope.v2)]
        : step === 3 ? [tr("L’erreur arrivée au neurone 2", "The error reaching neuron 2"), num(here.reaching[1])]
        : [tr("Pentes nulles", "Zero slopes"), tr(`${zeros} sur ${WEIGHTS.length}`, `${zeros} of ${WEIGHTS.length}`)];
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
    if (part === "walk") return <Back x={x} y={y} here={here} step={step} />;
    if (part === "weight") return <Along name={name} shift={shift} x={x} y={y} slope={there.slope[name]} />;
    return <Costs width={width} depth={depth} />;
  };

  const controls = () => {
    if (part === "walk") {
      return (
        <>
          <Stage step={step} onChange={setStep} />
          <Observation x1={x1} x2={x2} y={y} onX1={setX1} onX2={setX2} onY={setY} />
          <button type="button" className="btn small" onClick={() => { setStep(OPENING.step); setX1(OPENING.x1); setX2(OPENING.x2); setY(OPENING.y); }}>{tr("Réinitialiser", "Reset")}</button>
        </>
      );
    }
    if (part === "weight") return <Which name={name} shift={shift} net={net} onName={setName} onShift={setShift} />;
    return <Size width={width} depth={depth} onWidth={setWidth} onDepth={setDepth} />;
  };

  return (
    <FicheLayers to="/retropropagation" title={tr("Rétropropagation", "Backpropagation")} minutes={20}
      lead={tr("Comment l’erreur remonte un réseau et dit à chaque poids dans quel sens bouger.", "How the error travels back up a network and tells each weight which way to move.")}
      goals={[
        tr("faire remonter l’erreur d’un petit réseau, étape après étape, jusqu’à la pente de chaque poids ;", "send the error of a small network back, step after step, down to the slope of each weight;"),
        tr("comprendre pourquoi un seul retour suffit pour tous les poids, là où les mesurer un par un coûterait des centaines de fois plus ;", "understand why a single backward pass is enough for every weight, where measuring them one by one would cost hundreds of times more;"),
        tr("savoir vérifier un retour écrit à la main, parce qu’une perte qui descend ne prouve pas qu’il est juste.", "know how to check a hand-written backward pass, because a loss that goes down does not prove it is right."),
      ]}
      needs={[]}
      lesson={(go) => <BackpropLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={BACK_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.id === "slope" && <Choice question={THROUGH} value={knobs.through} options={THROUGH_OPTIONS} onChange={(through) => set({ through })} />}
              {challenge.id === "early" && <Choice question={WHEN} value={knobs.when} options={WHEN_OPTIONS} onChange={(when) => set({ when })} />}
              {challenge.id === "reset" && <Choice question={RESET} value={knobs.reset} options={RESET_OPTIONS} onChange={(reset) => set({ reset })} />}
              <Slider question={RATE} value={RATES.indexOf(knobs.rate)} output={`η = ${plain(knobs.rate)}`} min={0} max={RATES.length - 1} ends={[tr("petit", "small"), tr("grand", "large")]} onChange={(i) => set({ rate: RATES[i] })} />
            </>
          )} />
      )}
      memo={() => <BackpropMemo />} />
  );
}

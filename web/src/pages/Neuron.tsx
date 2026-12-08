import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { computeRun, learnRun, LEARN_EPOCHS, NEURON_CHALLENGES, OPENING, slopeRun } from "../lib/challenges/neuron";
import type { Activation } from "../lib/demos/neuron";
import { tr } from "../lib/i18n";
import { computeReading, slopeReading, trainingReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { NeuronLesson } from "./neuron/Lesson";
import { NeuronMemo } from "./neuron/Memo";
import { ASK, fixed, ORIGIN, ORIGIN_OPTIONS, PARTS, type Part, START, SURE, SURE_OPTIONS } from "./neuron/settings";
import { Activate, Bias, Challenged, Learned, Output, Pair, Rate, Sloped, Weight, Where } from "./neuron/views";

export default function Neuron(): JSX.Element {
  useDocumentTitle(tr("Atlas — Un neurone seul", "Atlas — A single neuron"));

  const [part, setPart] = useState<Part>("sum");
  const [g, setG] = useState<Activation>(OPENING.g);
  const [w, setW] = useState(OPENING.w);
  const [b, setB] = useState(OPENING.b);
  const [z, setZ] = useState(OPENING.z);
  const [pair, setPair] = useState(OPENING.pair);
  const [rate, setRate] = useState(OPENING.rate);
  const [broken, setBroken] = useState(() => untouched(NEURON_CHALLENGES));
  // Step 1 is the start, before any pass.
  const player = useStepper(OPENING.epoch + 1, LEARN_EPOCHS + 1, 220);

  const epoch = player.step - 1;
  const here = computeRun(w, b, g);
  const slope = slopeRun(z, pair);
  const learning = learnRun(rate);

  const result = () => {
    if (part === "sum") {
      return (
        <ResultCard wide headline={[tr("Sortie pour x = 1", "Output for x = 1"), fixed(here.a, 3)]} reading={computeReading({ g, z: here.z, a: here.a })}
          figures={[[tr("Somme z pour x = 1", "Sum z for x = 1"), fixed(here.z, 2)], [tr("z vaut 0 en x =", "z is 0 at x ="), here.zero === null ? tr("nulle part", "nowhere") : fixed(here.zero, 2)]]} />
      );
    }
    if (part === "slope") {
      return (
        <ResultCard wide headline={[tr("Pente de la perte le long de z", "Slope of the loss along z"), fixed(slope.delta, 4)]} reading={slopeReading({ delta: slope.delta, a: slope.a })}
          figures={[[tr("Sortie a", "Output a"), fixed(slope.a, 4)], ["∂ℓ/∂a", fixed(slope.dLoss, 3)], ["g′(z)", fixed(slope.dAct, 4)]]} />
      );
    }
    const loss = learning.losses[epoch];
    return (
      <ResultCard wide headline={[tr("Perte moyenne", "Mean loss"), fixed(loss, 3)]}
        reading={trainingReading({ epoch, loss, floor: learning.floor, rose: epoch > 0 && loss > learning.losses[epoch - 1] + 1e-12 })}
        figures={[[tr("Erreurs", "Errors"), tr(`${learning.errors[epoch]} sur ${learning.data.length}`, `${learning.errors[epoch]} of ${learning.data.length}`)], [tr("Minimum possible", "Lowest possible"), fixed(learning.floor, 3)], [tr("Passage", "Epoch"), String(epoch)]]} />
    );
  };

  const chart = () => {
    if (part === "sum") return <Output w={w} b={b} g={g} />;
    if (part === "slope") return <Sloped z={z} pair={pair} delta={slope.delta} />;
    return (
      <>
        <Learned learning={learning} epoch={epoch} />
        <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
          onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
          label={tr(`Passage ${epoch} sur ${LEARN_EPOCHS}`, `Epoch ${epoch} of ${LEARN_EPOCHS}`)} />
      </>
    );
  };

  const controls = () => {
    if (part === "sum") {
      return (
        <>
          <Activate g={g} onChange={setG} />
          <Weight w={w} onChange={setW} />
          <Bias b={b} onChange={setB} />
        </>
      );
    }
    if (part === "slope") {
      return (
        <>
          <Where z={z} onChange={setZ} />
          <Pair pair={pair} onChange={setPair} />
        </>
      );
    }
    return <Rate rate={rate} onChange={setRate} />;
  };

  return (
    <FicheLayers to="/neurone" title={tr("Un neurone seul", "A single neuron")} minutes={18}
      lead={tr("Une somme pondérée, un biais, une fonction : la brique dont les réseaux sont faits.", "A weighted sum, a bias, a function: the building block networks are made of.")}
      goals={[
        tr("calculer ce qu’un neurone répond : une somme pondérée plus un biais, puis une fonction ;", "compute what a neuron answers: a weighted sum plus a bias, then a function;"),
        tr("comprendre pourquoi la pente de la perte fait apprendre, et pourquoi la log-loss va avec la sigmoïde ;", "understand why the slope of the loss makes it learn, and why the log loss goes with the sigmoid;"),
        tr("repérer un neurone qui n’apprend plus : sigmoïde plate, ReLU éteinte, frontière sans biais.", "spot a neuron that no longer learns: flat sigmoid, dead ReLU, boundary with no bias."),
      ]}
      needs={[]}
      lesson={(go) => <NeuronLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={NEURON_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("sure") && <Choice question={SURE} value={knobs.sure} options={SURE_OPTIONS} onChange={(sure) => set({ sure })} />}
              {challenge.offers.includes("start") && <Slider question={START} value={knobs.start} output={fixed(knobs.start, 2)} min={-2.5} max={1} step={0.05} ends={[tr("très négatif", "very negative"), tr("positif", "positive")]} onChange={(start) => set({ start: Math.round(start * 100) / 100 })} />}
              {challenge.offers.includes("origin") && <Choice question={ORIGIN} value={knobs.origin} options={ORIGIN_OPTIONS} onChange={(origin) => set({ origin })} />}
            </>
          )} />
      )}
      memo={() => <NeuronMemo />} />
  );
}

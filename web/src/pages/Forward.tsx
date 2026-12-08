import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice } from "../components/lab/Controls";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { CORNERS, FORWARD_CHALLENGES, OPENING, piecesRun, thresholdRun } from "../lib/challenges/forward";
import { courseSteps } from "../lib/demos/forward";
import type { Activation } from "../lib/demos/net";
import { tr } from "../lib/i18n";
import { hiddenReading, passReading, piecesReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { ForwardLesson } from "./forward/Lesson";
import { ForwardMemo } from "./forward/Memo";
import { ASK, FINAL, FINAL_OPTIONS, FLAT, FLAT_OPTIONS, NOT_YET, PARTS, short, UNITS, UNITS_OPTIONS, type Part } from "./forward/settings";
import { Challenged, Cut, First, Hidden, Layers, Pass, Pieces, Relu, Second } from "./forward/views";

export default function Forward(): JSX.Element {
  useDocumentTitle(tr("Atlas — Propagation avant", "Atlas — Forward pass"));

  const [part, setPart] = useState<Part>("pass");
  const [x1, setX1] = useState(OPENING.x1);
  const [x2, setX2] = useState(OPENING.x2);
  const [threshold, setThreshold] = useState(OPENING.threshold);
  const [layers, setLayers] = useState(OPENING.layers);
  const [activation, setActivation] = useState<Activation>(OPENING.activation);
  const [broken, setBroken] = useState(() => untouched(FORWARD_CHALLENGES));
  // Step 1 shows the inputs alone; then the two hidden neurons, then the output.
  const player = useStepper(4, 4, 900);

  const step = player.step - 1;
  const here = courseSteps([x1, x2]);
  const neuron = (j: number) => (step > j ? `z = ${short(here.hidden[j].z)}, h = ${short(here.hidden[j].h)}` : NOT_YET);
  const cut = thresholdRun(threshold);
  const pieces = piecesRun(layers, activation);

  const result = () => {
    if (part === "pass") {
      return (
        <ResultCard wide headline={[tr("Sortie ŷ", "Output ŷ"), step > 2 ? short(here.output) : NOT_YET]} reading={passReading({ step, hidden: here.hidden.map((n) => n.h) })}
          figures={[[tr("Neurone 1", "Neuron 1"), neuron(0)], [tr("Neurone 2", "Neuron 2"), neuron(1)]]} />
      );
    }
    if (part === "hidden") {
      return (
        <ResultCard wide headline={[tr("Observations mal classées", "Observations misclassified"), tr(`${cut.wrong.length} sur ${CORNERS.length}`, `${cut.wrong.length} of ${CORNERS.length}`)]} reading={hiddenReading({ errors: cut.wrong.length, threshold })}
          figures={[[tr("Sortie", "Output"), `h₁ + h₂ − ${short(threshold)}`], [tr("Neurones cachés", "Hidden neurons"), "2"]]} />
      );
    }
    return (
      <ResultCard wide headline={[tr("Morceaux plats du plan", "Flat pieces of the plane"), String(pieces.count)]} reading={piecesReading({ activation, count: pieces.count, layers })}
        figures={[[tr("Couches cachées", "Hidden layers"), String(layers)], [tr("Poids et biais", "Weights and biases"), String(pieces.weights)]]} />
    );
  };

  const chart = () => {
    if (part === "pass") {
      return (
        <>
          <Pass x={[x1, x2]} step={step} />
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={tr(`Neurones calculés : ${step} sur 3`, `Neurons computed: ${step} of 3`)} />
        </>
      );
    }
    if (part === "hidden") return <Hidden threshold={threshold} />;
    return <Pieces layers={layers} activation={activation} />;
  };

  const controls = () => {
    if (part === "pass") return <><First x1={x1} onChange={setX1} /><Second x2={x2} onChange={setX2} /></>;
    if (part === "hidden") return <Cut threshold={threshold} onChange={setThreshold} />;
    return <><Layers layers={layers} onChange={setLayers} /><Relu activation={activation} onChange={setActivation} /></>;
  };

  return (
    <FicheLayers to="/propagation-avant" title={tr("Propagation avant", "Forward pass")} minutes={18}
      lead={tr("De l’observation à la réponse, une couche après l’autre : ce que calcule un réseau quand il répond.", "From the observation to the answer, one layer after another: what a network computes when it answers.")}
      goals={[
        tr("suivre le calcul d’un petit réseau, neurone après neurone, jusqu’à sa réponse ;", "follow the computation of a small network, neuron by neuron, to its answer;"),
        tr("comprendre ce que fabrique une couche cachée, et pourquoi sans fonction entre elles les couches se résument à une droite ;", "understand what a hidden layer builds, and why with no function between them layers boil down to a line;"),
        tr("savoir préparer les entrées d’un réseau déjà entraîné, et choisir la fonction de sortie.", "know how to prepare the inputs of an already trained network, and how to choose the output function."),
      ]}
      needs={[]}
      lesson={(go) => <ForwardLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={FORWARD_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("flat") && <Choice question={FLAT} value={knobs.flat} options={FLAT_OPTIONS} onChange={(flat) => set({ flat })} />}
              {challenge.offers.includes("units") && <Choice question={UNITS} value={knobs.units} options={UNITS_OPTIONS} onChange={(units) => set({ units })} />}
              {challenge.offers.includes("final") && <Choice question={FINAL} value={knobs.final} options={FINAL_OPTIONS} onChange={(final) => set({ final })} />}
            </>
          )} />
      )}
      memo={() => <ForwardMemo />} />
  );
}

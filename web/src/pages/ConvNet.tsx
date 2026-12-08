import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { ResultCard } from "../components/lab/ResultCard";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { chainRun, CNN_CHALLENGES, DIGIT, EPOCHS, fieldRun, learnt, OPENING } from "../lib/challenges/cnn";
import { NAMES } from "../lib/demos/cnn";
import { tr } from "../lib/i18n";
import { chainReading, filtersReading, viewReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { ConvNetLesson } from "./convnet/Lesson";
import { ConvNetMemo } from "./convnet/Memo";
import { ASK, PARTS, percent, written, type Part } from "./convnet/settings";
import { BarChoice, BarSliders, Chain, Challenged, FieldChoice, LayerControls, Learn, OnceChoice, PlaceChoice, View } from "./convnet/views";

export default function ConvNet(): JSX.Element {
  useDocumentTitle(tr("Atlas — Réseaux convolutifs", "Atlas — Convolutional networks"));

  const [part, setPart] = useState<Part>("chain");
  const [shape, setShape] = useState(OPENING.shape);
  const [row, setRow] = useState(OPENING.row);
  const [column, setColumn] = useState(OPENING.column);
  const [layers, setLayers] = useState(OPENING.layers);
  const [pool, setPool] = useState(OPENING.pool);
  const [broken, setBroken] = useState(() => untouched(CNN_CHALLENGES));
  // Step 1 is the network before any pass.
  const player = useStepper(OPENING.epoch + 1, EPOCHS + 1, 350);
  const epoch = player.step - 1;

  const chain = chainRun(shape, row, column);
  const training = learnt();
  const field = fieldRun(layers, pool);

  const result = () => {
    if (part === "chain") {
      return (
        <ResultCard wide headline={[tr("Forme reconnue", "Shape recognized"), NAMES[chain.answer]]} reading={chainReading({ drawn: NAMES[shape], read: NAMES[chain.answer] })}
          figures={[[tr("Probabilité", "Probability"), percent(chain.probabilities[chain.answer])], [tr("Poids et biais", "Weights and biases"), String(chain.weights)]]} />
      );
    }
    if (part === "learn") {
      return (
        <ResultCard wide headline={[tr("Justesse sur de nouvelles images", "Accuracy on new images"), percent(training.accuracy[epoch])]} reading={filtersReading({ epoch, accuracy: training.accuracy[epoch] })}
          figures={[[tr("Exemples appris", "Examples learned"), "150"], [tr("Images d’essai", "Test images"), "300"]]} />
      );
    }
    return (
      <ResultCard wide headline={[tr("Côté vu par une case", "Side seen by one cell"), tr(`${field.view} cases`, `${field.view} cells`)]} reading={viewReading({ view: field.view, side: DIGIT })}
        figures={[[tr("Poids et biais des filtres", "Weights and biases of the filters"), written(field.weights)], [tr("Côté de l’image", "Side of the image"), tr(`${DIGIT} cases`, `${DIGIT} cells`)]]} />
    );
  };

  const chart = () => {
    if (part === "chain") return <Chain shape={shape} row={row} column={column} />;
    if (part === "learn") return <Learn player={player} />;
    return <View view={field.view} layers={layers} pool={pool} />;
  };

  const controls = () => {
    if (part === "chain") return (
      <>
        <BarChoice value={shape} onChange={setShape} />
        <BarSliders row={row} column={column} onRow={setRow} onColumn={setColumn} />
      </>
    );
    if (part === "learn") return undefined;
    return <LayerControls layers={layers} pool={pool} onLayers={setLayers} onPool={setPool} />;
  };

  return (
    <FicheLayers to="/reseaux-convolutifs" title={tr("Réseaux convolutifs", "Convolutional networks")} minutes={24}
      lead={tr("Des filtres que personne ne dessine : le réseau les apprend, les empile, et reconnaît une forme où qu’elle soit.", "Filters that nobody draws: the network learns them, stacks them, and recognizes a shape wherever it is.")}
      goals={[
        tr("suivre une barre à travers la chaîne : filtres, ReLU, maximum de chaque carte, probabilités ;", "follow a bar through the chain: filters, ReLU, maximum of each map, probabilities;"),
        tr("voir que les filtres s’apprennent, et ce que voit une case quand on empile des couches ;", "see that filters are learned, and what a cell sees when layers are stacked;"),
        tr("reconnaître trois pannes : appris à une seule place, place effacée par le maximum, champ trop étroit.", "recognize three failures: learned in one place only, position erased by the maximum, field too narrow."),
      ]}
      needs={[
        { to: "/convolution", name: tr("Convolution", "Convolution") },
      ]}
      lesson={(go) => <ConvNetLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={CNN_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("once") && <OnceChoice value={knobs.once} onChange={(once) => set({ once })} />}
              {challenge.offers.includes("place") && <PlaceChoice value={knobs.place} onChange={(place) => set({ place })} />}
              {challenge.offers.includes("field") && <FieldChoice value={knobs.field} onChange={(next) => set({ field: next })} />}
            </>
          )} />
      )}
      memo={() => <ConvNetMemo />} />
  );
}

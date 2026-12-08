import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { CONV_CHALLENGES, filterRun, number, OPENING, PLACES, sizeRun, slideRun } from "../lib/challenges/convolution";
import { tr } from "../lib/i18n";
import { appliedReading, sizeReading, slideReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { ConvolutionLesson } from "./convolution/Lesson";
import { ConvolutionMemo } from "./convolution/Memo";
import { ASK, BRIGHT, BRIGHT_OPTIONS, DETECT, PARTS, SCAN, signed, STRIDE_OPTIONS, TURNED_OPTIONS, type Part } from "./convolution/settings";
import { Applied, AppliedChoice, Challenged, SizeSliders, Slide, SlideChoice, Sweep } from "./convolution/views";

export default function Convolution(): JSX.Element {
  useDocumentTitle(tr("Atlas — Convolution", "Atlas — Convolution"));

  const [part, setPart] = useState<Part>("slide");
  const [slid, setSlid] = useState(OPENING.slide);
  const [applied, setApplied] = useState(OPENING.applied);
  const [size, setSize] = useState(OPENING.size);
  const [stride, setStride] = useState(OPENING.stride);
  const [pad, setPad] = useState(OPENING.pad);
  const [broken, setBroken] = useState(() => untouched(CONV_CHALLENGES));
  const player = useStepper(OPENING.step, PLACES, 500);

  const slide = slideRun(slid, player.step);
  const drawn = filterRun(applied);
  const swept = sizeRun(size, stride, pad);

  const result = () => {
    if (part === "slide") {
      return (
        <ResultCard wide headline={[tr("Valeur de la case", "Value of the cell"), signed(slide.value)]} reading={slideReading({ filter: slid, value: slide.value })}
          figures={[[tr("Case", "Cell"), tr(`ligne ${slide.row + 1}, colonne ${slide.column + 1}`, `row ${slide.row + 1}, column ${slide.column + 1}`)], [tr("Poids utilisés", "Weights used"), tr("9, partout les mêmes", "9, the same everywhere")]]} />
      );
    }
    if (part === "applied") {
      return (
        <ResultCard wide headline={[tr("Réponse la plus forte", "Strongest response"), number(drawn.strongest)]} reading={appliedReading(applied)}
          figures={[[tr("Somme des poids", "Sum of the weights"), number(drawn.sum)], [tr("Taille de la carte", "Size of the map"), `${drawn.map.length} × ${drawn.map.length}`]]} />
      );
    }
    return (
      <ResultCard wide headline={[tr("Côté de la carte de sortie", "Side of the output map"), String(swept.side)]} reading={sizeReading({ side: swept.side, stride, unread: swept.unread })}
        figures={[[tr("Poids et biais du filtre", "Weights and bias of the filter"), String(swept.weights)], [tr("Couche entièrement reliée", "Fully connected layer"), number(swept.dense)]]} />
    );
  };

  const chart = () => {
    if (part === "slide") return <Slide slid={slid} player={player} />;
    if (part === "applied") return <Applied applied={applied} />;
    return <Sweep size={size} stride={stride} pad={pad} />;
  };

  const controls = () => {
    if (part === "slide") return <SlideChoice value={slid} onChange={setSlid} />;
    if (part === "applied") return <AppliedChoice value={applied} onChange={setApplied} />;
    return <SizeSliders size={size} stride={stride} pad={pad} onSize={setSize} onStride={setStride} onPad={setPad} />;
  };

  return (
    <FicheLayers to="/convolution" title="Convolution" minutes={20}
      lead={tr("Une petite grille de poids promenée sur une image : comment un réseau repère un motif, où qu’il soit.", "A small grid of weights moved across an image: how a network spots a pattern, wherever it is.")}
      goals={[
        tr("calculer à la main une case de la carte de sortie : la somme des produits entre le filtre et la fenêtre qu’il recouvre ;", "work out by hand a cell of the output map: the sum of the products between the filter and the window it covers;"),
        tr("voir que les mêmes poids servent partout, et ce que la taille, le pas et la marge changent à la carte ;", "see that the same weights are used everywhere, and what the size, the stride and the padding change in the map;"),
        tr("reconnaître deux pannes : la clarté qui trompe un filtre, et le pas trop long qui laisse passer le motif.", "recognize two failures: brightness that fools a filter, and a stride too long that lets the pattern through."),
      ]}
      needs={[]}
      lesson={(go) => <ConvolutionLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={CONV_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("bright") && <Choice question={BRIGHT} value={knobs.bright} options={BRIGHT_OPTIONS} onChange={(bright) => set({ bright })} />}
              {challenge.offers.includes("stride") && <Choice question={SCAN} value={knobs.stride} options={STRIDE_OPTIONS} onChange={(next) => set({ stride: next })} />}
              {challenge.offers.includes("turned") && <Choice question={DETECT} value={knobs.turned} options={TURNED_OPTIONS} onChange={(turned) => set({ turned })} />}
            </>
          )} />
      )}
      memo={() => <ConvolutionMemo />} />
  );
}

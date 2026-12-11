import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { C_SHOWN, GRID_C, gridRun, kernelOf, KERNEL_CHALLENGES, shapeRun, WIDE_GAMMAS, type Anchor, type KernelChoice } from "../lib/challenges/kernels";
import { round } from "../lib/challenges/svm";
import type { Shape } from "../lib/demos/kernels";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { gridReading, shapeReading, similarityReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { KernelsLesson } from "./kernels/Lesson";
import { KernelsMemo } from "./kernels/Memo";
import { columnsOf, kindOf, similarityPair } from "./kernels/maps";
import {
  ANCHOR_OPTIONS, ANCHOR_Q, ASK, CS, FIRST_C, FIRST_GAMMA, GAMMAS, KERNEL_OPTIONS, KERNEL_Q, PARTS, percent, PRICE_Q, REACH_Q, SCALE_OPTIONS, SCALE_Q, SHAPE_OPTIONS, SHAPE_Q, type Part,
} from "./kernels/settings";
import { Challenged, GridStage, ShapeStage, SimilarityStage } from "./kernels/views";

const reach = (value: number, onChange: (next: number) => void, list = GAMMAS) => (
  <Slider question={REACH_Q} value={list.indexOf(value)} output={round(value)} min={0} max={list.length - 1} ends={[tr("loin", "far"), tr("tout près", "very close")]} onChange={(i) => onChange(list[i])} />
);

export default function KernelSvm(): JSX.Element {
  useDocumentTitle(tr("Atlas — SVM à noyau", "Atlas — Kernel SVM"));

  const [part, setPart] = useState<Part>("kernel");
  const [shape, setShape] = useState<Shape>("xor");
  const [choice, setChoice] = useState<KernelChoice>("rbf");
  const [gamma, setGamma] = useState(FIRST_GAMMA);
  const [anchor, setAnchor] = useState<Anchor>("corner");
  const [pair, setPair] = useState({ C: FIRST_C, gamma: FIRST_GAMMA });
  const [broken, setBroken] = useState(() => untouched(KERNEL_CHALLENGES));

  const result = () => {
    if (part === "kernel") {
      const run = shapeRun(shape, kernelOf(choice, gamma));
      const line = shapeRun(shape, kernelOf("linear"));
      return (
        <ResultCard wide headline={[tr("Erreur sur de nouveaux points", "Error on new points"), percent(run.test)]}
          reading={shapeReading({ kernel: kindOf(choice), shape, error: run.test, train: run.train, support: run.support, points: run.rows.length })}
          figures={[
            [tr("Sur l’entraînement", "On the training set"), percent(run.train)],
            [tr("Vecteurs de support", "Support vectors"), tr(`${run.support} sur ${run.rows.length}`, `${run.support} of ${run.rows.length}`)],
            [tr("Avec une droite", "With a line"), percent(line.test)],
          ]} />
      );
    }
    if (part === "similar") {
      const sim = similarityPair(choice, gamma);
      return (
        <ResultCard wide headline={[tr("Ressemblance près du coin", "Similarity near the corner"), num(sim.near, 2)]} reading={similarityReading({ kernel: kindOf(choice), near: sim.near, far: sim.far })}
          figures={[
            [tr("Ressemblance loin du coin", "Similarity far from the corner"), num(sim.far, 2)],
            [tr("Colonnes du noyau", "Kernel columns"), columnsOf(choice)],
          ]} />
      );
    }
    const { cells, chosen, best } = gridRun();
    const cell = cells.find((c) => c.C === pair.C && c.gamma === pair.gamma)!;
    return (
      <ResultCard wide headline={[tr("Erreur de validation", "Validation error"), percent(cell.valid, 0)]}
        reading={gridReading({ valid: cell.valid, test: cell.test, chosenTest: chosen.test, bestTest: best.test, isChosen: cell === chosen })}
        figures={[
          [tr("Sur de nouveaux points", "On new points"), percent(cell.test)],
          [tr("Couple retenu par la validation", "Pair kept by validation"), `C = ${round(chosen.C)}, γ = ${round(chosen.gamma)}`],
          [tr("Meilleur couple, sur de nouveaux points", "Best pair, on new points"), percent(best.test)],
        ]} />
    );
  };

  return (
    <FicheLayers to="/svm-noyau" title={tr("SVM à noyau", "Kernel SVM")} minutes={20}
      lead={tr("Une machine à vecteurs de support qui ne regarde des points que leur ressemblance deux à deux. Changer la façon de la mesurer, c’est changer la forme de la frontière, sans écrire une colonne de plus.", "A support vector machine that only looks at how alike points are two by two. Changing the way it is measured changes the shape of the boundary, without writing one more column.")}
      goals={[
        tr("comprendre pourquoi un noyau vaut des colonnes de plus qu’on n’écrit jamais ;", "understand why a kernel is worth more columns that are never written;"),
        tr("lire la ressemblance que mesure un noyau gaussien, et la portée γ ;", "read the similarity a Gaussian kernel measures, and the reach γ;"),
        tr("régler C et γ ensemble sur des points de validation, et mettre les colonnes à la même échelle.", "set C and γ together on validation points, and put the columns on the same scale."),
      ]}
      needs={[{ to: "/svm", name: tr("Vecteurs de support (SVM)", "Support vector machines (SVM)") }, { to: "/mise-a-l-echelle", name: tr("Mise à l’échelle des variables", "Feature scaling") }]}
      lesson={(go) => <KernelsLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()}
          controls={part === "grid" ? (
            <>
              <Slider question={PRICE_Q} value={CS.indexOf(pair.C)} output={round(pair.C)} min={0} max={GRID_C.length - 1} ends={[tr("bas", "low"), tr("élevé", "high")]} onChange={(i) => setPair({ ...pair, C: CS[i] })} />
              {reach(pair.gamma, (next) => setPair({ ...pair, gamma: next }))}
            </>
          ) : (
            <>
              {part === "kernel" && <Choice question={SHAPE_Q} value={shape} options={SHAPE_OPTIONS} onChange={setShape} />}
              <Choice question={KERNEL_Q} value={choice} options={KERNEL_OPTIONS} onChange={setChoice} />
              {part === "similar" && <Choice question={ANCHOR_Q} value={anchor} options={ANCHOR_OPTIONS} onChange={setAnchor} />}
              {choice === "rbf" && reach(gamma, setGamma)}
            </>
          )}>
          {part === "kernel" ? (
            <>
              <ShapeStage shape={shape} kernel={kernelOf(choice, gamma)} />
              <p className="muted small-text">{tr(`Le prix d’une intrusion est fixé à C = ${round(C_SHOWN)}. L’erreur sur de nouveaux points est mesurée sur 1 500 autres points de la même forme.`, `The price of an intrusion is fixed at C = ${round(C_SHOWN)}. The error on new points is measured on 1,500 other points of the same shape.`)}</p>
            </>
          ) : part === "similar" ? <SimilarityStage kernel={kernelOf(choice, gamma)} anchor={anchor} /> : (
            <GridStage C={pair.C} gamma={pair.gamma} onPick={(C, g) => setPair({ C, gamma: g })} />
          )}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={KERNEL_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("kernel") && <Choice question={KERNEL_Q} value={knobs.kernel} options={KERNEL_OPTIONS} onChange={(next) => set({ kernel: next })} />}
              {challenge.offers.includes("gamma") && reach(knobs.gamma, (next) => set({ gamma: next }), WIDE_GAMMAS)}
              {challenge.offers.includes("scaled") && <Choice question={SCALE_Q} value={knobs.scaled} options={SCALE_OPTIONS} onChange={(next) => set({ scaled: next })} />}
            </>
          )} />
      )}
      memo={() => <KernelsMemo />} />
  );
}

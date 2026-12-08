import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { BOUNDARY_CHALLENGES } from "../lib/challenges/boundaries";
import type { World } from "../lib/demos/cart";
import { bestBeyond, bestError, CLIENTS, compared, fitted, LIMITS, oneAnswer, type Model } from "../lib/demos/boundaries";
import { tr } from "../lib/i18n";
import { boundaryReading, farReading, MODEL_NAMES, pairReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { BoundariesLesson } from "./boundaries/Lesson";
import { BoundariesMemo } from "./boundaries/Memo";
import { ASK, OPENING, PARTS, percent, type Part, tests } from "./boundaries/settings";
import { Challenged, Collected, Columns, Far, Learner, Pair, Reach, Shape, Side, Steps, Worlds } from "./boundaries/views";

export default function Boundaries(): JSX.Element {
  useDocumentTitle(tr("Atlas — Frontières de décision", "Atlas — Decision boundaries"));

  const [part, setPart] = useState<Part>("shape");
  const [world, setWorld] = useState<World>(OPENING.world);
  const [model, setModel] = useState<Model>(OPENING.model);
  const [first, setFirst] = useState<Model>(OPENING.first);
  const [second, setSecond] = useState<Model>(OPENING.second);
  const [at, setAt] = useState(OPENING.limit);
  const [broken, setBroken] = useState(() => untouched(BOUNDARY_CHALLENGES));

  const limit = LIMITS[at];

  const result = () => {
    if (part === "shape") {
      const run = fitted(world, model);
      return (
        <ResultCard wide headline={[tr(`Erreur sur ${tests(world)} clients de test`, `Error on ${tests(world)} test clients`), percent(run.error)]}
          reading={boundaryReading({ model, error: run.error, best: bestError(world), train: run.train, alone: oneAnswer(run.field) })}
          figures={[
            [tr(`Sur ses ${CLIENTS} clients d’entraînement`, `On its ${CLIENTS} training clients`), percent(run.train)],
            [tr("La vraie règle, sur les mêmes tests", "The true rule, on the same tests"), percent(bestError(world))],
          ]} />
      );
    }
    if (part === "pair") {
      const pair = compared(world, first, second);
      const names = [MODEL_NAMES[first], MODEL_NAMES[second]];
      return (
        <ResultCard wide headline={[tr("Clients de test jugés différemment", "Test clients judged differently"), percent(pair.apart)]}
          reading={pairReading({ a: first, b: second, ...pair })}
          figures={[
            [tr(`Erreur, ${names[0]}`, `Error, ${names[0]}`), percent(pair.errors[0])],
            ...(first === second ? [] : [[tr(`Erreur, ${names[1]}`, `Error, ${names[1]}`), percent(pair.errors[1])] as [string, string]]),
            ...(pair.clients ? [[tr(`Quand ils diffèrent, a raison : ${names[0]}`, `When they differ, right: ${names[0]}`), percent(pair.firstRight)] as [string, string]] : []),
          ]} />
      );
    }
    const run = fitted(world, model, limit);
    const best = bestBeyond(world, limit);
    return (
      <ResultCard wide headline={[tr("Erreur là où il n’a vu personne", "Error where it has seen nobody"), run.far === undefined ? "—" : percent(run.far)]}
        reading={farReading({ limit, far: run.far, best })}
        figures={[
          [tr("Erreur là où il a des clients", "Error where it has clients"), percent(run.near)],
          [tr("La vraie règle, là où il n’a vu personne", "The true rule, where it has seen nobody"), best === undefined ? "—" : percent(best)],
        ]} />
    );
  };

  const controls = () => (
    <>
      <Worlds value={world} onChange={setWorld} />
      {part === "pair" ? <Pair first={first} second={second} onFirst={setFirst} onSecond={setSecond} /> : <Learner value={model} onChange={setModel} />}
      {part === "far" && <Reach at={at} onChange={setAt} />}
    </>
  );

  return (
    <FicheLayers to="/frontieres-de-decision" title={tr("Frontières de décision", "Decision boundaries")} minutes={17}
      lead={tr("Six modèles apprennent les mêmes clients, et chacun découpe le plan avec les formes qu’il sait tracer. Comparez leurs frontières, leurs désaccords, et ce qu’ils affirment là où ils n’ont rien vu.", "Six models learn from the same clients, and each cuts the plane with the shapes it knows how to draw. Compare their boundaries, their disagreements, and what they claim where they have seen nothing.")}
      goals={[
        tr("voir la forme que chaque modèle peut tracer, et pourquoi une droite ne peut pas isoler un disque ;", "see the shape each model can draw, and why a line cannot isolate a disk;"),
        tr("comparer deux modèles à la même note, qui jugent pourtant des clients différemment ;", "compare two models with the same grade that nevertheless judge clients differently;"),
        tr("mesurer ce qu’un modèle affirme là où il n’a rien vu, et changer les colonnes pour courber une droite ou tourner un escalier.", "measure what a model claims where it has seen nothing, and change the columns to bend a line or turn a staircase."),
      ]}
      needs={[{ to: "/regression-logistique", name: tr("Régression logistique", "Logistic regression") }, { to: "/arbre-de-decision", name: tr("Arbre de décision", "Decision tree") }]}
      lesson={(go) => <BoundariesLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()} controls={controls()}>
          {part === "shape" ? <Shape world={world} model={model} /> : part === "far" ? <Far world={world} model={model} limit={limit} /> : <Side world={world} first={first} second={second} />}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={BOUNDARY_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged id={challenge.id} knobs={knobs} />}
          controls={(challenge, knobs, set) => {
            if (challenge.id === "curve") return <Columns value={knobs.columns} onChange={(next) => set({ columns: next })} />;
            if (challenge.id === "stairs") return <Steps depth={knobs.depth} axes={knobs.axes} onDepth={(next) => set({ depth: next })} onAxes={(next) => set({ axes: next })} />;
            return <Collected model={knobs.model} collected={knobs.collected} onModel={(next) => set({ model: next })} onCollected={(next) => set({ collected: next })} />;
          }} />
      )}
      memo={() => <BoundariesMemo />} />
  );
}

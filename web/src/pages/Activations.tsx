import { useMemo, useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { ACT_CHALLENGES, percent, timesText } from "../lib/challenges/activations";
import { DATA, FNS, GOAL, outcome, slope, STEEPEST, USUAL, value } from "../lib/demos/activations";
import { num, powers } from "../lib/format";
import { tr } from "../lib/i18n";
import { activationSlopeReading, depthReading, layersReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { ActivationsLesson } from "./activations/Lesson";
import { ActivationsMemo } from "./activations/Memo";
import { ASK, LABELS, OPENING, PARTS, plain, SEED, startSlopes, steep, type Part } from "./activations/settings";
import { Challenged, DeepDepth, Depth, Layered, LayeredNote, Pace, Rate, Scale, Shape, Sum, Trained, TrainedNote, Which } from "./activations/views";

export default function Activations(): JSX.Element {
  useDocumentTitle(tr("Atlas — Fonctions d’activation", "Atlas — Activation functions"));

  const [part, setPart] = useState<Part>("shape");
  const [fn, setFn] = useState(OPENING.fn);
  const [z, setZ] = useState(OPENING.z);
  const [depth, setDepth] = useState(OPENING.depth);
  const [scale, setScale] = useState(OPENING.scale);
  const [deep, setDeep] = useState(OPENING.deep);
  const [pace, setPace] = useState(OPENING.pace);
  const [broken, setBroken] = useState(() => untouched(ACT_CHALLENGES));

  const layers = useMemo(() => startSlopes(depth, scale), [depth, scale]);

  // Four trainings: walked only when their part is on screen.
  const runs = useMemo(() => (part === "deep" ? FNS.map((kind) => ({ kind, ...outcome(kind, deep, USUAL[kind], pace, SEED) })) : []), [part, deep, pace]);

  const move = (v: number) => setZ(Math.round(Math.max(-6, Math.min(6, v)) * 10) / 10);

  const result = () => {
    if (part === "shape") {
      return (
        <ResultCard wide headline={[tr("La pente en ce point", "The slope at this point"), steep(slope(fn, z))]} reading={activationSlopeReading({ fn, z, slope: slope(fn, z) })}
          figures={[[tr("La sortie g(z)", "The output g(z)"), num(value(fn, z))], [tr("La pente la plus forte possible", "The steepest possible slope"), plain(STEEPEST[fn])]]} />
      );
    }
    if (part === "layers") {
      const [first, last] = [layers[fn][0], layers[fn][depth - 1]];
      return (
        <ResultCard wide headline={[tr(`Pente de la couche 1, face à la couche ${depth}`, `Slope of layer 1, against layer ${depth}`), Number.isFinite(first + last) ? timesText(first, last) : tr("sans mesure", "off the scale")]}
          reading={layersReading({ first, last })}
          figures={[[tr("Couche 1", "Layer 1"), powers(first)], [tr(`Couche ${depth}`, `Layer ${depth}`), powers(last)]]} />
      );
    }
    const behind = runs.filter((r) => !(r.right >= GOAL)).map((r) => r.kind);
    return (
      <ResultCard wide headline={[tr("Fonctions qui apprennent", "Functions that learn"), tr(`${FNS.length - behind.length} sur ${FNS.length}`, `${FNS.length - behind.length} of ${FNS.length}`)]} reading={depthReading({ behind })}
        figures={runs.map((r): [string, string] => [LABELS[r.kind], percent(r.right)])} />
    );
  };

  const chart = () => {
    if (part === "shape") return <Shape fn={fn} z={z} onPick={move} />;
    if (part === "layers") return <><Layered layers={layers} fn={fn} depth={depth} /><LayeredNote n={DATA.length} /></>;
    return <><Trained runs={runs} /><TrainedNote /></>;
  };

  const choice = <Which fn={fn} onChange={setFn} />;

  const controls = () => {
    if (part === "shape") return <>{choice}<Sum z={z} onChange={move} /></>;
    if (part === "layers") {
      return (
        <>
          {choice}
          <Depth depth={depth} onChange={setDepth} />
          <Scale scale={scale} onChange={setScale} />
          <button type="button" className="btn small" onClick={() => { setFn(OPENING.fn); setDepth(OPENING.depth); setScale(OPENING.scale); }}>{tr("Réinitialiser", "Reset")}</button>
        </>
      );
    }
    return <><DeepDepth deep={deep} onChange={setDeep} /><Pace pace={pace} onChange={setPace} /></>;
  };

  return (
    <FicheLayers to="/fonctions-activation" title={tr("Fonctions d’activation", "Activation functions")} minutes={20}
      lead={tr("Ce qu’un neurone fait de sa somme, et ce que cela change quand les couches s’empilent.", "What a neuron does with its sum, and what that changes when layers stack up.")}
      goals={[
        tr("lire la forme et la pente de la sigmoïde, de la tanh et des deux ReLU ;", "read the shape and the slope of the sigmoid, the tanh and the two ReLUs;"),
        tr("comprendre pourquoi la pente de la sigmoïde éteint le signal quand les couches s’empilent ;", "understand why the slope of the sigmoid fades the signal when layers stack up;"),
        tr("savoir quelle fonction choisir, et reconnaître une couche qui meurt.", "know which function to choose, and recognize a layer that dies."),
      ]}
      needs={[]}
      lesson={(go) => <ActivationsLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={ACT_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => {
            const which = <Which fn={knobs.fn} onChange={(v) => set({ fn: v })} />;
            if (challenge.id === "weights") return <Scale scale={knobs.scale} onChange={(v) => set({ scale: v })} />;
            return (
              <>
                {which}
                {challenge.id === "deep" ? <Scale scale={knobs.scale} onChange={(v) => set({ scale: v })} /> : <Rate rate={knobs.rate} onChange={(v) => set({ rate: v })} />}
              </>
            );
          }} />
      )}
      memo={() => <ActivationsMemo />} />
  );
}

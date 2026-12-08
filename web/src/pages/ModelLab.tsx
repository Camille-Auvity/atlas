import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { MODEL_CHALLENGES, percent, perM2, range } from "../lib/challenges/model";
import {
  bestLine, knobs as knobCount, lineError, NOISE, predict, PREDICT_RANGE, SLOPE_RANGE, START_RANGE, trainHomes, trial, view,
  type Degree, type Input, type Line,
} from "../lib/demos/model";
import { euros, missedBy } from "../lib/format";
import { tr } from "../lib/i18n";
import { baselineReading, familyReading, handReading, predictReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { ModelLesson } from "./model/Lesson";
import { ModelMemo } from "./model/Memo";
import {
  ASK, FAMILIES, FAMILY_Q, INPUT_Q, INPUTS, NOISE_Q, OPENING, PARTS, RULES, SHOWN, SHOWN_Q, SIZE_Q, SLOPE_Q, START_Q, type Part,
} from "./model/settings";
import { Challenged, Families, Gain, Hand, Predicted } from "./model/views";

export default function ModelLab(): JSX.Element {
  useDocumentTitle(tr("Atlas — Qu’est-ce qu’un modèle", "Atlas — What is a model"));

  const [part, setPart] = useState<Part>("hand");
  const [line, setLine] = useState<Line>(OPENING.line);
  const [shown, setShown] = useState(OPENING.shown);
  const [family, setFamily] = useState<Degree>(OPENING.family);
  const [predicted, setPredicted] = useState<Degree>(OPENING.predicted);
  const [size, setSize] = useState(OPENING.size);
  const [input, setInput] = useState<Input>(OPENING.input);
  const [rule, setRule] = useState<Degree>(OPENING.rule);
  const [noise, setNoise] = useState(OPENING.noise);
  const [broken, setBroken] = useState(() => untouched(MODEL_CHALLENGES));

  const found = bestLine(view(trainHomes()));
  const best = lineError(found);

  const result = () => {
    if (part === "hand") {
      const error = lineError(line);
      return (
        <ResultCard wide headline={[tr("Erreur sur les 14 logements", "Error on the 14 apartments"), euros(error)]}
          reading={handReading({ error, best, shown, found })}
          figures={[[tr("Meilleur réglage", "Best setting"), shown ? euros(best) : "–"], [tr("Pente", "Slope"), perM2(line.slope)], [tr("Départ", "Intercept"), euros(line.start)]]} />
      );
    }
    if (part === "family") {
      const t = trial(family);
      return (
        <ResultCard wide headline={[tr("Erreur sur 300 logements nouveaux", "Error on 300 new apartments"), euros(t.fresh)]}
          reading={familyReading({ degree: family, train: t.train, fresh: t.fresh, line: trial(1).fresh, noise: NOISE })}
          figures={[[tr("Boutons", "Knobs"), String(knobCount(family))], [tr("Erreur sur les 14 logements vus", "Error on the 14 apartments seen"), euros(t.train)], [tr("Le hasard seul", "Chance alone"), euros(NOISE)]]} />
      );
    }
    if (part === "predict") {
      const p = predict(predicted, size);
      return (
        <ResultCard wide headline={[tr("Loyer annoncé", "Rent announced"), euros(p.said)]}
          reading={predictReading({ degree: predicted, size, said: p.said, real: p.real })}
          figures={[[tr("Loyer moyen réel", "Real average rent"), euros(p.real)], [tr("Écart", "Gap"), missedBy(p.said, p.real)], [tr("Surfaces vues", "Areas seen"), range]]} />
      );
    }
    const t = trial(rule, input, noise);
    return (
      <ResultCard wide headline={[tr("Erreur sur 300 logements nouveaux", "Error on 300 new apartments"), euros(t.fresh)]}
        reading={baselineReading({ input, fresh: t.fresh, baseline: t.baseline, train: t.train })}
        figures={[[tr("Réponse la plus simple", "Simplest answer"), euros(t.baseline)], [tr("Part de l’erreur de la réponse simple", "Share of the simple answer’s error"), percent(t.fresh / t.baseline)], [tr("Erreur sur les 14 logements vus", "Error on the 14 apartments seen"), euros(t.train)]]} />
    );
  };

  const chart = () => {
    if (part === "hand") return <Hand line={line} shown={shown} />;
    if (part === "family") return <Families degree={family} />;
    if (part === "predict") return <Predicted degree={predicted} size={size} />;
    return <Gain input={input} degree={rule} noise={noise} />;
  };

  const controls = () => {
    if (part === "hand") {
      return (
        <>
          <Slider question={SLOPE_Q} value={line.slope} output={perM2(line.slope)} {...SLOPE_RANGE} ends={["0", euros(20)]} onChange={(slope) => setLine({ ...line, slope })} />
          <Slider question={START_Q} value={line.start} output={euros(line.start)} {...START_RANGE} ends={["0", euros(1000)]} onChange={(start) => setLine({ ...line, start })} />
          <Choice question={SHOWN_Q} value={shown} options={SHOWN} onChange={setShown} />
        </>
      );
    }
    if (part === "family") return <Choice question={FAMILY_Q} value={family} options={FAMILIES} onChange={setFamily} />;
    if (part === "predict") {
      return (
        <>
          <Slider question={SIZE_Q} value={size} output={`${size} m²`} {...PREDICT_RANGE} ends={["10 m²", "200 m²"]} onChange={setSize} />
          <Choice question={FAMILY_Q} value={predicted} options={FAMILIES} onChange={setPredicted} />
        </>
      );
    }
    return (
      <>
        <Choice question={INPUT_Q} value={input} options={INPUTS} onChange={setInput} />
        <Choice question={FAMILY_Q} value={rule} options={RULES} onChange={setRule} />
        <Slider question={NOISE_Q} value={noise} output={euros(noise)} min={20} max={400} step={20} ends={[euros(20), euros(400)]} onChange={setNoise} />
      </>
    );
  };

  return (
    <FicheLayers to="/qu-est-ce-qu-un-modele" title={tr("Qu’est-ce qu’un modèle", "What is a model")} minutes={12}
      lead={tr("Un modèle est une règle à boutons : on règle les boutons sur des cas connus, puis on lui demande de répondre pour un cas jamais vu.",
        "A model is a rule with knobs: you set the knobs on known cases, then ask it to answer for a case never seen.")}
      goals={[
        tr("expliquer ce qu’est un modèle, ses paramètres et ses réglages ;", "explain what a model is, and its parameters and settings;"),
        tr("dire pourquoi une erreur sur les cas appris ne suffit pas ;", "say why an error on the cases learned is not enough;"),
        tr("juger une règle face à la réponse la plus simple.", "judge a rule against the simplest answer."),
      ]}
      needs={[]}
      lesson={(go) => <ModelLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
      <Breaking challenges={MODEL_CHALLENGES} state={broken} onState={setBroken}
        stage={(challenge, k) => <Challenged challenge={challenge} knobs={k} />}
        controls={(challenge, k, set) => {
          if (challenge.id === "hand") {
            return (
              <>
                <Slider question={SLOPE_Q} value={k.slope} output={perM2(k.slope)} {...SLOPE_RANGE} ends={["0", euros(20)]} onChange={(slope) => set({ slope })} />
                <Slider question={START_Q} value={k.start} output={euros(k.start)} {...START_RANGE} ends={["0", euros(1000)]} onChange={(start) => set({ start })} />
              </>
            );
          }
          if (challenge.id === "worse") {
            return (
              <>
                <Choice question={INPUT_Q} value={k.input} options={INPUTS} onChange={(next) => set({ input: next })} />
                <Choice question={FAMILY_Q} value={k.degree} options={FAMILIES} onChange={(next) => set({ degree: next })} />
              </>
            );
          }
          return (
            <>
              <Slider question={SIZE_Q} value={k.size} output={`${k.size} m²`} {...PREDICT_RANGE} ends={["10 m²", "200 m²"]} onChange={(next) => set({ size: next })} />
              <Choice question={FAMILY_Q} value={k.degree} options={FAMILIES} onChange={(next) => set({ degree: next })} />
            </>
          );
        }} />
      )}
      memo={() => <ModelMemo />} />
  );
}

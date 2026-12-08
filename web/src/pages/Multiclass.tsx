import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { CLASSES, MAIN, mainPath, oneVsRest, SOFTMAX_CHALLENGES, STEPS } from "../lib/challenges/softmax";
import { crossEntropy, errorRate, independent, probabilities, softmax } from "../lib/demos/softmax";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { learnReading, restReading, scoresReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { SoftmaxLesson } from "./softmax/Lesson";
import { SoftmaxMemo } from "./softmax/Memo";
import { APPLIED, ASK, type Done, FIRST_CLIENT, FIRST_SCORES, mostLikely, PARTS, percent, type Part, quoted } from "./softmax/settings";
import { Alone, Challenged, Given, Place, Scores, Temperature, Territories, Threshold, Weight } from "./softmax/views";

export default function Multiclass(): JSX.Element {
  useDocumentTitle(tr("Atlas — Softmax et plusieurs classes", "Atlas — Softmax and multiple classes"));

  const [part, setPart] = useState<Part>("scores");
  const [given, setGiven] = useState(FIRST_SCORES);
  const [done, setDone] = useState<Done>("none");
  const [client, setClient] = useState<[number, number]>(FIRST_CLIENT);
  const [broken, setBroken] = useState(() => untouched(SOFTMAX_CHALLENGES));
  const player = useStepper(STEPS.length, STEPS.length, 700);

  const z = given.map(APPLIED[done]);
  const shares = softmax(z);
  const top = mostLikely(shares);
  const steps = STEPS[player.step - 1];
  const model = mainPath()[steps];
  const answered = probabilities(model, client);
  const alone = independent(oneVsRest(), client);
  const sum = alone.reduce((a, b) => a + b, 0);

  const result = () => {
    if (part === "scores") {
      return (
        <ResultCard wide headline={[tr("Probabilité de la classe en tête", "Probability of the top class"), percent(shares[top])]} reading={scoresReading({ done, top: shares[top] })}
          figures={[[tr("Classe en tête", "Top class"), CLASSES[top]], ...shares.map((p, k): [string, string] => [quoted(k), percent(p)])]} />
      );
    }
    if (part === "learn") {
      return (
        <ResultCard wide headline={[tr("Perte moyenne à l’entraînement", "Average loss on the training set"), num(crossEntropy(model, MAIN.train), 3)]}
          reading={learnReading({ steps, top: Math.max(...answered) })}
          figures={[
            ...answered.map((p, k): [string, string] => [quoted(k), percent(p)]),
            [tr("Pas d’apprentissage", "Training steps"), String(steps)],
            [tr("Erreur sur de nouveaux clients", "Error on new clients"), percent(errorRate(model, MAIN.test), 1)],
          ]} />
      );
    }
    return (
      <ResultCard wide headline={[tr("Somme des trois réponses", "Sum of the three answers"), percent(sum)]} reading={restReading({ sum })}
        figures={[
          ...alone.map((p, k): [string, string] => [`${quoted(k)} ?`, percent(p)]),
          [tr("Erreur sur du neuf, un contre tous", "Error on new data, one against the rest"), percent(errorRate(oneVsRest(), MAIN.test), 1)],
          [tr("Erreur sur du neuf, softmax", "Error on new data, softmax"), percent(errorRate(mainPath()[STEPS[STEPS.length - 1]], MAIN.test), 1)],
        ]} />
    );
  };

  return (
    <FicheLayers to="/softmax" title={tr("Softmax et plusieurs classes", "Softmax and multiple classes")} minutes={19}
      lead={tr("Un score par classe, puis une règle qui en fait des probabilités se partageant 100 %. La régression logistique, quand il y a plus de deux réponses.", "One score per class, then a rule that turns them into probabilities sharing 100%. Logistic regression, when there are more than two answers.")}
      goals={[
        tr("transformer des scores en probabilités qui font 100 %, et voir pourquoi seuls les écarts comptent ;", "turn scores into probabilities that add up to 100%, and see why only the gaps matter;"),
        tr("suivre l’apprentissage des frontières, puis le comparer à trois modèles « oui ou non » séparés ;", "follow the learning of the boundaries, then compare it with three separate “yes or no” models;"),
        tr("régler la confiance (température), peser une classe rare et laisser un humain décider quand le modèle doute.", "set the confidence (temperature), weigh a rare class and let a human decide when the model doubts."),
      ]}
      needs={[{ to: "/regression-logistique", name: tr("Régression logistique", "Logistic regression") }, { to: "/fonctions-de-perte", name: tr("Fonctions de perte", "Loss functions") }]}
      lesson={(go) => <SoftmaxLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()}
          controls={part === "scores" ? <Given given={given} done={done} onGiven={setGiven} onDone={setDone} /> : <Place client={client} onChange={setClient} />}>
          {part === "scores" ? <Scores given={given} done={done} /> : part === "learn" ? (
            <Territories steps={steps} client={client} onSelect={setClient}>
              <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
                onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
                label={tr(`${steps} pas sur ${STEPS[STEPS.length - 1]}`, `${steps} steps of ${STEPS[STEPS.length - 1]}`)} />
            </Territories>
          ) : <Alone client={client} onSelect={setClient} />}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={SOFTMAX_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged id={challenge.id} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("temperature") && <Temperature value={knobs.temperature} onChange={(next) => set({ temperature: next })} />}
              {challenge.offers.includes("weight") && <Weight value={knobs.weight} onChange={(next) => set({ weight: next })} />}
              {challenge.offers.includes("threshold") && <Threshold value={knobs.threshold} onChange={(next) => set({ threshold: next })} />}
            </>
          )} />
      )}
      memo={() => <SoftmaxMemo />} />
  );
}

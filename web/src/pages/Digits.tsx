import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { ResultCard } from "../components/lab/ResultCard";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { untouched, type Broken } from "../lib/challenge";
import { digitChallenges, type DigitKnobs } from "../lib/challenges/digits";
import { answerOf, look } from "../lib/demos/cnn";
import { weigh } from "../lib/demos/digits";
import { useDigits } from "../lib/digitsStore";
import { tr } from "../lib/i18n";
import { chance, digitReading, leadReading, schoolReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { DigitsLesson } from "./digits/Lesson";
import { DigitsMemo } from "./digits/Memo";
import { given, useReading } from "./digits/reading";
import { ASK, PARTS, percent, two, written, type Part } from "./digits/settings";
import { Challenged, Draw, FewChoice, InvertChoice, Layers, Learning, MarkSlider, Progress, ShiftChoice, Waiting } from "./digits/views";

export default function Digits(): JSX.Element {
  useDocumentTitle(tr("Atlas — Reconnaître un chiffre", "Atlas — Recognizing a digit"));

  const { learnt, failed } = useDigits();
  const [part, setPart] = useState<Part>("draw");
  const reading = useReading();
  const [mark, setMark] = useState<number | null>(null);
  const [broken, setBroken] = useState<Broken<DigitKnobs> | null>(null);
  const player = useStepper(4, 4, 900);

  const { image, truth } = given(learnt, reading.input);
  const seen = learnt && image ? weigh(learnt.net, image) : null;
  const marks = learnt?.snapshots ?? [];
  const at = Math.min(mark ?? marks.length - 1, marks.length - 1);
  const then = marks[at];
  const named = truth !== null ? tr(`une image jamais vue, un ${truth}`, `an image never seen, a ${truth}`) : image ? tr("votre dessin recentré", "your drawing, recentered") : tr("rien pour l’instant", "nothing for now");

  const result = () => {
    const empty = !learnt ? (failed ? tr("Les chiffres n’ont pas pu être chargés.", "The digits could not be loaded.") : tr("Les chiffres se chargent.", "The digits are loading.")) : tr("Dessinez un chiffre, ou prenez une image jamais vue.", "Draw a digit, or take an image never seen.");
    if (part === "draw") {
      return (
        <ResultCard wide headline={[tr("Chiffre reconnu", "Digit recognized"), seen ? String(seen.first) : "—"]}
          reading={seen ? digitReading({ answer: seen.first, p: seen.probabilities[seen.first], second: seen.second, truth, learning: !learnt!.done }) : empty}
          figures={[[tr("Probabilité", "Probability"), seen ? chance(seen.probabilities[seen.first]) : "—"], [tr("Images jamais vues réussies", "Images never seen, got right"), marks.length ? percent(marks[marks.length - 1].accuracy) : "—"]]} />
      );
    }
    if (part === "layers") {
      return (
        <ResultCard wide headline={[tr("Avance sur le deuxième", "Lead over the runner-up"), seen ? `+${two(seen.lead)}` : "—"]}
          reading={seen ? leadReading({ answer: seen.first, second: seen.second, lead: seen.lead }) : empty}
          figures={[[tr("Premier choix", "First choice"), seen ? String(seen.first) : "—"], [tr("Deuxième choix", "Second choice"), seen ? String(seen.second) : "—"]]} />
      );
    }
    if (!learnt) return <ResultCard wide headline={[tr("Réussite sur des images jamais vues", "Success on images never seen"), "—"]} reading={empty} figures={[]} />;
    const read = image ? look(then.net, image).probabilities : null;
    return (
      <ResultCard wide headline={[tr(`Réussite sur ${written(learnt.data.test.length)} images jamais vues`, `Success on ${written(learnt.data.test.length)} images never seen`), percent(then.accuracy)]}
        reading={schoolReading({ seen: then.seen, accuracy: then.accuracy })}
        figures={[[tr("Images montrées", "Images shown"), written(then.seen)], [tr("Votre image, selon lui", "Your image, according to it"), read ? `${answerOf(read)} (${chance(read[answerOf(read)])})` : "—"]]} />
    );
  };

  const chart = () => {
    if (!learnt) return <Waiting failed={failed} />;
    if (part === "draw") {
      return <Draw learnt={learnt} strokes={reading.input.strokes} image={image} named={named} seen={seen} onStart={reading.start} onTrace={reading.trace} onClear={reading.clear} onAnother={reading.another} />;
    }
    if (part === "layers") return <Layers learnt={learnt} image={image} named={named} seen={seen} player={player} />;
    return <Learning learnt={learnt} at={at} image={image} />;
  };

  const controls = () => {
    if (part !== "learn" || !learnt || !then) return undefined;
    return <MarkSlider learnt={learnt} at={at} onChange={setMark} />;
  };

  const challenges = () => {
    if (!learnt) return <div className="panel"><Waiting failed={failed} /></div>;
    if (!learnt.done) {
      return (
        <div className="panel">
          <p>{tr("Les défis s’ouvrent quand il a terminé : ils mettent à l’épreuve le réseau une fois entraîné.", "The challenges open when it has finished: they put the network to the test once it is trained.")}</p>
          <Progress learnt={learnt} />
        </div>
      );
    }
    const list = digitChallenges(learnt);
    return (
      <Breaking challenges={list} state={broken ?? untouched(list)} onState={setBroken}
        stage={(challenge, knobs) => <Challenged learnt={learnt} challenge={challenge} knobs={knobs} />}
        controls={(challenge, knobs, set) => {
          if (challenge.id === "shift") return <ShiftChoice value={knobs.shift} onChange={(shift) => set({ shift })} />;
          if (challenge.id === "invert") return <InvertChoice value={knobs.invert} onChange={(invert) => set({ invert })} />;
          return <FewChoice value={knobs.few} onChange={(few) => set({ few })} />;
        }} />
    );
  };

  return (
    <FicheLayers to="/chiffre-dessine" title={tr("Reconnaître un chiffre", "Recognizing a digit")} minutes={26}
      lead={tr("Dessinez un chiffre : un petit réseau, entraîné sous vos yeux sur des chiffres écrits à la main, le lit couche après couche et dit à quel point il hésite.", "Draw a digit: a small network, trained before your eyes on handwritten digits, reads it layer by layer and tells you how much it hesitates.")}
      goals={[
        tr("voir qu’une image est un tableau de nombres, et que le réseau en tire dix probabilités ;", "see that an image is an array of numbers, and that the network draws ten probabilities from it;"),
        tr("suivre un chiffre couche après couche, puis voir comment la réussite monte pendant l’apprentissage ;", "follow a digit layer by layer, then see how success climbs during the learning;"),
        tr("reconnaître trois pannes : le chiffre dans un coin, noir sur blanc, trop peu d’images.", "recognize three failures: the digit in a corner, black on white, too few images."),
      ]}
      needs={[
        { to: "/reseaux-convolutifs", name: tr("Réseaux convolutifs", "Convolutional networks") },
      ]}
      lesson={(go) => <DigitsLesson learnt={learnt} failed={failed} onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      challenges={challenges}
      memo={() => <DigitsMemo />} />
  );
}

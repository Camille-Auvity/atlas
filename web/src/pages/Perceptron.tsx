import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { corrections, gapRun, mingleRun, MINGLED, OPENING, PERCEPTRON_CHALLENGES, STEPPED } from "../lib/challenges/perceptron";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { correctionReading, corridorReading, mingleReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { PerceptronLesson } from "./perceptron/Lesson";
import { PerceptronMemo } from "./perceptron/Memo";
import { ASK, EXTRA, EXTRA_OPTIONS, KEEP, KEEPS, PARTS, type Part, ROOM } from "./perceptron/settings";
import { Challenged, Corrected, Corridored, Mingled, Order, Stop, Width } from "./perceptron/views";

export default function Perceptron(): JSX.Element {
  useDocumentTitle(tr("Atlas — Perceptron", "Atlas — Perceptron"));

  const [part, setPart] = useState<Part>("one");
  const [order, setOrder] = useState(OPENING.order);
  const [gap, setGap] = useState(OPENING.gap);
  const [pass, setPass] = useState(OPENING.pass);
  const [broken, setBroken] = useState(() => untouched(PERCEPTRON_CHALLENGES));

  const steps = corrections(order);
  // Step 1 is the start, before any correction; the part opens after the first one.
  const player = useStepper(2, steps.length + 1, 700);
  const made = player.step - 1;
  const current = made > 0 ? steps[made - 1] : undefined;
  const widthRun = gapRun(gap);

  const result = () => {
    if (part === "one") {
      const left = current ? current.left : STEPPED.points.length;
      return (
        <ResultCard wide headline={[tr("Observations mal classées", "Misclassified observations"), String(left)]} reading={correctionReading({ step: made, total: steps.length, left })}
          figures={[[tr("Corrections faites", "Corrections made"), String(made)], [tr("Passage", "Epoch"), String(current ? current.pass : 0)]]} />
      );
    }
    if (part === "gap") {
      return (
        <ResultCard wide headline={[tr("Corrections avant de ne plus se tromper", "Corrections before making no more mistakes"), String(widthRun.corrections)]}
          reading={corridorReading({ corrections: widthRun.corrections, ceiling: widthRun.ceiling })}
          figures={[[tr("Plafond de Novikoff", "Novikoff ceiling"), String(widthRun.ceiling)], [tr("Marge la plus large (γ)", "Widest margin (γ)"), num(widthRun.margin, 3)], [tr("Passages", "Epochs"), String(widthRun.passes)]]} />
      );
    }
    const run = mingleRun(pass);
    return (
      <ResultCard wide headline={[tr("Erreurs de la droite du moment", "Errors of the current line"), String(run.errors)]} reading={mingleReading({ errors: run.errors, best: run.best })}
        figures={[[tr("La meilleure, gardée en poche", "The best, kept in the pocket"), String(run.best)], [tr("Observations", "Observations"), String(MINGLED.points.length)]]} />
    );
  };

  const chart = () => {
    if (part === "one") {
      return (
        <>
          <Corrected current={current} />
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={tr(`Correction ${made} sur ${steps.length}`, `Correction ${made} of ${steps.length}`)} />
          <p className="muted small-text">{tr("Cerclé, le point qui vient de corriger la droite ; en pointillé, la droite d’avant.", "The circled point is the one that just corrected the line; the dashed line is the previous one.")}</p>
        </>
      );
    }
    if (part === "gap") {
      return (
        <>
          <Corridored gap={gap} />
          <p className="muted small-text">{tr("En ambre, les bords du couloir laissé vide autour de la vraie frontière. En trait plein, la droite où le perceptron s’arrête : elle doit seulement séparer les points, pas rester dans le couloir.", "The amber lines are the edges of the corridor left empty around the true boundary. The solid line is where the perceptron stops: it only has to separate the points, not stay inside the corridor.")}</p>
        </>
      );
    }
    return (
      <>
        <Mingled pass={pass} />
        <p className="muted small-text">{tr("En trait plein, la droite du moment ; en pointillé vert, la meilleure rencontrée jusque-là.", "The solid line is the current one; the dashed green line is the best met so far.")}</p>
      </>
    );
  };

  const controls = () => {
    if (part === "one") return <Order order={order} onChange={(next) => { setOrder(next); player.go(2); }} />;
    if (part === "gap") return <Width gap={gap} onChange={setGap} />;
    return <Stop pass={pass} onChange={setPass} />;
  };

  return (
    <FicheLayers to="/perceptron" title="Perceptron" minutes={18}
      lead={tr("Une droite qu’on corrige à chaque erreur, et rien d’autre : l’ancêtre des neurones d’un réseau.", "A line corrected at every mistake, and nothing else: the ancestor of a network’s neurons.")}
      goals={[
        tr("voir la droite se corriger observation par observation, et pourquoi elle s’arrête dès qu’elle sépare ;", "see the line correct itself observation by observation, and why it stops as soon as it separates;"),
        tr("relier le nombre de corrections à la largeur du couloir entre les classes, et comprendre qu’il ne s’arrête jamais si les classes se mêlent ;", "relate the number of corrections to the width of the corridor between the classes, and understand that it never stops if the classes overlap;"),
        tr("savoir pourquoi une droite seule échoue sur le ou exclusif, et ce que changent les couches cachées.", "know why a lone line fails on the exclusive or, and what hidden layers change."),
      ]}
      needs={[]}
      lesson={(go) => <PerceptronLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={PERCEPTRON_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("keep") && <Choice question={KEEP} value={knobs.keep} options={KEEPS} onChange={(keep) => set({ keep })} />}
              {challenge.offers.includes("extra") && <Choice question={EXTRA} value={knobs.extra} options={EXTRA_OPTIONS} onChange={(extra) => set({ extra })} />}
              {challenge.offers.includes("room") && <Slider question={ROOM} value={knobs.room} min={0} max={10} ends={[tr("aucune", "none"), tr("beaucoup", "a lot")]} onChange={(room) => set({ room })} />}
            </>
          )} />
      )}
      memo={() => <PerceptronMemo />} />
  );
}

import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { SCALING_CHALLENGES } from "../lib/challenges/scaling";
import { BASELINE, batch, column, EXTREMES, K, methods, nearestError, SIZES, TYPICAL, type Source, type Unit, type Writing } from "../lib/demos/scaling";
import { tr } from "../lib/i18n";
import { arrivalReading, columnReading, unitReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { ScalingLesson } from "./scaling/Lesson";
import { ScalingMemo } from "./scaling/Memo";
import {
  ASK, BOTH_COLUMNS, euros, FAR, OPENING, PARTS, percent, RISE_Q, shown, SIZE, SOURCE_OPTIONS, STANDARD, UNIT, UNIT_OPTIONS, WHOSE, WRITINGS, YES_NO,
  type Part,
} from "./scaling/settings";
import { Arrivals, Challenged, Incomes, Sensitivity } from "./scaling/views";

export default function Scaling(): JSX.Element {
  useDocumentTitle(tr("Atlas — Mise à l’échelle des variables", "Atlas — Feature scaling"));

  const [part, setPart] = useState<Part>("write");
  const [writing, setWriting] = useState<Writing>(OPENING.writing);
  const [extreme, setExtreme] = useState(OPENING.extreme);
  const [unit, setUnit] = useState<Unit>(OPENING.unit);
  const [standard, setStandard] = useState(OPENING.standard);
  const [rise, setRise] = useState(OPENING.rise);
  const [size, setSize] = useState(OPENING.size);
  const [source, setSource] = useState<Source>(OPENING.source);
  const [broken, setBroken] = useState(() => untouched(SCALING_CHALLENGES));

  const far = EXTREMES[extreme];
  const n = SIZES[size];

  const result = () => {
    if (part === "write") {
      const written = column(writing, far);
      return (
        <ResultCard wide headline={[tr("Place des 9 clients sur 10 du milieu sur l’axe", "Room taken on the axis by the middle 9 clients in 10"), percent(written.share)]}
          reading={columnReading({ writing, share: written.share, far: far > 0 })}
          figures={[
            [tr(`Un revenu de ${euros(TYPICAL)} s’écrit`, `An income of ${euros(TYPICAL)} is written`), shown(written.typical, writing)],
            [tr("Le plus haut revenu s’écrit", "The highest income is written"), shown(written.high, writing)],
            [tr(`Erreur des ${K} plus proches voisins`, `Error of the ${K} nearest neighbors`), percent(nearestError(writing, far))],
          ]} />
      );
    }
    if (part === "who") {
      const found = methods(unit, standard);
      return (
        <ResultCard wide headline={[tr("Erreur des plus proches voisins", "Error of the nearest neighbors"), percent(found.errors.knn)]}
          reading={unitReading({ unit, standard, errors: found.errors, reference: methods(unit, true).errors })}
          figures={[
            [tr("Erreur de la régression ridge", "Error of ridge regression"), percent(found.errors.ridge)],
            [tr("Erreur de la droite sans pénalité", "Error of the line without a penalty"), percent(found.errors.ols)],
            [tr("Erreur de l’arbre", "Error of the tree"), percent(found.errors.tree)],
            [tr("Sans jamais prévoir de défaut", "Never predicting a default"), percent(BASELINE)],
          ]} />
      );
    }
    const found = batch(rise / 100, n, source);
    return (
      <ResultCard wide headline={[n === 1 ? tr("Risque annoncé pour ce client", "Risk announced for this client") : tr("Défauts annoncés pour le lot", "Defaults announced for the batch"), percent(found.announced)]}
        reading={arrivalReading({ source, n, rise: rise / 100, announced: found.announced, real: found.real })}
        figures={[
          [n === 1 ? tr("Son risque réel (simulé)", "Their real risk (simulated)") : tr("Risque réel moyen (simulé)", "Average real risk (simulated)"), percent(found.real)],
          n === 1 ? [tr("A-t-il fait défaut ?", "Did they default?"), found.observed ? tr("oui", "yes") : tr("non", "no")] : [tr("Défauts observés dans le lot", "Defaults observed in the batch"), percent(found.observed)],
        ]} />
    );
  };

  const chart = () => {
    if (part === "write") return <Incomes writing={writing} extreme={far} />;
    if (part === "who") return <Sensitivity unit={unit} standard={standard} />;
    return <Arrivals rise={rise / 100} n={n} source={source} />;
  };

  const controls = () => {
    if (part === "write") {
      return (
        <>
          <Choice question={BOTH_COLUMNS} value={writing} options={WRITINGS} onChange={setWriting} />
          <Slider question={FAR} value={extreme} output={far ? euros(far) : tr("aucun", "none")} min={0} max={EXTREMES.length - 1} ends={[tr("aucun", "none"), tr("dix millions", "ten million")]} onChange={setExtreme} />
        </>
      );
    }
    if (part === "who") {
      return (
        <>
          <Choice question={UNIT} value={unit} options={UNIT_OPTIONS} onChange={setUnit} />
          <Choice question={STANDARD} value={standard} options={YES_NO} onChange={setStandard} />
        </>
      );
    }
    return (
      <>
        <Slider question={RISE_Q} value={rise} output={`+${rise} point${rise >= 2 ? "s" : ""}`} min={0} max={20} step={2} ends={[tr("comme avant", "as before"), tr("bien plus", "much more")]} onChange={setRise} />
        <Slider question={SIZE} value={size} output={String(n)} min={0} max={SIZES.length - 1} ends={[tr("un seul", "just one"), String(SIZES[SIZES.length - 1])]} onChange={setSize} />
        <Choice question={WHOSE} value={source} options={SOURCE_OPTIONS} onChange={setSource} />
      </>
    );
  };

  return (
    <FicheLayers to="/mise-a-l-echelle" title={tr("Mise à l’échelle des variables", "Feature scaling")} minutes={12}
      lead={tr("Un revenu en euros et un taux d’endettement entre 0 et 1 ne se comparent pas tels quels. Réécrivez les colonnes, voyez quelles méthodes y tiennent, et avec quels nombres écrire les nouveaux cas.",
        "An income in euros and a debt ratio between 0 and 1 cannot be compared as they are. Rewrite the columns, see which methods hold up, and which numbers to write the new cases with.")}
      goals={[
        tr("expliquer pourquoi une unité peut changer la réponse d’un modèle ;", "explain why a unit can change a model’s answer;"),
        tr("dire quelles méthodes y sont sensibles et lesquelles non ;", "say which methods mind it and which do not;"),
        tr("écrire les nouveaux cas avec les nombres de l’entraînement.", "write new cases with the training numbers."),
      ]}
      needs={[{ to: "/train-test", name: tr("Train / test", "Train / test") }]}
      lesson={(go) => <ScalingLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={SCALING_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => {
            if (challenge.id === "far") return <Choice question={BOTH_COLUMNS} value={knobs.writing} options={WRITINGS} onChange={(next) => set({ writing: next })} />;
            if (challenge.id === "unit") {
              return (
                <>
                  <Choice question={UNIT} value={knobs.unit} options={UNIT_OPTIONS} onChange={(next) => set({ unit: next })} />
                  <Choice question={STANDARD} value={knobs.standard} options={YES_NO} onChange={(next) => set({ standard: next })} />
                </>
              );
            }
            return <Choice question={WHOSE} value={knobs.source} options={SOURCE_OPTIONS} onChange={(next) => set({ source: next })} />;
          }} />
      )}
      memo={() => <ScalingMemo />} />
  );
}

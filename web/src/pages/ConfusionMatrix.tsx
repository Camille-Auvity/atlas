import { useMemo, useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { CellImages, DigitMatrix, FourCells, type Direction } from "../components/lab/confusionTables";
import { Choice, Slider } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { confusionChallenges } from "../lib/challenges/confusion";
import {
  accuracy, columnShare, GROUPS, groups, macroRecall, mostConfused, precisionOf, recallOf, rowShare, smallSample, type Place, type View,
} from "../lib/demos/confusion";
import { countsAt } from "../lib/demos/roc";
import { useDigitReading } from "../lib/digitReadingStore";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { cellReading, directionReading, groupReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { ConfusionLesson } from "./confusion/Lesson";
import { ConfusionMemo } from "./confusion/Memo";
import {
  ANSWERED, ASK, BOTH, COLOURED, defaults, DIRECTIONS, FOR_B, FREQUENT, grouped, KNOWS, LAYOUT, NONE, OFTEN, OPENING, PARTS, percent, REFUSE, refusedShare, SHOWN, share, two,
  VIEWS, WAY, WRITTEN, type Part,
} from "./confusion/settings";
import { Challenged, SquaresLegend, TwoGroups, Waiting } from "./confusion/views";
import { TIMES } from "../lib/challenges/confusion";

export default function ConfusionMatrix(): JSX.Element {
  useDocumentTitle(tr("Atlas — Matrice de confusion", "Atlas — Confusion matrix"));

  const { digits, failed } = useDigitReading();
  const [part, setPart] = useState<Part>("four");
  const [threshold, setThreshold] = useState(OPENING.threshold);
  const [direction, setDirection] = useState<Direction>(OPENING.direction);
  const [view, setView] = useState<View>(OPENING.view);
  const [place, setPlace] = useState<Place>(OPENING.place);
  const [common, setCommon] = useState(OPENING.common);
  const [knows, setKnows] = useState(OPENING.knows);
  const challenges = useMemo(() => confusionChallenges(digits, failed), [digits, failed]);
  const [broken, setBroken] = useState(() => untouched(confusionChallenges(null)));

  const sample = useMemo(() => smallSample(), []);
  const at = countsAt(sample, threshold);
  const refused = at.tp + at.fp;
  const accepted = at.fn + at.tn;
  const precision = refused ? percent(at.precision) : tr("non définie", "undefined");
  const pair = groups(knows);
  const a = countsAt(pair.a, common);
  const b = countsAt(pair.b, common);

  const result = () => {
    if (part === "four") {
      const headline: [string, string] = direction === "row" ? [tr("Défauts détectés (rappel)", "Defaults caught (recall)"), percent(at.recall)]
        : direction === "column" ? [tr("Refus justifiés (précision)", "Justified refusals (precision)"), precision]
          : [tr("Bonnes réponses (exactitude)", "Correct answers (accuracy)"), percent(at.accuracy)];
      return (
        <ResultCard wide headline={headline} reading={directionReading(direction, at)}
          figures={direction === "row" ? [[tr("Défauts manqués", "Defaults missed"), percent(1 - at.recall)], [tr("Bons clients refusés", "Good clients refused"), percent(at.falsePositiveRate)]]
            : direction === "column" ? [[tr("Refus injustifiés", "Unjustified refusals"), refused ? percent(1 - at.precision) : NONE], [tr("Défauts parmi les acceptés", "Defaults among those accepted"), accepted ? percent(at.fn / accepted) : tr("aucun accepté", "none accepted")]]
              : [[tr("Sans jamais refuser", "Never refusing"), percent(at.baseline)], [tr("Erreurs", "Errors"), String(at.fp + at.fn)]]} />
      );
    }
    if (part === "ten") {
      if (!digits) return <ResultCard wide headline={[tr("Images bien lues", "Images read correctly"), "—"]}
        reading={failed ? tr("Les chiffres n’ont pas pu être chargés.", "The digits could not be loaded.") : tr("Les chiffres se chargent.", "The digits are loading.")} figures={[]} />;
      const m = digits.matrix;
      const { truth, answered } = place;
      const often = mostConfused(m);
      return (
        <ResultCard wide headline={[tr("Images bien lues", "Images read correctly"), percent(accuracy(m))]}
          reading={cellReading({ truth, answered, count: m[truth][answered], row: rowShare(m, truth, answered) ?? 0, column: columnShare(m, truth, answered) ?? 0 })}
          figures={[
            [tr(`Rappel du ${truth}`, `Recall of the ${truth}`), share(recallOf(m, truth))],
            [tr(`Précision du ${answered}`, `Precision of the ${answered}`), share(precisionOf(m, answered))],
            [tr("Moyenne des rappels", "Average of the recalls"), percent(macroRecall(m))],
            [tr("Erreur la plus fréquente", "Most frequent error"), tr(`${often.truth} pris pour ${often.answered} (${often.count})`, `${often.truth} taken for ${often.answered} (${often.count})`)],
          ]} />
      );
    }
    return (
      <ResultCard wide headline={[tr("Écart sur les bons clients refusés, en points", "Gap in good clients refused, in points"), num(Math.abs(a.falsePositiveRate - b.falsePositiveRate) * 100, 1)]}
        reading={groupReading({ falsePositive: a.falsePositiveRate, falseNegative: 1 - a.recall }, { falsePositive: b.falsePositiveRate, falseNegative: 1 - b.recall })}
        figures={[
          [tr("Clients refusés en A", "Clients refused in A"), percent(refusedShare(a))],
          [tr("Clients refusés en B", "Clients refused in B"), percent(refusedShare(b))],
          [tr("Refus justifiés en A", "Justified refusals in A"), a.tp + a.fp ? percent(a.precision) : NONE],
          [tr("Refus justifiés en B", "Justified refusals in B"), b.tp + b.fp ? percent(b.precision) : NONE],
        ]} />
    );
  };

  const chart = () => {
    if (part === "four") {
      return (
        <>
          <p className="hint">{tr(`${sample.length} clients simulés, un carré chacun.`, `${sample.length} simulated clients, one square each.`)}</p>
          <FourCells counts={at} direction={direction} />
          <SquaresLegend />
        </>
      );
    }
    if (part === "ten") {
      if (!digits) return <Waiting failed={failed} />;
      return (
        <>
          <DigitMatrix matrix={digits.matrix} view={view} selected={place} onSelect={setPlace} label={tr("La matrice des dix chiffres", "The ten-digit matrix")} />
          <CellImages examples={digits.cell(place.truth, place.answered)} means={digits.means} place={place} />
        </>
      );
    }
    return (
      <>
        <p className="hint">{tr(`${grouped(GROUPS.n)} clients simulés par groupe.`, `${grouped(GROUPS.n)} simulated clients per group.`)}</p>
        <TwoGroups a={a} b={b} captions={[tr(`Groupe A : ${percent(defaults(a))} de défauts`, `Group A: ${percent(defaults(a))} defaults`), tr(`Groupe B : ${percent(defaults(b))} de défauts`, `Group B: ${percent(defaults(b))} defaults`)]} />
        <p className="muted small-text">
          {tr("Sous chaque nombre, sa part de la ligne.", "Under each number, its share of the row.")}{" "}
          {knows ? tr("Ici, chaque groupe a son propre modèle.", "Here, each group has its own model.")
            : tr("Dans le groupe A, tous les clients ont aussi un score un peu plus haut : le score porte une trace du groupe, comme les variables relais dont parle le cours.",
              "In group A, all clients also get a slightly higher score: the score carries a trace of the group, like the proxy variables the course mentions.")}
        </p>
      </>
    );
  };

  const controls = () => {
    if (part === "four") {
      return (
        <>
          <Slider question={REFUSE} value={threshold} output={two(threshold)} min={0.02} max={0.98} step={0.01} ends={OFTEN} onChange={setThreshold} />
          <Choice question={WAY} value={direction} options={DIRECTIONS} onChange={setDirection} />
        </>
      );
    }
    if (part === "ten") {
      return (
        <>
          <Choice question={SHOWN} value={view} options={VIEWS} onChange={setView} />
          <Slider question={WRITTEN} value={place.truth} min={0} max={9} onChange={(truth) => setPlace({ ...place, truth })} />
          <Slider question={ANSWERED} value={place.answered} min={0} max={9} onChange={(answered) => setPlace({ ...place, answered })} />
        </>
      );
    }
    return (
      <>
        <Slider question={BOTH} value={common} output={two(common)} min={0.02} max={0.6} step={0.01} ends={OFTEN} onChange={setCommon} />
        <Choice question={KNOWS} value={knows} options={[[true, tr("il le connaît", "it knows it")], [false, tr("il ne le voit pas", "it does not see it")]]} onChange={setKnows} />
      </>
    );
  };
  return (
    <FicheLayers to="/matrice-de-confusion" title={tr("Matrice de confusion", "Confusion matrix")} minutes={15}
      lead={tr("Un modèle répond, la réalité tranche. La matrice de confusion range chaque cas selon les deux. Lisez-la en ligne, en colonne, à dix classes, puis d’un groupe à l’autre.",
        "A model answers, reality decides. The confusion matrix sorts each case by both. Read it by row, by column, with ten classes, then from one group to another.")}
      goals={[
        tr("lire une matrice en ligne (rappel) et en colonne (précision) ;", "read a matrix by row (recall) and by column (precision);"),
        tr("dire pourquoi l’exactitude peut tromper, et d’après quoi choisir un seuil ;", "say why accuracy can mislead, and what to choose a threshold from;"),
        tr("retrouver les erreurs d’un chiffre, ou d’un groupe, dans la matrice.", "find the errors of a digit, or of a group, in the matrix."),
      ]}
      needs={[{ to: "/regression-logistique", name: tr("Régression logistique", "Logistic regression") }]}
      lesson={(go) => <ConfusionLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={challenges} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} digits={digits} failed={failed} />}
          controls={(challenge, knobs, set) => {
            if (challenge.id === "order") {
              return <Choice question={LAYOUT} value={knobs.layout}
                options={[["slide", tr("VP, FN, FP, VN", "TP, FN, FP, TN")], ["columns", tr("VP, FP, FN, VN", "TP, FP, FN, TN")], ["sklearn", tr("VN, FP, FN, VP", "TN, FP, FN, TP")], ["mirror", tr("VN, FN, FP, VP", "TN, FN, FP, TP")]]} onChange={(layout) => set({ layout })} />;
            }
            if (challenge.id === "darkest") {
              return (
                <>
                  <Choice question={COLOURED} value={knobs.view} options={VIEWS} onChange={(next) => set({ view: next })} />
                  <Slider question={FREQUENT} value={knobs.times} output={tr(`${knobs.times} fois`, `${knobs.times} times`)} min={TIMES.min} max={TIMES.max} ends={[tr("autant", "as many"), tr("dix fois plus", "ten times more")]} onChange={(times) => set({ times })} />
                </>
              );
            }
            return <Slider question={FOR_B} value={knobs.thresholdB} output={two(knobs.thresholdB)} min={0.02} max={0.6} step={0.01} ends={OFTEN} onChange={(thresholdB) => set({ thresholdB })} />;
          }} />
      )}
      memo={() => <ConfusionMemo />} />
  );
}

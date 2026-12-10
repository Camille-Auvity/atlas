import { useMemo, useRef, useState, type JSX, type PointerEvent } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { Legend, LinesPlot, MarginCurves, ProbabilityCurves, ResidualCurves } from "../components/lab/lossCharts";
import { LINE_COLORS, LINE_PATTERNS, MARGIN_COLORS, MARGIN_PATTERNS, PROBABILITY_COLORS, PROBABILITY_PATTERNS } from "../components/lab/lossColors";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, cx, cy, dataX, dataY } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { LOSS_CHALLENGES, lineRun, missOf, OPENING, RATES, THRESHOLDS } from "../lib/challenges/losses";
import { marginLoss, probabilityLoss, probabilitySlope } from "../lib/demos/losses";
import { activate } from "../lib/demos/neuron";
import { tr } from "../lib/i18n";
import { leadLossReading, lineLossReading, probaLossReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { LossesLesson } from "./losses/Lesson";
import { LossesMemo } from "./losses/Memo";
import {
  ASK, BOUNDARY_LOSS, BOUNDARY_OPTIONS, clamp, fixed, HEIGHT, LEARN_LOSS, LEARN_OPTIONS, LINE_LOSS, LINE_OPTIONS, MARGIN, PARTS, PLACE, percent, RATE, SCORE, short, THRESHOLD,
  type Part,
} from "./losses/settings";
import { Challenged } from "./losses/views";
import { dmath } from "../lib/dmath";

export default function Losses(): JSX.Element {
  useDocumentTitle(tr("Atlas — Fonctions de perte", "Atlas — Loss functions"));

  const [part, setPart] = useState<Part>("line");
  const [point, setPoint] = useState(OPENING.point);
  const [delta, setDelta] = useState(OPENING.delta);
  const [m, setM] = useState(OPENING.margin);
  const [z, setZ] = useState(OPENING.z);
  const [broken, setBroken] = useState(() => untouched(LOSS_CHALLENGES));
  const held = useRef(false);

  const run = useMemo(() => lineRun(point, delta), [point, delta]);
  const miss = missOf(point);
  const p = activate("sigmoid", z);

  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      const [px, py] = svgPoint(event.currentTarget, event);
      if (dmath.hypot(cx(point.x) - px, cy(point.y) - py) > 24) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      held.current = true;
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      if (!held.current) return;
      const [px, py] = svgPoint(event.currentTarget, event);
      const hundredth = (v: number) => Math.round(v * 100) / 100;
      setPoint({ x: hundredth(clamp(dataX(px), -1, 1)), y: hundredth(clamp(dataY(py), -2, 2)) });
    },
    onPointerUp: () => {
      held.current = false;
    },
  };

  const result = () => {
    if (part === "line") {
      return (
        <ResultCard wide headline={[tr("Pente, perte au carré", "Slope, squared loss"), fixed(run.lines.squared.b, 2)]} reading={lineLossReading({ ...run.shift, miss })}
          figures={[
            [tr("Pente, perte absolue", "Slope, absolute loss"), fixed(run.lines.absolute.b, 2)],
            [tr("Pente, perte de Huber", "Slope, Huber loss"), fixed(run.lines.huber.b, 2)],
            [tr("Pente sans le point à l’écart", "Slope without the outlying point"), fixed(run.others.b, 2)],
          ]} />
      );
    }
    if (part === "class") {
      return (
        <ResultCard wide headline={[tr("Marge du point", "Margin of the point"), fixed(m, 1)]} reading={leadLossReading(m)}
          figures={[
            ["0/1", String(marginLoss("zeroOne", m))],
            [tr("Logistique", "Logistic"), fixed(marginLoss("logistic", m), 3)],
            [tr("Charnière", "Hinge"), fixed(marginLoss("hinge", m), 3)],
            [tr("Au carré", "Squared"), fixed(marginLoss("squared", m), 3)],
          ]} />
      );
    }
    const slopes = { cross: probabilitySlope("cross", z), squared: probabilitySlope("squared", z) };
    return (
      <ResultCard wide headline={[tr("Probabilité donnée à la bonne réponse", "Probability given to the right answer"), percent(p)]} reading={probaLossReading({ p, cross: -slopes.cross, squared: -slopes.squared })}
        figures={[
          [tr("Perte, entropie croisée", "Loss, cross-entropy"), fixed(probabilityLoss("cross", z), 3)],
          [tr("Perte, erreur au carré", "Loss, squared error"), fixed(probabilityLoss("squared", z), 3)],
          [tr("Pente, entropie croisée", "Slope, cross-entropy"), fixed(slopes.cross, 4)],
          [tr("Pente, erreur au carré", "Slope, squared error"), fixed(slopes.squared, 4)],
        ]} />
    );
  };

  const chart = () => {
    if (part === "line") {
      return (
        <>
          <p className="hint">{tr("Tirez le point cerclé dans les deux directions, ou utilisez les réglages.", "Drag the circled point in either direction, or use the settings.")}</p>
          <LinesPlot points={run.points} handlers={handlers} label={tr("Les observations et les trois droites, une par perte", "The observations and the three lines, one per loss")}
            lines={[{ line: run.lines.squared, colour: LINE_COLORS.squared }, { line: run.lines.absolute, colour: LINE_COLORS.absolute, pattern: LINE_PATTERNS.absolute }, { line: run.lines.huber, colour: LINE_COLORS.huber, pattern: LINE_PATTERNS.huber }]} />
          <Legend entries={[[LINE_COLORS.squared, tr("au carré", "squared")], [LINE_COLORS.absolute, tr("absolue", "absolute"), LINE_PATTERNS.absolute], [LINE_COLORS.huber, "Huber", LINE_PATTERNS.huber]]} />
          <ResidualCurves miss={miss} delta={delta} label={tr("Le coût d’un écart selon les trois pertes", "The cost of a gap under the three losses")} />
          <p className="muted small-text">{tr("Ce que chaque perte fait payer pour un écart. Le trait marque celui du point à la droite des autres : plus rester là coûte cher, plus la droite s’en rapproche.", "What each loss charges for a gap. The bar marks the gap between the point and the others’ line: the more it costs to stay there, the closer the line moves to it.")}</p>
        </>
      );
    }
    if (part === "class") {
      return (
        <>
          <MarginCurves m={m} onPick={(v) => setM(Math.round(clamp(v, -2, 3) * 10) / 10)} label={tr("Les quatre pertes selon la marge du point", "The four losses by margin of the point")} />
          <Legend entries={[[MARGIN_COLORS.zeroOne, "0/1", MARGIN_PATTERNS.zeroOne], [MARGIN_COLORS.logistic, tr("logistique", "logistic"), MARGIN_PATTERNS.logistic], [MARGIN_COLORS.hinge, tr("charnière", "hinge"), MARGIN_PATTERNS.hinge], [MARGIN_COLORS.squared, tr("au carré", "squared")]]} />
          <p className="muted small-text">{tr("La marge est le score du modèle multiplié par la bonne réponse, +1 ou −1. Cliquez ou faites glisser sur le graphique pour déplacer le point.", "The margin is the model’s score times the right answer, +1 or −1. Click or drag on the chart to move the point.")}</p>
        </>
      );
    }
    return (
      <>
        <ProbabilityCurves z={z} label={tr("Les deux pertes selon le score, et leurs tangentes", "The two losses by score, and their tangents")} />
        <Legend entries={[[PROBABILITY_COLORS.cross, tr("entropie croisée", "cross-entropy"), PROBABILITY_PATTERNS.cross], [PROBABILITY_COLORS.squared, tr("erreur au carré", "squared error")], [AMBER, tr("tangentes", "tangents")]]} />
        <p className="muted small-text">{tr(<>La probabilité vaut σ(z) = 1 / (1 + e<sup>−z</sup>), l’entropie croisée −ln σ(z), l’erreur au carré (1 − σ(z))². Plus une tangente est couchée, moins le modèle est corrigé.</>, <>The probability is σ(z) = 1 / (1 + e<sup>−z</sup>), the cross-entropy −ln σ(z), the squared error (1 − σ(z))². The flatter a tangent, the less the model is corrected.</>)}</p>
      </>
    );
  };

  const controls = () => {
    if (part === "line") {
      return (
        <>
          <Slider question={HEIGHT} value={point.y} output={fixed(point.y, 2)} min={-2} max={2} step={0.01} ends={["−2", "2"]} onChange={(y) => setPoint({ ...point, y })} />
          <Slider question={PLACE} value={point.x} output={fixed(point.x, 2)} min={-1} max={1} step={0.01} ends={[tr("à gauche", "left"), tr("à droite", "right")]} onChange={(x) => setPoint({ ...point, x })} />
          <Slider question={THRESHOLD} value={THRESHOLDS.indexOf(delta)} output={short(delta)} min={0} max={THRESHOLDS.length - 1} ends={[tr("presque absolue", "almost absolute"), tr("presque au carré", "almost squared")]} onChange={(i) => setDelta(THRESHOLDS[i])} />
          <button type="button" className="btn small" onClick={() => { setPoint(OPENING.point); setDelta(OPENING.delta); }}>{tr("Réinitialiser", "Reset")}</button>
        </>
      );
    }
    if (part === "class") return <Slider question={MARGIN} value={m} output={fixed(m, 1)} min={-2} max={3} step={0.1} ends={[tr("très faux", "very wrong"), tr("très juste", "very right")]} onChange={(v) => setM(Math.round(v * 10) / 10)} />;
    return <Slider question={SCORE} value={z} output={fixed(z, 1)} min={-8} max={8} step={0.5} ends={[tr("sûr que non", "sure it’s no"), tr("sûr que oui", "sure it’s yes")]} onChange={setZ} />;
  };

  return (
    <FicheLayers to="/fonctions-de-perte" title={tr("Fonctions de perte", "Loss functions")} minutes={12}
      lead={tr("Ce que coûte une erreur : changez ce prix, et le modèle choisi change avec lui.", "What an error costs: change that price, and the chosen model changes with it.")}
      goals={[
        tr("lire une perte comme un barème qui dit ce que coûte chaque erreur ;", "read a loss as a marking scheme saying what each error costs;"),
        tr("savoir quand viser la moyenne, la médiane, une marge ou une probabilité ;", "know when to aim for the mean, the median, a margin or a probability;"),
        tr("choisir la perte qui convient au problème.", "choose the loss that suits the problem."),
      ]}
      needs={[{ to: "/qu-est-ce-qu-un-modele", name: tr("Qu’est-ce qu’un modèle ?", "What is a model?") }]}
      lesson={(go) => <LossesLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={LOSS_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => {
            if (challenge.id === "lone") {
              return (
                <>
                  <Choice question={LINE_LOSS} value={knobs.line} options={LINE_OPTIONS} onChange={(line) => set({ line })} />
                  {knobs.line === "huber" && <Slider question={THRESHOLD} value={THRESHOLDS.indexOf(knobs.delta)} output={short(knobs.delta)} min={0} max={THRESHOLDS.length - 1} ends={[tr("bas", "low"), tr("haut", "high")]} onChange={(i) => set({ delta: THRESHOLDS[i] })} />}
                </>
              );
            }
            if (challenge.id === "far") return <Choice question={BOUNDARY_LOSS} value={knobs.boundary} options={BOUNDARY_OPTIONS} onChange={(boundary) => set({ boundary })} />;
            return (
              <>
                <Choice question={LEARN_LOSS} value={knobs.learn} options={LEARN_OPTIONS} onChange={(learn) => set({ learn })} />
                <Slider question={RATE} value={RATES.indexOf(knobs.rate)} output={short(knobs.rate)} min={0} max={RATES.length - 1} ends={[tr("petit", "small"), tr("très grand", "very large")]} onChange={(i) => set({ rate: RATES[i] })} />
              </>
            );
          }} />
      )}
      memo={() => <LossesMemo />} />
  );
}

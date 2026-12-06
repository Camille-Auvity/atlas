import { useMemo, useRef, useState, type JSX, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { BoundaryPlot, Legend, LinesPlot, MarginCurves, ProbabilityCurves, ResidualCurves, StepsTrace } from "../components/lab/lossCharts";
import { LINE_COLORS, MARGIN_COLORS, PROBABILITY_COLORS } from "../components/lab/lossColors";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, cx, cy, dataX, dataY, MINT, MUTED, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  boundaryRun, LONE, LOSS_CHALLENGES, lineRun, missOf, OPENING, RATES, stepsRun, THRESHOLDS, type LossChallenge, type LossKnobs,
} from "../lib/challenges/losses";
import { marginLoss, probabilityLoss, probabilitySlope, residualLoss, type BoundaryLoss, type ProbabilityLoss, type RegressionLoss } from "../lib/demos/losses";
import { activate } from "../lib/demos/neuron";
import { fixed as formatted } from "../lib/format";
import { LOCALE, tr } from "../lib/i18n";
import { leadLossReading, lineLossReading, probaLossReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "line", name: tr("Tirer une droite", "Drawing a line") },
  { id: "class", name: tr("Classer avec une marge", "Classifying with a margin") },
  { id: "proba", name: tr("Juger une probabilité", "Judging a probability") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  line: tr(
    "Un point est à l’écart des autres. Tirez-le, ou réglez sa hauteur, et regardez les trois droites : chacune est la meilleure pour sa perte.",
    "One point sits apart from the others. Drag it, or set its height, and watch the three lines: each is the best for its loss.",
  ),
  class: tr(
    "Un seul point à classer. Sa marge est positive quand il est du bon côté, et d’autant plus grande qu’il est alors loin de la frontière. Déplacez-le et lisez ce qu’il coûte.",
    "A single point to classify. Its margin is positive when it is on the right side, and larger the farther it then is from the boundary. Move it and read what it costs.",
  ),
  proba: tr(
    "La bonne réponse est oui. Réglez le score du modèle, qui devient une probabilité, et comparez les pentes des deux pertes.",
    "The right answer is yes. Set the model’s score, which becomes a probability, and compare the slopes of the two losses.",
  ),
};
const LINE_OPTIONS: [RegressionLoss, string][] = [["squared", tr("Au carré", "Squared")], ["absolute", tr("Absolue", "Absolute")], ["huber", "Huber"]];
const BOUNDARY_OPTIONS: [BoundaryLoss, string][] = [
  ["squared", tr("Au carré", "Squared")], ["absolute", tr("Absolue", "Absolute")], ["logistic", tr("Logistique", "Logistic")], ["hinge", tr("Charnière", "Hinge")],
];
const LEARN_OPTIONS: [ProbabilityLoss, string][] = [["squared", tr("Erreur au carré", "Squared error")], ["cross", tr("Entropie croisée", "Cross-entropy")]];

const HEIGHT = tr("À quelle hauteur placer le point à l’écart ?", "How high to put the outlying point?");
const PLACE = tr("Où le placer de gauche à droite ?", "Where to put it from left to right?");
const THRESHOLD = tr("À partir de quel écart Huber cesse-t-il d’élever au carré ?", "Beyond what gap does Huber stop squaring?");
const MARGIN = tr("Quelle est sa marge ?", "What is its margin?");
const SCORE = tr("Quel est le score du modèle ?", "What is the model’s score?");
const LINE_LOSS = tr("Quelle perte minimiser pour la droite ?", "Which loss to minimize for the line?");
const BOUNDARY_LOSS = tr("Quelle perte minimiser pour la frontière ?", "Which loss to minimize for the boundary?");
const LEARN_LOSS = tr("Sur quelle perte descendre ?", "Which loss to descend?");
const RATE = tr("Quelle taille de pas ?", "What step size?");

/** A number with a fixed count of decimals, in the language of the page; what rounds to nothing has no sign. */
const fixed = (v: number, digits: number) => {
  const text = formatted(v, digits);
  return Number(v.toFixed(digits)) === 0 ? text.replace("−", "") : text;
};
/** At most two decimals, without trailing zeros. */
const short = (v: number) => (Math.round(v * 100) / 100).toLocaleString(LOCALE, { maximumFractionDigits: 2, useGrouping: false }).replace("-", "−");
const percent = (p: number) => `${fixed(p * 100, p < 0.01 ? 3 : 1)}${tr(" %", "%")}`;
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

/** The five answers of the hand computation: the last one is far from the others. */
const ANSWERS = [1, 2, 3, 4, 100];
const MEAN = ANSWERS.reduce((t, v) => t + v, 0) / ANSWERS.length;
const MEDIAN = 3;
const HAND: [string, RegressionLoss][] = [
  [tr("somme des écarts au carré", "sum of squared gaps"), "squared"],
  [tr("somme des écarts absolus", "sum of absolute gaps"), "absolute"],
  [tr("somme de Huber, seuil 1", "Huber sum, threshold 1"), "huber"],
];
const spent = (loss: RegressionLoss, c: number) => String(ANSWERS.reduce((t, v) => t + residualLoss(loss, v - c, 1), 0));

const WHICH: [situation: string, loss: string, aim: string][] = [
  [tr("Une réponse chiffrée, sans valeurs aberrantes", "A numeric answer, with no outliers"), tr("au carré", "squared"), tr("la moyenne de y sachant x", "the mean of y given x")],
  [tr("Quelques réponses aberrantes", "A few outlying answers"), tr("absolue", "absolute"), tr("la médiane de y sachant x", "the median of y given x")],
  [tr("Un bruit ordinaire et quelques écarts énormes", "Ordinary noise and a few huge gaps"), "Huber", tr("un compromis, réglé par son seuil", "a compromise, set by its threshold")],
  [tr("Deux classes, et l’on veut des probabilités", "Two classes, and you want probabilities"), tr("entropie croisée (log-loss)", "cross-entropy (log-loss)"), tr("la probabilité de chaque classe", "the probability of each class")],
  [tr("Deux classes, seule la frontière compte", "Two classes, only the boundary matters"), tr("charnière (SVM)", "hinge (SVM)"), tr("une marge d’au moins 1", "a margin of at least 1")],
  [tr("Une erreur coûte plus cher que l’autre", "One error costs more than the other"), tr("la même, pondérée", "the same, weighted"), tr("moins d’erreurs du côté cher", "fewer errors on the costly side")],
  [tr("Juger le modèle à la fin", "Judging the model at the end"), tr("0/1, soit le taux d’erreur", "0/1, i.e. the error rate"), tr("rien à descendre : sa pente est nulle presque partout", "nothing to descend: its slope is zero almost everywhere")],
];

/** The picture of a broken loss. */
function Challenged({ challenge, knobs }: { challenge: LossChallenge; knobs: LossKnobs }): JSX.Element {
  if (challenge.id === "lone") {
    const run = lineRun(LONE, knobs.delta);
    return (
      <>
        <LinesPlot points={run.points} label={tr("Les observations, la droite choisie et celle des autres points", "The observations, the chosen line and the line of the other points")}
          lines={[{ line: run.others, colour: MUTED, dashed: true, thin: true }, { line: run.lines[knobs.line], colour: LINE_COLORS[knobs.line] }]} />
        <Legend entries={[[LINE_COLORS[knobs.line], tr("droite choisie", "chosen line")], [MUTED, tr("droite des autres points", "line of the other points")]]} />
      </>
    );
  }
  if (challenge.id === "far") {
    return (
      <>
        <BoundaryPlot run={boundaryRun(knobs.boundary, true)} before={boundaryRun("squared", false).threshold}
          label={tr("Les deux classes, le score ajusté et la frontière", "The two classes, the fitted score and the boundary")} />
        <Legend entries={[[SKY, tr("classe +1", "class +1")], [CORAL, tr("classe −1", "class −1")], [TEXT, tr("score ajusté", "fitted score")], [AMBER, tr("frontière", "boundary")], [MUTED, tr("frontière au carré sans le groupe", "squared boundary without the group")]]} />
        <p className="muted small-text">{tr("Chaque point est à la hauteur de sa réponse, +1 ou −1. La classe prédite change là où le score vaut 0 ; les points mal classés ont un contour marqué.", "Each point sits at the height of its answer, +1 or −1. The predicted class changes where the score is 0; misclassified points have a bold outline.")}</p>
      </>
    );
  }
  return <StepsTrace probabilities={stepsRun(knobs.learn, knobs.rate).probabilities} colour={PROBABILITY_COLORS[knobs.learn]} label={tr("La probabilité après chaque pas de descente", "The probability after each descent step")} />;
}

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
      if (Math.hypot(cx(point.x) - px, cy(point.y) - py) > 24) return;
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
            lines={[{ line: run.lines.squared, colour: LINE_COLORS.squared }, { line: run.lines.absolute, colour: LINE_COLORS.absolute }, { line: run.lines.huber, colour: LINE_COLORS.huber, dashed: true }]} />
          <Legend entries={[[LINE_COLORS.squared, tr("au carré", "squared")], [LINE_COLORS.absolute, tr("absolue", "absolute")], [LINE_COLORS.huber, "Huber"]]} />
          <ResidualCurves miss={miss} delta={delta} label={tr("Le coût d’un écart selon les trois pertes", "The cost of a gap under the three losses")} />
          <p className="muted small-text">{tr("Ce que chaque perte fait payer pour un écart. Le trait marque celui du point à la droite des autres : plus rester là coûte cher, plus la droite s’en rapproche.", "What each loss charges for a gap. The bar marks the gap between the point and the others’ line: the more it costs to stay there, the closer the line moves to it.")}</p>
        </>
      );
    }
    if (part === "class") {
      return (
        <>
          <MarginCurves m={m} onPick={(v) => setM(Math.round(clamp(v, -2, 3) * 10) / 10)} label={tr("Les quatre pertes selon la marge du point", "The four losses by margin of the point")} />
          <Legend entries={[[MARGIN_COLORS.zeroOne, "0/1"], [MARGIN_COLORS.logistic, tr("logistique", "logistic")], [MARGIN_COLORS.hinge, tr("charnière", "hinge")], [MARGIN_COLORS.squared, tr("au carré", "squared")]]} />
          <p className="muted small-text">{tr("La marge est le score du modèle multiplié par la bonne réponse, +1 ou −1. Cliquez ou faites glisser sur le graphique pour déplacer le point.", "The margin is the model’s score times the right answer, +1 or −1. Click or drag on the chart to move the point.")}</p>
        </>
      );
    }
    return (
      <>
        <ProbabilityCurves z={z} label={tr("Les deux pertes selon le score, et leurs tangentes", "The two losses by score, and their tangents")} />
        <Legend entries={[[PROBABILITY_COLORS.cross, tr("entropie croisée", "cross-entropy")], [PROBABILITY_COLORS.squared, tr("erreur au carré", "squared error")], [AMBER, tr("tangentes", "tangents")]]} />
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

  const heldDown = residualLoss("huber", miss, delta);

  return (
    <ThreeMoments to="/fonctions-de-perte" title={tr("Fonctions de perte", "Loss functions")}
      lead={tr("Ce que coûte une erreur : changez ce prix, et le modèle choisi change avec lui.", "What an error costs: change that price, and the chosen model changes with it.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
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
      course={() => (
        <CourseSheet
          retain={tr([
            "La perte dit ce que coûte une erreur ; apprendre, c’est chercher les réglages qui la rendent la plus petite en moyenne.",
            "Au carré, on vise la moyenne ; en valeur absolue, la médiane ; Huber fait le pont entre les deux.",
            "Pour classer, la logistique et la charnière ne demandent presque rien aux points bien classés et loin de la frontière ; le carré, si.",
            "Derrière une sigmoïde, l’entropie croisée garde une pente forte quand le modèle se trompe.",
          ], [
            "The loss says what an error costs; learning means looking for the settings that make it smallest on average.",
            "With squared loss you aim for the mean; with absolute loss, the median; Huber bridges the two.",
            "For classification, the logistic and hinge losses ask almost nothing of points that are well classified and far from the boundary; the squared loss does.",
            "Behind a sigmoid, cross-entropy keeps a steep slope when the model is wrong.",
          ])}
          source={tr(<>Source : Introduction to Machine Learning, séances 1 (la perte et le risque empirique) et 2 (moindres carrés, vraisemblance), puis séance 5 (sigmoïde et log-loss). La perte absolue, celle de Huber, la marge et ses pertes 0/1, charnière et au carré, la comparaison des pentes et les trois défis vont au-delà des diapositives. Points choisis pour la fiche, calculs en JavaScript dans votre navigateur. Voir aussi{" "}
            <Link to="/regression-lineaire">la régression linéaire</Link> · <Link to="/svm">les vecteurs de support</Link> · <Link to="/neurone">un neurone seul</Link></>,
          <>Source: Introduction to Machine Learning, sessions 1 (the loss and the empirical risk) and 2 (least squares, likelihood), then session 5 (sigmoid and log-loss). The absolute loss, the Huber loss, the margin and its 0/1, hinge and squared losses, the comparison of slopes and the three challenges go beyond the slides. Points chosen for the entry, computed in JavaScript in your browser. See also{" "}
            <Link to="/regression-lineaire">linear regression</Link> · <Link to="/svm">support vectors</Link> · <Link to="/neurone">a single neuron</Link></>)}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Un barème de correction : il dit combien de points coûte chaque faute. L’élève qui le connaît ne s’y prend pas de la même façon selon qu’une grosse faute compte double ou cent fois plus qu’une petite.", "A marking scheme: it says how many points each mistake costs. A student who knows it does not go about things the same way whether a big mistake counts double or a hundred times more than a small one.")}</p>
            <p>{tr("Un modèle fait de même : on lui donne une perte L(y, ŷ), jamais négative, et il cherche les réglages dont la moyenne sur les observations, le risque empirique (1/n) Σ L, est la plus petite.", "A model does the same: you give it a loss L(y, ŷ), never negative, and it looks for the settings whose average over the observations, the empirical risk (1/n) Σ L, is smallest.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>r = y − ŷ</>} name={tr("l’écart du point à la droite des autres", "the gap between the point and the others’ line")} value={fixed(miss, 2)} color={SKY} />
              <span>,</span>
              <Term expr={<>r²</>} name={tr("son coût au carré", "its squared cost")} value={fixed(residualLoss("squared", miss, delta), 2)} color={CORAL} />
              <span>,</span>
              <Term expr={<>|r|</>} name={tr("son coût en valeur absolue", "its absolute cost")} value={fixed(residualLoss("absolute", miss, delta), 2)} color={MINT} />
              <span>,</span>
              <Term expr={<>H(r)</>} name={tr(`son coût selon Huber, seuil ${short(delta)}`, `its Huber cost, threshold ${short(delta)}`)} value={fixed(heldDown, 2)} color={AMBER} />
            </div>
            <p>{tr("Huber vaut r² tant que |r| ne dépasse pas son seuil δ, puis δ (2|r| − δ) : une droite qui prolonge la courbe sans cassure. Beaucoup l’écrivent divisée par deux, ce qui choisit la même droite.", "Huber equals r² as long as |r| does not exceed its threshold δ, then δ (2|r| − δ): a straight line that continues the curve without a kink. Many write it halved, which picks the same line.")}</p>
            <p>{tr(<>Pour classer, avec y = +1 ou −1 et un score s, tout se lit sur la marge m = y · s : charnière max(0, 1 − m), logistique ln(1 + e<sup>−m</sup>), au carré (1 − m)².</>, <>For classification, with y = +1 or −1 and a score s, everything reads off the margin m = y · s: hinge max(0, 1 − m), logistic ln(1 + e<sup>−m</sup>), squared (1 − m)².</>)}</p>
          </section>
          <section>
            <h2>{tr("Quelle perte choisir, et quand", "Which loss to choose, and when")}</h2>
            <div className="panel hand">
              <table className="fit words" aria-label={tr("Quelle perte choisir, et quand", "Which loss to choose, and when")}>
                <thead><tr><th scope="col">situation</th><th scope="col">{tr("perte", "loss")}</th><th scope="col">{tr("ce que le modèle vise", "what the model aims for")}</th></tr></thead>
                <tbody>{WHICH.map(([situation, loss, aim]) => <tr key={situation}><th scope="row">{situation}</th><td>{loss}</td><td>{aim}</td></tr>)}</tbody>
              </table>
            </div>
            <p>{tr(<>La séance 1 le dit de la perte au carré : la meilleure réponse possible est alors la moyenne de y sachant x. Et la question à se poser d’abord est celle du métier : quelles erreurs coûtent cher ? Voir <Link to="/precision-rappel">précision, rappel et F1</Link>.</>, <>Session 1 says it of the squared loss: the best possible answer is then the mean of y given x. And the first question to ask is the business one: which errors are costly? See <Link to="/precision-rappel">precision, recall and F1</Link>.</>)}</p>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
            <p>{tr(`Il faut donner une seule réponse pour cinq valeurs : 1, 2, 3, 4 et 100. Leur moyenne vaut ${MEAN}, leur médiane ${MEDIAN}.`, `You must give a single answer for five values: 1, 2, 3, 4 and 100. Their mean is ${MEAN}, their median ${MEDIAN}.`)}</p>
            <div className="panel hand">
              <table className="fit" aria-label={tr("Une seule réponse pour 1, 2, 3, 4 et 100", "A single answer for 1, 2, 3, 4 and 100")}>
                <thead><tr><th scope="col">{tr("ce que l’on paie", "what you pay")}</th><th scope="col">{tr(`en répondant ${MEAN}`, `answering ${MEAN}`)}</th><th scope="col">{tr(`en répondant ${MEDIAN}`, `answering ${MEDIAN}`)}</th></tr></thead>
                <tbody>
                  {HAND.map(([name, loss]) => <tr key={loss}><th scope="row">{name}</th><td className="whole">{spent(loss, MEAN)}</td><td className="whole">{spent(loss, MEDIAN)}</td></tr>)}
                </tbody>
              </table>
            </div>
            <p>{tr("Au carré, la moyenne gagne : elle accepte de manquer tout le monde pour se rapprocher de 100. En valeur absolue comme avec Huber, la médiane gagne largement.", "With the squared loss, the mean wins: it accepts missing everyone to get closer to 100. With the absolute loss, as with Huber, the median wins by a wide margin.")}</p>
          </section>
          <section>
            <h2>{tr("Les pièges", "Pitfalls")}</h2>
            <p>{tr("La perte 0/1 est celle qu’on compte à la fin, mais sa pente est nulle presque partout : on ne peut pas la descendre.", "The 0/1 loss is the one you count at the end, but its slope is zero almost everywhere: you cannot descend it.")}</p>
            <p>{tr("Deux pertes différentes ne se comparent pas par leurs valeurs : pour départager deux modèles, mesurez-les avec la même.", "Two different losses cannot be compared by their values: to choose between two models, measure them with the same one.")}</p>
            <p>{tr("La perte absolue et celle de Huber protègent d’une réponse aberrante, pas d’un point isolé loin des autres en x : celui-là peut encore emporter la droite.", "The absolute and Huber losses protect against an outlying answer, not against a point far from the others in x: that one can still drag the line away.")}</p>
            <p>{tr("L’entropie croisée n’a pas de plafond : une seule réponse sûre et fausse peut peser plus que toutes les autres dans la moyenne.", "Cross-entropy has no ceiling: a single answer that is confident and wrong can weigh more than all the others in the average.")}</p>
            <p>{tr("L’erreur au carré sur une probabilité, le score de Brier, reste une bonne note pour juger un modèle. C’est pour apprendre derrière une sigmoïde qu’elle gêne.", "The squared error on a probability, the Brier score, remains a good grade for judging a model. It is for learning behind a sigmoid that it gets in the way.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}

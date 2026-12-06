import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { PrChart, ScoreChart } from "../components/lab/prCharts";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, MUTED, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { PORTFOLIO, PRECISION_CHALLENGES, precisionRun, type PrecisionChallenge, type PrecisionKnobs } from "../lib/challenges/precision";
import { COURSE_MATRIX } from "../lib/demos/confusion";
import { bestF1, evaluation, f1, f1FromCells, prCurve, precisionFromRates } from "../lib/demos/precision";
import { countsAt, POPULATION, rates, type Cells } from "../lib/demos/roc";
import { num, percentOf } from "../lib/format";
import { tr } from "../lib/i18n";
import { f1Reading, flaggedReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "cells", name: tr("Les quatre cases", "The four cells") }, { id: "curve", name: tr("Précision contre rappel", "Precision against recall") }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  cells: tr("Déplacez le seuil : à sa droite, les clients sont refusés. Regardez la précision, le rappel et le F1 bouger.", "Move the threshold: to its right, clients are refused. Watch the precision, the recall and the F1 move."),
  curve: tr("Rendez les défauts plus rares sans toucher au modèle, et regardez ce que devient la précision.", "Make defaults rarer without touching the model, and watch what happens to the precision."),
};
const SHARES = [0.5, POPULATION.rate, 0.05, 0.01];
const percent = percentOf;
const UNDEFINED = tr("non définie", "undefined");
const count = (v: number) => num(v, 0);
const PALE = 0.35;

/** The legend of the score chart, which also counts the four cells of the confusion matrix. */
const ScoreLegend = ({ cells }: { cells: Cells }): JSX.Element => (
  <div className="legend" role="group" aria-label={tr("Les quatre cases au seuil choisi", "The four cells at the chosen threshold")}>
    {([
      [CORAL, 1, tr(`${count(cells.tp)} défauts détectés (vrais positifs)`, `${count(cells.tp)} defaults detected (true positives)`)],
      [CORAL, PALE, tr(`${count(cells.fn)} défauts manqués (faux négatifs)`, `${count(cells.fn)} defaults missed (false negatives)`)],
      [SKY, 1, tr(`${count(cells.fp)} bons clients refusés à tort (faux positifs)`, `${count(cells.fp)} good clients wrongly refused (false positives)`)],
      [SKY, PALE, tr(`${count(cells.tn)} bons clients acceptés (vrais négatifs)`, `${count(cells.tn)} good clients accepted (true negatives)`)],
    ] as const).map(([color, opacity, label]) => <span key={color + opacity}><i style={{ background: color, opacity }} /><b>{label}</b></span>)}
    <span><i style={{ background: TEXT }} /><b>{tr("le seuil : à droite, le client est refusé", "the threshold: to the right, the client is refused")}</b></span>
  </div>
);

/** The chart of a challenge: its test set and the threshold applied to it. */
function Challenged({ challenge, knobs }: { challenge: PrecisionChallenge; knobs: PrecisionKnobs }): JSX.Element {
  const run = precisionRun(challenge.id, knobs);
  return (
    <>
      <ScoreChart sample={run.sample} threshold={run.threshold} />
      <ScoreLegend cells={countsAt(run.sample, run.threshold)} />
    </>
  );
}

export default function PrecisionRecall(): JSX.Element {
  useDocumentTitle(tr("Atlas — Précision, rappel et F1", "Atlas — Precision, recall and F1"));

  const [part, setPart] = useState<Part>("cells");
  const [threshold, setThreshold] = useState(0.5);
  const [share, setShare] = useState(POPULATION.rate);
  const [broken, setBroken] = useState(() => untouched(PRECISION_CHALLENGES));

  const sample = useMemo(() => evaluation(share), [share]);
  const curve = useMemo(() => prCurve(sample), [sample]);
  const best = useMemo(() => bestF1(sample), [sample]);
  const at = countsAt(sample, threshold);
  const flagged = at.tp + at.fp;
  const score = f1(at.precision, at.recall);
  const mean = (at.precision + at.recall) / 2;
  const defaults = (at.tp + at.fn) / sample.length;
  const precision = flagged ? percent(at.precision) : UNDEFINED;

  const reset = () => {
    setThreshold(0.5);
    setShare(POPULATION.rate);
  };

  const thresholdSlider = (
    <Slider question={tr("À partir de quelle probabilité refuser le client ?", "From what probability to refuse the client?")} value={threshold} output={num(threshold, 2)} min={0.02} max={0.98} step={0.01}
      ends={tr(["refuser souvent", "rarement"], ["refuse often", "rarely"])} onChange={setThreshold} />
  );

  return (
    <ThreeMoments to="/precision-rappel" title={tr("Précision, rappel et F1", "Precision, recall and F1")}
      lead={tr("Un modèle de crédit refuse des clients. Combien de ces refus sont justifiés, combien de défauts passent, et comment résumer les deux en un seul chiffre ?", "A credit model refuses clients. How many of those refusals are justified, how many defaults slip through, and how do you sum up both in a single figure?")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]}
          result={part === "cells" ? (
            <ResultCard headline={["F1", num(score, 3)]} reading={f1Reading({ precision: at.precision, recall: at.recall, flagged })}
              figures={[
                [tr("Précision", "Precision"), precision],
                [tr("Rappel", "Recall"), percent(at.recall)],
                [tr("Moyenne simple des deux", "Simple mean of the two"), flagged ? percent(mean) : UNDEFINED],
                [tr("Exactitude", "Accuracy"), percent(at.accuracy)],
                [tr("Sans jamais refuser", "Never refusing anyone"), percent(at.baseline)],
              ]} />
          ) : (
            <ResultCard headline={[tr("Précision", "Precision"), precision]} reading={flaggedReading(at.precision, flagged)}
              figures={[
                [tr("Rappel", "Recall"), percent(at.recall)],
                [tr("Faux positifs", "False positives"), percent(at.falsePositiveRate)],
                [tr("Défauts dans ce test", "Defaults in this test"), percent(defaults)],
                ["F1", num(score, 3)],
                [tr("Meilleur F1 possible", "Best possible F1"), num(best.f1, 3)],
              ]} />
          )}
          controls={part === "cells" ? (
            <>
              {thresholdSlider}
              <div className="control-block row">
                <button type="button" className="btn small" onClick={() => setThreshold(Math.floor(best.threshold * 100) / 100)}>{tr("Aller au meilleur F1", "Go to the best F1")}</button>
                <button type="button" className="btn small" onClick={reset}>{tr("Remettre les réglages", "Reset the settings")}</button>
              </div>
            </>
          ) : (
            <>
              <Slider question={tr("Quelle part des clients fait défaut ?", "What share of clients default?")} value={share} output={percent(share, 0)} min={0.01} max={0.5} step={0.01}
                ends={tr(["très rare", "un sur deux"], ["very rare", "one in two"])} onChange={setShare} />
              {thresholdSlider}
            </>
          )}>
          {part === "cells" ? (
            <>
              <p className="hint">{tr("Cliquez pour choisir le seuil.", "Click to choose the threshold.")}</p>
              <ScoreChart sample={sample} threshold={threshold} onSelect={setThreshold} />
              <ScoreLegend cells={at} />
            </>
          ) : (
            <>
              <PrChart curve={curve} share={defaults} dot={flagged ? at : null} best={best} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>{tr("précision et rappel à chaque seuil", "precision and recall at each threshold")}</b></span>
                <span><i style={{ background: TEXT }} /><b>{tr("le seuil choisi", "the chosen threshold")}</b></span>
                <span><i style={{ background: MINT }} /><b>{tr("le meilleur F1", "the best F1")}</b></span>
                <span><i style={{ background: MUTED }} /><b>{tr("refuser au hasard (pointillés) et courbes de F1 égal", "refusing at random (dashed) and curves of equal F1")}</b></span>
              </div>
              <p className="muted small-text">{tr("Le modèle ne change pas : seule la part des défauts dans le test change.", "The model does not change: only the share of defaults in the test does.")}</p>
            </>
          )}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={PRECISION_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("threshold") && (
                <Slider question={tr("À partir de quelle probabilité refuser le client ?", "From what probability to refuse the client?")} value={knobs.threshold} output={num(knobs.threshold, 2)} min={0.02} max={0.98} step={0.01}
                  ends={tr(["refuser souvent", "rarement"], ["refuse often", "rarely"])} onChange={(next) => set({ threshold: next })} />
              )}
              {challenge.offers.includes("balanced") && (
                <Choice question={tr("Sur quel test mesurer la précision ?", "On which test to measure the precision?")} value={knobs.balanced}
                  options={[[true, tr("rééquilibré : un défaut sur deux", "rebalanced: one default in two")], [false, tr(`comme le portefeuille : ${percent(PORTFOLIO, 0)} de défauts`, `like the portfolio: ${percent(PORTFOLIO, 0)} defaults`)]]} onChange={(balanced) => set({ balanced })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "Précision : parmi les clients refusés, la part qui fait vraiment défaut. Rappel : parmi les défauts, la part détectée.",
            "Baisser le seuil augmente le rappel, et fait en général baisser la précision.",
            "Le F1 est la moyenne harmonique des deux : il reste tiré vers la plus faible, et ignore les vrais négatifs.",
            "La précision dépend de la part des défauts, pas le rappel ni le taux de faux positifs : mesurez-la sur un test à la proportion réelle.",
          ], [
            "Precision: among the clients refused, the share that really default. Recall: among the defaults, the share detected.",
            "Lowering the threshold raises the recall, and usually lowers the precision.",
            "The F1 is the harmonic mean of the two: it stays pulled toward the weaker one, and ignores the true negatives.",
            "The precision depends on the share of defaults, the recall and the false positive rate do not: measure it on a test with the real proportion.",
          ])}
          source={<>{tr("Source : Introduction to Machine Learning, séance 5, partie G, pour la matrice de confusion, la précision et le rappel ; le F1 et l’effet de la rareté prolongent le cours. Clients simulés, ce ne sont pas les données de crédit du cours. Calculs en JavaScript dans votre navigateur.", "Source: Introduction to Machine Learning, session 5, part G, for the confusion matrix, precision and recall; the F1 and the effect of rarity extend the course. Simulated clients, not the course’s credit data. Computed in JavaScript in your browser.")}{" "}
            {tr(<>Voir aussi <Link to="/matrice-de-confusion">la matrice de confusion</Link> · <Link to="/courbe-roc">la courbe ROC et l’AUC</Link></>, <>See also <Link to="/matrice-de-confusion">the confusion matrix</Link> · <Link to="/courbe-roc">the ROC curve and AUC</Link></>)}</>}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Au-dessus du seuil, le client est refusé. Deux questions se posent alors. Quand le modèle refuse, a-t-il raison ? C’est la précision. Parmi tous les clients qui font défaut, combien en attrape-t-il ? C’est le rappel.", "Above the threshold, the client is refused. Two questions then arise. When the model refuses, is it right? That is the precision. Among all the clients who default, how many does it catch? That is the recall.")}</p>
            <p>{tr("L’exactitude, la part de bonnes réponses, ne répond à aucune des deux : quand les défauts sont rares, accepter tout le monde donne déjà un bon score.", "Accuracy, the share of right answers, answers neither: when defaults are rare, accepting everyone already gives a good score.")}</p>
            <p>{tr("Le F1 résume précision et rappel en un chiffre. C’est leur moyenne harmonique : si l’une des deux est proche de zéro, le F1 l’est aussi, alors que la moyenne simple resterait à mi-hauteur.", "The F1 sums up precision and recall in one figure. It is their harmonic mean: if either is close to zero, so is the F1, whereas the simple mean would stay halfway.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>{tr("précision = VP / (VP + FP)", "precision = TP / (TP + FP)")}</>} name={tr("refus justifiés", "justified refusals")} value={precision} color={CORAL} />
              <span>,</span>
              <Term expr={<>{tr("rappel = VP / (VP + FN)", "recall = TP / (TP + FN)")}</>} name={tr("défauts détectés", "defaults detected")} value={percent(at.recall)} color={AMBER} />
              <span>,</span>
              <Term expr={<>F1 = 2 P R / (P + R)</>} name={tr("moyenne harmonique", "harmonic mean")} value={num(score, 3)} color={MINT} />
            </div>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
            <p>{tr(`Au seuil ${num(threshold, 2)}, sur ${count(sample.length)} clients dont ${percent(defaults)} font défaut :`, `At threshold ${num(threshold, 2)}, out of ${count(sample.length)} clients of whom ${percent(defaults)} default:`)}</p>
            <div className="panel hand">
              <table aria-label={tr("Matrice de confusion", "Confusion matrix")}>
                <thead><tr><td /><th scope="col">{tr("client refusé", "client refused")}</th><th scope="col">{tr("client accepté", "client accepted")}</th></tr></thead>
                <tbody>
                  <tr><th scope="row">{tr("défaut", "default")}</th><td>{count(at.tp)} {tr("vrais positifs", "true positives")}</td><td>{count(at.fn)} {tr("faux négatifs", "false negatives")}</td></tr>
                  <tr><th scope="row">{tr("pas de défaut", "no default")}</th><td>{count(at.fp)} {tr("faux positifs", "false positives")}</td><td>{count(at.tn)} {tr("vrais négatifs", "true negatives")}</td></tr>
                </tbody>
              </table>
            </div>
            <div className="panel hand">
              <table aria-label={tr("Calcul de la précision, du rappel et du F1", "Calculation of the precision, the recall and the F1")}>
                <thead><tr><th scope="col">{tr("Quantité", "Quantity")}</th><th scope="col">{tr("calcul", "calculation")}</th><th scope="col">{tr("valeur", "value")}</th></tr></thead>
                <tbody>
                  <tr><th scope="row">{tr("Précision", "Precision")}</th><td>{count(at.tp)} / ({count(at.tp)} + {count(at.fp)})</td><td>{precision}</td></tr>
                  <tr><th scope="row">{tr("Rappel", "Recall")}</th><td>{count(at.tp)} / ({count(at.tp)} + {count(at.fn)})</td><td>{percent(at.recall)}</td></tr>
                  <tr><th scope="row">{tr("F1, depuis les deux taux", "F1, from the two rates")}</th><td>2 × P × R / (P + R)</td><td>{num(score, 4)}</td></tr>
                  <tr><th scope="row">{tr("F1, depuis les cases", "F1, from the cells")}</th><td>2 × {count(at.tp)} / (2 × {count(at.tp)} + {count(at.fp)} + {count(at.fn)})</td><td>{num(f1FromCells(at), 4)}</td></tr>
                </tbody>
              </table>
            </div>
            <p>{tr("La règle de Bayes redonne la précision à partir du rappel R, du taux de faux positifs f et de la part π des défauts : π R / (π R + (1 − π) f). À seuil égal, voici ce que devient la précision quand π change.", "Bayes’ rule gives the precision back from the recall R, the false positive rate f and the share π of defaults: π R / (π R + (1 − π) f). At the same threshold, here is what happens to the precision as π changes.")}</p>
            <div className="panel hand">
              <table aria-label={tr("Précision selon la part des défauts", "Precision by share of defaults")}>
                <thead><tr><th scope="col">{tr("Part des défauts", "Share of defaults")}</th><th scope="col">{tr("rappel", "recall")}</th><th scope="col">{tr("faux positifs", "false positives")}</th><th scope="col">{tr("précision", "precision")}</th></tr></thead>
                <tbody>
                  {SHARES.map((rate) => {
                    const c = countsAt(evaluation(rate), threshold);
                    const real = (c.tp + c.fn) / (c.tp + c.fn + c.fp + c.tn);
                    return (
                      <tr key={rate}><th scope="row">{percent(real)}</th><td>{percent(c.recall)}</td><td>{percent(c.falsePositiveRate)}</td>
                        <td>{c.tp + c.fp ? percent(precisionFromRates(c.recall, c.falsePositiveRate, real)) : UNDEFINED}</td></tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <h2>{tr("L'exemple du cours", "The course example")}</h2>
            <p>
              {tr(<>Sur les 9 000 clients de test du cours, au seuil 0,5 : {count(COURSE_MATRIX.tp)} défauts détectés, {count(COURSE_MATRIX.fn)} manqués, {count(COURSE_MATRIX.fp)} bons clients refusés.
              L’exactitude est de {percent(rates(COURSE_MATRIX).accuracy)}, la précision de {percent(rates(COURSE_MATRIX).precision)}, le rappel de {percent(rates(COURSE_MATRIX).recall)} et le F1 de {num(f1FromCells(COURSE_MATRIX), 3)} : deux défauts sur trois passent.</>,
              <>On the course’s 9,000 test clients, at threshold 0.5: {count(COURSE_MATRIX.tp)} defaults detected, {count(COURSE_MATRIX.fn)} missed, {count(COURSE_MATRIX.fp)} good clients refused.
              Accuracy is {percent(rates(COURSE_MATRIX).accuracy)}, precision {percent(rates(COURSE_MATRIX).precision)}, recall {percent(rates(COURSE_MATRIX).recall)} and the F1 {num(f1FromCells(COURSE_MATRIX), 3)}: two defaults out of three slip through.</>)}
            </p>
          </section>
        </CourseSheet>
      )} />
  );
}

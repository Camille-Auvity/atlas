import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Slider } from "../../components/lab/Controls";
import { Legend, LinesPlot, MarginCurves, ProbabilityCurves, ResidualCurves } from "../../components/lab/lossCharts";
import { LINE_COLORS, LINE_PATTERNS, MARGIN_COLORS, MARGIN_PATTERNS, PROBABILITY_COLORS, PROBABILITY_PATTERNS } from "../../components/lab/lossColors";
import { PairBars } from "../../components/lab/PairBars";
import { AMBER } from "../../components/lab/view";
import { lineRun, missOf, OPENING, THRESHOLDS } from "../../lib/challenges/losses";
import { marginLoss, probabilityLoss, probabilitySlope, residualLoss, type MarginLoss, type RegressionLoss } from "../../lib/demos/losses";
import { activate } from "../../lib/demos/neuron";
import { LOCALE, tr } from "../../lib/i18n";
import { leadLossReading, lineLossReading, probaLossReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { clamp, fixed, HEIGHT, MARGIN, percent, SCORE, short, THRESHOLD } from "./settings";

const LOSSES: [RegressionLoss, string][] = [["squared", tr("au carré", "squared")], ["absolute", tr("absolue", "absolute")], ["huber", "Huber"]];
const LAST = tr("Quelle valeur pour la dernière réponse ?", "What value for the last answer?");
const FAR = 100;
/** The threshold of Huber for the first two steps, as in the hand computation. */
const HUBER = 1;
const GAP = tr("De combien est l’écart ?", "How large is the gap?");
const BASE = [1, 2, 3, 4];
const MEDIAN = 3;
const LOWERED = { x: OPENING.point.x, y: -1.8 };
const SURE_NO = -8;
const WELL = 3;
const MARGINS: [MarginLoss, string][] = [["logistic", tr("la logistique", "the logistic loss")], ["hinge", tr("la charnière", "the hinge loss")], ["squared", tr("le carré", "the squared loss")]];
const grouped = (v: number) => Math.round(v).toLocaleString(LOCALE);

/** What answering `c` costs for the answers `values`, under one loss (Huber with a threshold of 1). */
const cost = (loss: RegressionLoss, values: number[], c: number) => values.reduce((t, v) => t + residualLoss(loss, v - c, 1), 0);
const mean = (values: number[]) => values.reduce((t, v) => t + v, 0) / values.length;

/** The lesson of loss functions: a marking scheme, the point set apart, the margin, and a probability. */
export function LossesLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [gap, setGap] = useState(1);
  const [last, setLast] = useState(FAR);
  const [point, setPoint] = useState(OPENING.point);
  const [delta, setDelta] = useState(OPENING.delta);
  const [m, setM] = useState(OPENING.margin);
  const [z, setZ] = useState(OPENING.z);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the losses themselves, not written down.
  const growth = (loss: RegressionLoss) => residualLoss(loss, 3, HUBER) / residualLoss(loss, 1, HUBER);
  const FACTORS = [3, 6, 9];
  const rightGap = FACTORS.reduce((best, f, i) => (Math.abs(f - growth("squared")) < Math.abs(FACTORS[best] - growth("squared")) ? i : best), 0);
  const far = [...BASE, FAR];
  const farMean = mean(far);
  const rightMean = cost("squared", far, farMean) < cost("squared", far, MEDIAN) ? 1 : 0;

  const here = lineRun(OPENING.point, OPENING.delta);
  const lowered = lineRun(LOWERED, OPENING.delta);
  const rightLine = Math.abs(lowered.lines.absolute.b - here.lines.absolute.b) < 0.1 ? 1 : lowered.lines.absolute.b < lowered.lines.squared.b ? 2 : 0;

  const charged = MARGINS.map(([loss]) => marginLoss(loss, WELL));
  const rightMargin = charged.indexOf(Math.max(...charged));

  const slopeCross = probabilitySlope("cross", SURE_NO);
  const slopeSquared = probabilitySlope("squared", SURE_NO);
  const rightSlope = Math.abs(slopeCross) > 2 * Math.abs(slopeSquared) ? 0 : Math.abs(slopeSquared) > 2 * Math.abs(slopeCross) ? 1 : 2;

  const answers = [...BASE, last];
  const answeredMean = mean(answers);
  const run = lineRun(point, delta);
  const miss = missOf(point);
  const p = activate("sigmoid", z);
  const slopes = { cross: probabilitySlope("cross", z), squared: probabilitySlope("squared", z) };

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("écart", "gap")} <b>{fixed(gap, 1)}</b></span>
          {LOSSES.map(([loss, name]) => <span key={loss}>{name} <b>{fixed(residualLoss(loss, gap, HUBER), 2)}</b></span>)}
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("moyenne", "mean")} <b>{fixed(answeredMean, 1)}</b></span>
          <span>{tr("médiane", "median")} <b>{MEDIAN}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("pente, au carré", "slope, squared")} <b>{fixed(run.lines.squared.b, 2)}</b></span>
          <span>{tr("pente, absolue", "slope, absolute")} <b>{fixed(run.lines.absolute.b, 2)}</b></span>
          <span>{tr("sans le point", "without the point")} <b>{fixed(run.others.b, 2)}</b></span>
        </div>
      );
    }
    if (active === 3) {
      return (
        <div className="lesson-readout">
          <span>{tr("marge", "margin")} <b>{fixed(m, 1)}</b></span>
          <span>{tr("logistique", "logistic")} <b>{fixed(marginLoss("logistic", m), 3)}</b></span>
          <span>{tr("charnière", "hinge")} <b>{fixed(marginLoss("hinge", m), 3)}</b></span>
          <span>{tr("au carré", "squared")} <b>{fixed(marginLoss("squared", m), 3)}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr("probabilité de la bonne réponse", "probability of the right answer")} <b>{percent(p)}</b></span>
        <span>{tr("pente, entropie croisée", "slope, cross-entropy")} <b>{fixed(slopes.cross, 4)}</b></span>
        <span>{tr("pente, erreur au carré", "slope, squared error")} <b>{fixed(slopes.squared, 4)}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <ResidualCurves miss={gap} delta={HUBER} label={tr("Le coût d’un écart selon les trois pertes", "The cost of a gap under the three losses")} />}
      {active === 1 && (
        <>
          <p className="hint">{tr("Ce que coûte chaque réponse, pour les cinq valeurs : la moyenne ou la médiane, selon le barème.", "What each answer costs, for the five values: the mean or the median, depending on the scheme.")}</p>
          <PairBars label={tr("Le coût de la moyenne et celui de la médiane, selon la perte", "The cost of the mean and that of the median, by loss")}
            names={[tr(`répondre ${fixed(answeredMean, 1)}`, `answer ${fixed(answeredMean, 1)}`), tr(`répondre ${MEDIAN}`, `answer ${MEDIAN}`)]} most={Math.max(...LOSSES.flatMap(([l]) => [cost(l, answers, answeredMean), cost(l, answers, MEDIAN)]))}
            rows={LOSSES.map(([l, name]) => [name, cost(l, answers, answeredMean), cost(l, answers, MEDIAN)])} format={grouped} />
        </>
      )}
      {active === 2 && (
        <>
          <LinesPlot points={run.points} label={tr("Les observations et les trois droites, une par perte", "The observations and the three lines, one per loss")}
            lines={[{ line: run.lines.squared, colour: LINE_COLORS.squared }, { line: run.lines.absolute, colour: LINE_COLORS.absolute, pattern: LINE_PATTERNS.absolute }, { line: run.lines.huber, colour: LINE_COLORS.huber, pattern: LINE_PATTERNS.huber }]} />
          <Legend entries={[[LINE_COLORS.squared, tr("au carré", "squared")], [LINE_COLORS.absolute, tr("absolue", "absolute"), LINE_PATTERNS.absolute], [LINE_COLORS.huber, "Huber", LINE_PATTERNS.huber]]} />
          <ResidualCurves miss={miss} delta={delta} label={tr("Le coût d’un écart selon les trois pertes", "The cost of a gap under the three losses")} />
        </>
      )}
      {active === 3 && (
        <>
          <MarginCurves m={m} onPick={(v) => setM(Math.round(clamp(v, -2, 3) * 10) / 10)} label={tr("Les quatre pertes selon la marge du point", "The four losses by margin of the point")} />
          <Legend entries={[[MARGIN_COLORS.zeroOne, "0/1", MARGIN_PATTERNS.zeroOne], [MARGIN_COLORS.logistic, tr("logistique", "logistic"), MARGIN_PATTERNS.logistic], [MARGIN_COLORS.hinge, tr("charnière", "hinge"), MARGIN_PATTERNS.hinge], [MARGIN_COLORS.squared, tr("au carré", "squared")]]} />
        </>
      )}
      {active >= 4 && (
        <>
          <ProbabilityCurves z={z} label={tr("Les deux pertes selon le score, et leurs tangentes", "The two losses by score, and their tangents")} />
          <Legend entries={[[PROBABILITY_COLORS.cross, tr("entropie croisée", "cross-entropy"), PROBABILITY_PATTERNS.cross], [PROBABILITY_COLORS.squared, tr("erreur au carré", "squared error")], [AMBER, tr("tangentes", "tangents")]]} />
        </>
      )}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Une perte est un barème", "A loss is a marking scheme")}
          keep={guessed.gap ? tr("une perte dit ce que coûte un écart : au carré, il compte de plus en plus ; en valeur absolue, proportionnellement ; Huber change de régime à son seuil.", "a loss says what a gap costs: squared, it counts more and more; absolute, in proportion; Huber changes regime at its threshold.") : undefined}>
          <p>{tr("Un modèle se trompe d’un certain écart. Chaque perte fait payer cet écart à sa manière : c’est un barème, et la courbe de chacune le dessine.", "A model is off by some gap. Each loss makes that gap cost in its own way: it is a marking scheme, and each one’s curve draws it.")}</p>
          <Quiz question={tr("Un écart passe de 1 à 3, trois fois plus grand. Le coût au carré est multiplié par…", "A gap goes from 1 to 3, three times larger. The squared cost is multiplied by…")}
            options={FACTORS.map((f) => tr(`${f}`, `${f}`))}
            right={rightGap}
            onAnswer={() => { guess("gap"); setGap(3); }}
            why={tr(`Par ${fixed(growth("squared"), 0)} : un écart trois fois plus grand coûte neuf fois plus au carré, ${fixed(growth("absolute"), 0)} fois plus en valeur absolue et ${fixed(growth("huber"), 0)} fois plus avec Huber, qui passe d’un régime à l’autre à son seuil.`, `By ${fixed(growth("squared"), 0)}: a gap three times larger costs nine times as much squared, ${fixed(growth("absolute"), 0)} times as much absolute and ${fixed(growth("huber"), 0)} times as much with Huber, which changes from one regime to the other at its threshold.`)} />
          <Do>
            <Slider question={GAP} value={gap} output={fixed(gap, 1)} min={-3} max={3} step={0.1} ends={["−3", "3"]} onChange={setGap} />
          </Do>
          <See>{tr(`Pour un écart de ${fixed(gap, 1)}, le carré coûte ${fixed(residualLoss("squared", gap, HUBER), 2)}, la valeur absolue ${fixed(residualLoss("absolute", gap, HUBER), 2)} et Huber ${fixed(residualLoss("huber", gap, HUBER), 2)} (seuil ${HUBER}).`, `For a gap of ${fixed(gap, 1)}, squared costs ${fixed(residualLoss("squared", gap, HUBER), 2)}, absolute ${fixed(residualLoss("absolute", gap, HUBER), 2)} and Huber ${fixed(residualLoss("huber", gap, HUBER), 2)} (threshold ${HUBER}).`)}</See>
        </Step>

        <Step title={tr("Le barème change la réponse", "The scheme changes the answer")}
          keep={guessed.scheme ? tr("la perte dit ce que coûte une erreur ; au carré, le modèle vise la moyenne, en valeur absolue la médiane. Changer le barème change la réponse choisie.", "the loss says what an error costs; with squared loss, the model aims for the mean, with absolute loss the median. Changing the scheme changes the answer chosen.") : undefined}>
          <p>{tr(`Il faut donner une seule réponse pour cinq valeurs : ${BASE.join(", ")} et ${FAR}. Une perte est le barème qui dit combien coûte chaque écart à cette réponse.`, `You must give a single answer for five values: ${BASE.join(", ")} and ${FAR}. A loss is the scheme that says how much each gap from that answer costs.`)}</p>
          <Quiz question={tr(`Les valeurs sont ${BASE.join(", ")} et ${FAR}. La moyenne vaut ${fixed(farMean, 0)}, la médiane ${MEDIAN}. Au carré, quelle réponse unique coûte le moins ?`, `The values are ${BASE.join(", ")} and ${FAR}. The mean is ${fixed(farMean, 0)}, the median ${MEDIAN}. With squared loss, which single answer costs least?`)}
            options={[tr(`la médiane, ${MEDIAN}`, `the median, ${MEDIAN}`), tr(`la moyenne, ${fixed(farMean, 0)}`, `the mean, ${fixed(farMean, 0)}`)]}
            right={rightMean}
            onAnswer={() => { guess("scheme"); setLast(FAR); }}
            why={tr(`Répondre ${fixed(farMean, 0)} coûte ${grouped(cost("squared", far, farMean))} au carré, contre ${grouped(cost("squared", far, MEDIAN))} pour ${MEDIAN} : la moyenne accepte de manquer tout le monde pour se rapprocher de ${FAR}. En valeur absolue, c’est l’inverse : ${grouped(cost("absolute", far, MEDIAN))} pour la médiane, ${grouped(cost("absolute", far, farMean))} pour la moyenne.`,
              `Answering ${fixed(farMean, 0)} costs ${grouped(cost("squared", far, farMean))} squared, against ${grouped(cost("squared", far, MEDIAN))} for ${MEDIAN}: the mean accepts missing everyone to get closer to ${FAR}. With absolute loss, it is the opposite: ${grouped(cost("absolute", far, MEDIAN))} for the median, ${grouped(cost("absolute", far, farMean))} for the mean.`)} />
          <Do>
            <Slider question={LAST} value={last} min={4} max={FAR} output={String(last)} ends={["4", String(FAR)]} onChange={setLast} />
          </Do>
          <See>{tr(`Avec ${last} comme dernière valeur, la moyenne vaut ${fixed(answeredMean, 1)} et la médiane ${MEDIAN}. Au carré, la moyenne coûte ${grouped(cost("squared", answers, answeredMean))} et la médiane ${grouped(cost("squared", answers, MEDIAN))} ; en valeur absolue, ${grouped(cost("absolute", answers, answeredMean))} contre ${grouped(cost("absolute", answers, MEDIAN))}.`,
            `With ${last} as the last value, the mean is ${fixed(answeredMean, 1)} and the median ${MEDIAN}. Squared, the mean costs ${grouped(cost("squared", answers, answeredMean))} and the median ${grouped(cost("squared", answers, MEDIAN))}; absolute, ${grouped(cost("absolute", answers, answeredMean))} against ${grouped(cost("absolute", answers, MEDIAN))}.`)}</See>
        </Step>

        <Step title={tr("Un point à l’écart tire la droite", "A point set apart pulls the line")}
          keep={guessed.line ? tr("au carré, un point à l’écart fait tourner la droite ; en valeur absolue ou avec Huber, presque pas. Huber règle le compromis par son seuil.", "with squared loss, a point set apart turns the line; with absolute loss or Huber, hardly at all. Huber sets the compromise with its threshold.") : undefined}>
          <p>{tr("Onze observations suivent une droite montante ; un point isolé est posé à droite. Trois droites sont tracées, chacune la meilleure pour sa perte.", "Eleven observations follow a rising line; a lone point sits on the right. Three lines are drawn, each the best for its loss.")}</p>
          <Quiz question={tr(`Avec le point à ${fixed(OPENING.point.y, 1)}, la droite absolue a une pente de ${fixed(here.lines.absolute.b, 2)}. On baisse le point à ${fixed(LOWERED.y, 1)}. La droite absolue…`, `With the point at ${fixed(OPENING.point.y, 1)}, the absolute line has a slope of ${fixed(here.lines.absolute.b, 2)}. The point is lowered to ${fixed(LOWERED.y, 1)}. The absolute line…`)}
            options={[tr("tournera autant que le point", "will turn as much as the point"), tr("ne bougera presque pas", "will hardly move"), tr("se couchera plus que la droite au carré", "will lie flatter than the squared line")]}
            right={rightLine}
            onAnswer={() => { guess("line"); setPoint(LOWERED); }}
            why={tr(`Sa pente ${fixed(here.lines.absolute.b, 2) === fixed(lowered.lines.absolute.b, 2) ? `reste à ${fixed(here.lines.absolute.b, 2)}` : `passe de ${fixed(here.lines.absolute.b, 2)} à ${fixed(lowered.lines.absolute.b, 2)}`}, alors que celle de la droite au carré passe de ${fixed(here.lines.squared.b, 2)} à ${fixed(lowered.lines.squared.b, 2)}.`,
            `Its slope ${fixed(here.lines.absolute.b, 2) === fixed(lowered.lines.absolute.b, 2) ? `stays at ${fixed(here.lines.absolute.b, 2)}` : `goes from ${fixed(here.lines.absolute.b, 2)} to ${fixed(lowered.lines.absolute.b, 2)}`}, while the squared line’s goes from ${fixed(here.lines.squared.b, 2)} to ${fixed(lowered.lines.squared.b, 2)}.`)} />
          <Do>
            <Slider question={HEIGHT} value={point.y} output={fixed(point.y, 2)} min={-2} max={2} step={0.01} ends={["−2", "2"]} onChange={(y) => setPoint({ ...point, y })} />
            <Slider question={THRESHOLD} value={THRESHOLDS.indexOf(delta)} output={short(delta)} min={0} max={THRESHOLDS.length - 1} ends={[tr("presque absolue", "almost absolute"), tr("presque au carré", "almost squared")]} onChange={(i) => setDelta(THRESHOLDS[i])} />
          </Do>
          <See>{lineLossReading({ ...run.shift, miss })}</See>
        </Step>

        <Step title={tr("Classer avec une marge", "Classifying with a margin")}
          keep={guessed.margin ? tr("pour classer, la logistique et la charnière ne demandent presque rien aux points bien classés et loin de la frontière ; le carré, si.", "for classification, the logistic and hinge losses ask almost nothing of points that are well classified and far from the boundary; the squared loss does.") : undefined}>
          <p>{tr("Un seul point à classer. Sa marge, le score du modèle fois la bonne réponse (+1 ou −1), est positive quand il est du bon côté, et d’autant plus grande qu’il est loin de la frontière.", "A single point to classify. Its margin, the model’s score times the right answer (+1 or −1), is positive when it is on the right side, and larger the farther it is from the boundary.")}</p>
          <Quiz question={tr(`Un point est bien classé, avec une marge de ${WELL}. Quelle perte lui demande encore le plus ?`, `A point is well classified, with a margin of ${WELL}. Which loss still asks the most of it?`)}
            options={MARGINS.map(([, name]) => name)}
            right={rightMargin}
            onAnswer={() => { guess("margin"); setM(WELL); }}
            why={tr(`À la marge ${WELL}, la logistique coûte ${fixed(charged[0], 3)}, la charnière ${fixed(charged[1], 3)}, le carré ${fixed(charged[2], 3)} : le carré punit un point d’être trop bien classé.`, `At margin ${WELL}, the logistic loss costs ${fixed(charged[0], 3)}, the hinge ${fixed(charged[1], 3)}, the squared ${fixed(charged[2], 3)}: the squared loss punishes a point for being too well classified.`)} />
          <Do>
            <Slider question={MARGIN} value={m} output={fixed(m, 1)} min={-2} max={3} step={0.1} ends={[tr("très faux", "very wrong"), tr("très juste", "very right")]} onChange={(v) => setM(Math.round(v * 10) / 10)} />
          </Do>
          <See>{leadLossReading(m)}</See>
        </Step>

        <Step title={tr("Juger une probabilité", "Judging a probability")}
          keep={guessed.proba ? tr("derrière une sigmoïde, l’entropie croisée garde une pente forte quand le modèle se trompe ; l’erreur au carré s’aplatit, et le modèle ne se corrige plus.", "behind a sigmoid, cross-entropy keeps a steep slope when the model is wrong; the squared error flattens out, and the model no longer corrects itself.") : undefined}>
          <p>{tr("La bonne réponse est oui. Le score du modèle devient une probabilité par la sigmoïde ; une perte juge cette probabilité, et sa pente dit de combien le modèle est corrigé.", "The right answer is yes. The model’s score becomes a probability through the sigmoid; a loss judges that probability, and its slope says by how much the model is corrected.")}</p>
          <Quiz question={tr(`Le modèle est sûr que non (score ${fixed(SURE_NO, 0)}), alors que la bonne réponse est oui. Quelle perte lui donne la plus forte pente pour se corriger ?`, `The model is sure it is no (score ${fixed(SURE_NO, 0)}), when the right answer is yes. Which loss gives it the steepest slope to correct itself?`)}
            options={[tr("l’entropie croisée", "cross-entropy"), tr("l’erreur au carré", "the squared error"), tr("les deux pareil", "both the same")]}
            right={rightSlope}
            onAnswer={() => { guess("proba"); setZ(SURE_NO); }}
            why={tr(`La pente de l’entropie croisée vaut ${fixed(slopeCross, 3)}, celle de l’erreur au carré ${fixed(slopeSquared, 4)} : presque plate, le modèle ne bouge plus.`, `The slope of cross-entropy is ${fixed(slopeCross, 3)}, that of the squared error ${fixed(slopeSquared, 4)}: almost flat, the model no longer moves.`)} />
          <Do>
            <Slider question={SCORE} value={z} output={fixed(z, 1)} min={-8} max={8} step={0.5} ends={[tr("sûr que non", "sure it’s no"), tr("sûr que oui", "sure it’s yes")]} onChange={setZ} />
          </Do>
          <See>{probaLossReading({ p, cross: -slopes.cross, squared: -slopes.squared })} {tr(`Pertes : entropie croisée ${fixed(probabilityLoss("cross", z), 3)}, erreur au carré ${fixed(probabilityLoss("squared", z), 3)}.`, `Losses: cross-entropy ${fixed(probabilityLoss("cross", z), 3)}, squared error ${fixed(probabilityLoss("squared", z), 3)}.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Quelques réponses sont aberrantes, et vous voulez que le modèle les ignore presque. Quelle perte pour la droite ?", "A few answers are outliers, and you want the model to almost ignore them. Which loss for the line?"),
          options: [tr("Au carré", "Squared"), tr("Absolue ou Huber", "Absolute or Huber")], right: 1,
          why: tr(`Sur ${BASE.join(", ")} et ${FAR}, la valeur absolue choisit la médiane ${MEDIAN} (coût ${grouped(cost("absolute", far, MEDIAN))}) ; le carré choisit la moyenne ${fixed(farMean, 0)}, tirée par ${FAR}.`, `On ${BASE.join(", ")} and ${FAR}, absolute loss picks the median ${MEDIAN} (cost ${grouped(cost("absolute", far, MEDIAN))}); squared loss picks the mean ${fixed(farMean, 0)}, pulled by ${FAR}.`),
        },
        {
          question: tr("Vous voulez des probabilités sur deux classes, calculées par une sigmoïde. Quelle perte descendre ?", "You want probabilities on two classes, computed by a sigmoid. Which loss to descend?"),
          options: [tr("L’erreur au carré", "The squared error"), tr("L’entropie croisée", "Cross-entropy")], right: 1,
          why: tr(`Sûr et faux, à ${fixed(SURE_NO, 0)}, l’entropie croisée a une pente de ${fixed(slopeCross, 3)} ; l’erreur au carré, ${fixed(slopeSquared, 4)} : le modèle ne se corrige plus.`, `Sure and wrong, at ${fixed(SURE_NO, 0)}, cross-entropy has a slope of ${fixed(slopeCross, 3)}; the squared error, ${fixed(slopeSquared, 4)}: the model no longer corrects itself.`),
        },
        {
          question: tr("Un modèle a une perte de 0,31 mesurée en log-loss, un autre de 0,18 mesurée au carré. Lequel est meilleur ?", "One model has a loss of 0.31 measured in log-loss, another of 0.18 measured squared. Which is better?"),
          options: [tr("Le second, le nombre le plus petit", "The second, the smaller number"), tr("On ne peut pas le dire : ce n’est pas la même perte", "You cannot tell: it is not the same loss")], right: 1,
          why: tr("Deux pertes différentes ne se comparent pas par leurs valeurs : pour départager deux modèles, mesurez-les avec la même.", "Two different losses cannot be compared by their values: to choose between two models, measure them with the same one."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("La perte dit ce que coûte une erreur ; apprendre, c’est chercher les réglages qui la rendent la plus petite en moyenne.", "The loss says what an error costs; learning means looking for the settings that make it smallest on average.")}</li>
          <li>{tr("Au carré, on vise la moyenne ; en valeur absolue, la médiane ; Huber fait le pont entre les deux.", "With squared loss you aim for the mean; with absolute loss, the median; Huber bridges the two.")}</li>
          <li>{tr("Pour classer, la logistique et la charnière ne demandent presque rien aux points bien classés et loin de la frontière ; le carré, si.", "For classification, the logistic and hinge losses ask almost nothing of points that are well classified and far from the boundary; the squared loss does.")}</li>
          <li>{tr("Derrière une sigmoïde, l’entropie croisée garde une pente forte quand le modèle se trompe.", "Behind a sigmoid, cross-entropy keeps a steep slope when the model is wrong.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("La formule en direct, quelle perte choisir, le calcul à la main, et les pièges", "The formula live, which loss to choose, the calculation by hand, and the pitfalls")}</summary>
          <Deeper miss={miss} delta={delta} />
        </details>
      </div>
    </>
  );
}

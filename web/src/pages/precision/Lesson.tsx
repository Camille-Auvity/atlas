import { useMemo, useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Slider } from "../../components/lab/Controls";
import { PrChart, ScoreChart } from "../../components/lab/prCharts";
import { PORTFOLIO } from "../../lib/challenges/precision";
import { COURSE_MATRIX } from "../../lib/demos/confusion";
import { bestF1, evaluation, f1, f1FromCells, prCurve } from "../../lib/demos/precision";
import { countsAt, POPULATION, rates } from "../../lib/demos/roc";
import { num, percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { Deeper } from "./Deeper";
import { percent, SHARE_ENDS, SHARE_Q, THRESHOLD_ENDS, THRESHOLD_Q, UNDEFINED } from "./settings";
import { ScoreLegend } from "./views";

const OPENING = { threshold: 0.5, share: POPULATION.rate };
const POPULATED = evaluation(POPULATION.rate);
const TEST_THRESHOLD = 0.3;
const measure = (sample: ReturnType<typeof evaluation>, threshold: number) => {
  const at = countsAt(sample, threshold);
  return { ...at, f1: f1(at.precision, at.recall), mean: (at.precision + at.recall) / 2 };
};

/** The lesson of precision, recall and F1: two questions on a refusal, the price of recall, one figure for two, the rarity that sinks precision. */
export function PrecisionLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [threshold, setThreshold] = useState(OPENING.threshold);
  const [share, setShare] = useState(OPENING.share);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated clients, not written down.
  const opening = measure(POPULATED, OPENING.threshold);
  const rightRecall = opening.recall > 0.6 ? 0 : opening.recall >= 0.4 ? 1 : 2;
  const low = measure(POPULATED, 0.15);
  const rightPrecision = low.precision > opening.precision + 0.02 ? 0 : low.precision < opening.precision - 0.02 ? 2 : 1;
  const everyone = measure(POPULATED, 0.02);
  const rightMean = everyone.f1 < everyone.mean - 0.1 ? 1 : everyone.f1 > everyone.mean + 0.1 ? 2 : 0;
  const rare = measure(evaluation(PORTFOLIO), TEST_THRESHOLD);
  const usual = measure(POPULATED, TEST_THRESHOLD);
  const ratio = rare.precision / usual.precision;
  const rightRare = ratio > 0.8 ? 0 : ratio > 0.3 ? 1 : 2;
  const rebalanced = measure(evaluation(0.5), TEST_THRESHOLD);

  const sample = useMemo(() => evaluation(share), [share]);
  const curve = useMemo(() => prCurve(sample), [sample]);
  const best = useMemo(() => bestF1(sample), [sample]);
  const at = countsAt(sample, threshold);
  const flagged = at.tp + at.fp;
  const score = f1(at.precision, at.recall);
  const defaults = (at.tp + at.fn) / sample.length;
  const precision = flagged ? percent(at.precision) : UNDEFINED;
  const mean = (at.precision + at.recall) / 2;
  const course = rates(COURSE_MATRIX);
  const here = countsAt(POPULATED, threshold);
  const padded = { ...usual, tn: usual.tn + 1000 };

  const readout = (active: number) => {
    if (active <= 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("précision", "precision")} <b>{here.tp + here.fp ? percent(here.precision) : UNDEFINED}</b></span>
          <span>{tr("rappel", "recall")} <b>{percent(here.recall)}</b></span>
          {active === 2 && <span>F1 <b>{num(f1(here.precision, here.recall), 3)}</b></span>}
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr("part des défauts", "share of defaults")} <b>{percent(defaults)}</b></span>
        <span>{tr("précision", "precision")} <b>{precision}</b></span>
        <span>{tr("rappel", "recall")} <b>{percent(at.recall)}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active <= 2 && (
        <>
          <ScoreChart sample={POPULATED} threshold={threshold} />
          <ScoreLegend cells={here} />
        </>
      )}
      {active >= 3 && <PrChart curve={curve} share={defaults} dot={flagged ? at : null} best={best} />}
    </>
  );

  const thresholdSlider = <Slider question={THRESHOLD_Q} value={threshold} output={num(threshold, 2)} min={0.02} max={0.98} step={0.01} ends={THRESHOLD_ENDS} onChange={setThreshold} />;

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Deux questions sur un refus", "Two questions about a refusal")}
          keep={guessed.two ? tr("la précision demande si les refus sont justifiés, le rappel combien de défauts sont attrapés : un modèle peut bien répondre à l’une et mal à l’autre, et l’exactitude ne répond à aucune.", "precision asks whether the refusals are justified, recall how many defaults are caught: a model can answer one well and the other badly, and accuracy answers neither.") : undefined}>
          <p>{tr(`Un modèle de crédit refuse les clients dont la probabilité de défaut dépasse le seuil. ${opening.tp + opening.fn} clients sur ${POPULATED.length} font défaut.`, `A credit model refuses the clients whose probability of default exceeds the threshold. ${opening.tp + opening.fn} clients out of ${POPULATED.length} default.`)}</p>
          <Quiz question={tr(`Au seuil ${num(OPENING.threshold, 2)}, le modèle refuse ${opening.tp + opening.fp} clients, dont ${opening.tp} font vraiment défaut : une précision de ${percent(opening.precision)}. Sur les ${opening.tp + opening.fn} défauts, quelle part détecte-t-il (le rappel) ?`, `At threshold ${num(OPENING.threshold, 2)}, the model refuses ${opening.tp + opening.fp} clients, of whom ${opening.tp} really default: a precision of ${percent(opening.precision)}. Of the ${opening.tp + opening.fn} defaults, what share does it detect (the recall)?`)}
            options={[tr("plus de 60 %", "more than 60%"), tr("entre 40 et 60 %", "between 40 and 60%"), tr("moins de 40 %", "less than 40%")]}
            right={rightRecall}
            onAnswer={() => guess("two")}
            why={tr(`${percent(opening.recall)} : ${opening.tp} défauts sur ${opening.tp + opening.fn}. ${percent(opening.precision)} des refus sont justifiés, mais ${opening.fn} défauts passent. L’exactitude, elle, affiche ${percent(opening.accuracy)}, contre ${percent(opening.baseline)} sans jamais refuser.`, `${percent(opening.recall)}: ${opening.tp} defaults out of ${opening.tp + opening.fn}. ${percent(opening.precision)} of the refusals are justified, but ${opening.fn} defaults slip through. Accuracy shows ${percent(opening.accuracy)}, against ${percent(opening.baseline)} never refusing.`)} />
          <Do>{thresholdSlider}</Do>
          <See>{tr(`Au seuil ${num(threshold, 2)} : ${here.tp + here.fp} clients refusés, dont ${here.tp} défauts. Précision ${here.tp + here.fp ? percent(here.precision) : UNDEFINED}, rappel ${percent(here.recall)}.`,
            `At threshold ${num(threshold, 2)}: ${here.tp + here.fp} clients refused, of whom ${here.tp} defaults. Precision ${here.tp + here.fp ? percent(here.precision) : UNDEFINED}, recall ${percent(here.recall)}.`)}</See>
        </Step>

        <Step title={tr("Attraper plus de défauts a un prix", "Catching more defaults has a price")}
          keep={guessed.price ? tr("baisser le seuil augmente le rappel et fait en général baisser la précision : on attrape plus de défauts, mais on refuse plus de bons clients.", "lowering the threshold raises recall and usually lowers precision: more defaults are caught, but more good clients are refused.") : undefined}>
          <p>{tr("Les défauts passent trop souvent. On baisse le seuil pour en attraper davantage.", "Defaults slip through too often. The threshold is lowered to catch more of them.")}</p>
          <Quiz question={tr(`On baisse le seuil de ${num(OPENING.threshold, 2)} à 0,15 : le rappel monte de ${percent(opening.recall)} à ${percent(low.recall)}. La précision, qui valait ${percent(opening.precision)}…`, `The threshold is lowered from ${num(OPENING.threshold, 2)} to 0.15: recall rises from ${percent(opening.recall)} to ${percent(low.recall)}. Precision, which was ${percent(opening.precision)}…`)}
            options={[tr("monte aussi", "rises too"), tr("ne bouge presque pas", "hardly moves"), tr("baisse", "falls")]}
            right={rightPrecision}
            onAnswer={() => { guess("price"); setThreshold(0.15); }}
            why={tr(`Elle tombe à ${percent(low.precision)} : on refuse ${low.fp} bons clients à tort, contre ${opening.fp}. Chaque défaut de plus attrapé se paie de refus injustifiés.`, `It falls to ${percent(low.precision)}: ${low.fp} good clients are wrongly refused, against ${opening.fp}. Each extra default caught is paid for with unjustified refusals.`)} />
          <Do>{thresholdSlider}</Do>
          <See>{tr(`Au seuil ${num(threshold, 2)} : rappel ${percent(here.recall)}, précision ${here.tp + here.fp ? percent(here.precision) : UNDEFINED}, ${here.fp} bons clients refusés à tort.`, `At threshold ${num(threshold, 2)}: recall ${percent(here.recall)}, precision ${here.tp + here.fp ? percent(here.precision) : UNDEFINED}, ${here.fp} good clients wrongly refused.`)}</See>
        </Step>

        <Step title={tr("Un seul chiffre : le F1", "A single figure: the F1")}
          keep={guessed.f1 ? tr("le F1 est la moyenne harmonique de la précision et du rappel : il reste tiré vers la plus faible des deux, là où la moyenne simple se laisse flatter.", "the F1 is the harmonic mean of precision and recall: it stays pulled toward the weaker of the two, where the simple mean lets itself be flattered.") : undefined}>
          <p>{tr("Pour comparer des seuils ou des modèles, on voudrait un seul chiffre. La moyenne de la précision et du rappel semble naturelle.", "To compare thresholds or models, you would like a single figure. The mean of precision and recall seems natural.")}</p>
          <Quiz question={tr(`Le modèle refuse presque tout le monde (seuil 0,02) : rappel ${percent(everyone.recall)}, précision ${percent(everyone.precision)}, soit ${percent(everyone.mean)} en moyenne simple. Son F1 sera…`, `The model refuses almost everyone (threshold 0.02): recall ${percent(everyone.recall)}, precision ${percent(everyone.precision)}, which is ${percent(everyone.mean)} as a simple mean. Its F1 will be…`)}
            options={[tr("à peu près la moyenne simple", "about the simple mean"), tr("bien plus bas que la moyenne simple", "far lower than the simple mean"), tr("plus haut que la moyenne simple", "higher than the simple mean")]}
            right={rightMean}
            onAnswer={() => { guess("f1"); setThreshold(0.02); }}
            why={tr(`${num(everyone.f1, 3)} : la moyenne harmonique suit la plus faible des deux, ici la précision. Au meilleur seuil (${num(best.threshold, 2)}), le F1 atteint ${num(best.f1, 3)}.`, `${num(everyone.f1, 3)}: the harmonic mean follows the weaker of the two, here precision. At the best threshold (${num(best.threshold, 2)}), the F1 reaches ${num(best.f1, 3)}.`)} />
          <Do>
            {thresholdSlider}
            <div className="control-block row">
              <button type="button" className="btn small" onClick={() => setThreshold(Math.floor(best.threshold * 100) / 100)}>{tr("Aller au meilleur F1", "Go to the best F1")}</button>
            </div>
          </Do>
          <See>{tr(`Au seuil ${num(threshold, 2)} : précision ${precision}, rappel ${percent(here.recall)}, moyenne simple ${flagged ? percent(mean) : UNDEFINED}, F1 ${num(score, 3)}.`, `At threshold ${num(threshold, 2)}: precision ${precision}, recall ${percent(here.recall)}, simple mean ${flagged ? percent(mean) : UNDEFINED}, F1 ${num(score, 3)}.`)}</See>
        </Step>

        <Step title={tr("Quand les défauts sont rares", "When defaults are rare")}
          keep={guessed.rare ? tr("la précision dépend de la part des défauts, pas le rappel : mesurez-la sur un test à la proportion réelle, jamais sur un test rééquilibré.", "precision depends on the share of defaults, recall does not: measure it on a test with the real proportion, never on a rebalanced one.") : undefined}>
          <p>{tr(`Le modèle ne change pas, ni le seuil ${num(TEST_THRESHOLD, 1)}. Seule change la part des défauts dans les clients testés : ${percent(POPULATION.rate)} ici, ${percentOf(PORTFOLIO, 0)} dans un portefeuille réel.`, `The model does not change, nor does the threshold ${num(TEST_THRESHOLD, 1)}. Only the share of defaults among the clients tested changes: ${percent(POPULATION.rate)} here, ${percentOf(PORTFOLIO, 0)} in a real portfolio.`)}</p>
          <Quiz question={tr(`Avec ${percent(POPULATION.rate)} de défauts, la précision est de ${percent(usual.precision)} et le rappel de ${percent(usual.recall)}. Avec ${percentOf(PORTFOLIO, 0)} de défauts, la précision sera…`, `With ${percent(POPULATION.rate)} defaults, precision is ${percent(usual.precision)} and recall ${percent(usual.recall)}. With ${percentOf(PORTFOLIO, 0)} defaults, precision will be…`)}
            options={[tr("à peu près la même", "about the same"), tr("environ divisée par deux", "about halved"), tr("divisée par plus de trois", "divided by more than three")]}
            right={rightRare}
            onAnswer={() => { guess("rare"); setShare(PORTFOLIO); setThreshold(TEST_THRESHOLD); }}
            why={tr(`${percent(rare.precision)} : sur 100 clients refusés, seuls ${num(rare.precision * 100, 0)} font défaut. Le rappel, lui, ne bouge presque pas (${percent(rare.recall)}).`, `${percent(rare.precision)}: out of 100 clients refused, only ${num(rare.precision * 100, 0)} default. Recall barely moves (${percent(rare.recall)}).`)} />
          <Do>
            <Slider question={SHARE_Q} value={share} output={percent(share)} min={0.01} max={0.5} step={0.01} ends={SHARE_ENDS} onChange={setShare} />
            {thresholdSlider}
          </Do>
          <See>{tr(`Avec ${percent(defaults)} de défauts, au seuil ${num(threshold, 2)} : précision ${precision}, rappel ${percent(at.recall)}, F1 ${num(score, 3)} (meilleur possible : ${num(best.f1, 3)}).`, `With ${percent(defaults)} defaults, at threshold ${num(threshold, 2)}: precision ${precision}, recall ${percent(at.recall)}, F1 ${num(score, 3)} (best possible: ${num(best.f1, 3)}).`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr(`Le réseau du cours refuse ${COURSE_MATRIX.tp + COURSE_MATRIX.fp} clients sur 9 000 : ${COURSE_MATRIX.tp} défauts détectés, ${COURSE_MATRIX.fn} manqués. Sa précision est de ${percent(course.precision)}. Où est son point faible ?`, `The course’s network refuses ${COURSE_MATRIX.tp + COURSE_MATRIX.fp} clients out of 9,000: ${COURSE_MATRIX.tp} defaults detected, ${COURSE_MATRIX.fn} missed. Its precision is ${percent(course.precision)}. Where is its weak point?`),
          options: [tr("La précision", "Precision"), tr("Le rappel", "Recall")], right: 1,
          why: tr(`Son rappel est de ${percent(course.recall)} : deux défauts sur trois passent. Son F1 vaut ${num(f1FromCells(COURSE_MATRIX), 3)}, tiré vers le rappel, alors que l’exactitude affiche ${percent(course.accuracy)}.`, `Its recall is ${percent(course.recall)}: two defaults out of three slip through. Its F1 is ${num(f1FromCells(COURSE_MATRIX), 3)}, pulled toward recall, whereas accuracy shows ${percent(course.accuracy)}.`),
        },
        {
          question: tr(`On mesure la précision au seuil ${num(TEST_THRESHOLD, 1)} sur un test rééquilibré, un défaut sur deux : ${percent(rebalanced.precision)}. En portefeuille, à ${percentOf(PORTFOLIO, 0)} de défauts, sera-ce pareil ?`, `Precision is measured at threshold ${num(TEST_THRESHOLD, 1)} on a rebalanced test, one default in two: ${percent(rebalanced.precision)}. In a portfolio at ${percentOf(PORTFOLIO, 0)} defaults, will it be the same?`),
          options: [tr("Oui : c’est le même modèle", "Yes: it is the same model"), tr("Non : elle s’effondre", "No: it collapses")], right: 1,
          why: tr(`Elle tombe à ${percent(rare.precision)}. Le rappel, lui, reste proche (${percent(rebalanced.recall)} contre ${percent(rare.recall)}) : seule la précision dépend de la part des défauts.`, `It falls to ${percent(rare.precision)}. Recall stays close (${percent(rebalanced.recall)} against ${percent(rare.recall)}): only precision depends on the share of defaults.`),
        },
        {
          question: tr("On ajoute 1 000 bons clients faciles au test, tous acceptés à raison. Que devient le F1 ?", "1,000 easy good clients are added to the test, all rightly accepted. What happens to the F1?"),
          options: [tr("Il monte : il y a plus de bonnes réponses", "It rises: there are more right answers"), tr("Il ne bouge pas : il ignore les vrais négatifs", "It does not move: it ignores the true negatives")], right: 1,
          why: tr(`Il reste à ${num(f1FromCells(padded), 3)}, comme avant (${num(f1FromCells(usual), 3)}). L’exactitude, elle, passe de ${percent(usual.accuracy)} à ${percent(rates(padded).accuracy)}.`, `It stays at ${num(f1FromCells(padded), 3)}, as before (${num(f1FromCells(usual), 3)}). Accuracy goes from ${percent(usual.accuracy)} to ${percent(rates(padded).accuracy)}.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Précision : parmi les clients refusés, la part qui fait vraiment défaut. Rappel : parmi les défauts, la part détectée.", "Precision: among the clients refused, the share that really default. Recall: among the defaults, the share detected.")}</li>
          <li>{tr("Baisser le seuil augmente le rappel, et fait en général baisser la précision.", "Lowering the threshold raises the recall, and usually lowers the precision.")}</li>
          <li>{tr("Le F1 est la moyenne harmonique des deux : il reste tiré vers la plus faible, et ignore les vrais négatifs.", "The F1 is the harmonic mean of the two: it stays pulled toward the weaker one, and ignores the true negatives.")}</li>
          <li>{tr("La précision dépend de la part des défauts, pas le rappel ni le taux de faux positifs : mesurez-la sur un test à la proportion réelle.", "The precision depends on the share of defaults, the recall and the false positive rate do not: measure it on a test with the real proportion.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("Les formules en direct, le calcul à la main, la règle de Bayes et l’exemple du cours", "The formulas live, the calculation by hand, Bayes’ rule and the course example")}</summary>
          <Deeper sample={sample} threshold={threshold} />
        </details>
      </div>
    </>
  );
}

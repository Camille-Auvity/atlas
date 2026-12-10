import { useMemo, useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { RatesChart } from "../../components/lab/logitCharts";
import { MAX_STEPS, SAMPLE } from "../../lib/challenges/logistic";
import { confusion, linearProbability, logLikelihood, newtonPath, probability, rareSample, recessionSample, separableSample } from "../../lib/demos/logit";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { Deeper } from "./Deeper";
import { CURVE_OPTIONS, CURVE_Q, FLAT, likelihood, percent, THRESHOLD_Q } from "./settings";
import { Curve } from "./views";
import { dmath } from "../../lib/dmath";

const OBS = recessionSample(SAMPLE.seed, SAMPLE.n);
const PATH = newtonPath(OBS, FLAT, MAX_STEPS);
const FITTED = PATH[PATH.length - 1];
const LINE = linearProbability(OBS);
const RARE = rareSample(SAMPLE.seed, SAMPLE.n);
const RARE_FIT = newtonPath(RARE, FLAT, MAX_STEPS).at(-1)!;
const SEPARABLE = separableSample(3, 40);
const MOST = PATH.length - 1;
const odds = (p: number) => p / (1 - p);

/** The lesson of logistic regression: a probability not a line, the search for the curve, the odds, the alert threshold. */
export function LogisticLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [curve, setCurve] = useState(false);
  const [iteration, setIteration] = useState(0);
  const [spread, setSpread] = useState(0);
  const [threshold, setThreshold] = useState(0.5);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated months, not written down.
  const share = LINE.outside / OBS.length;
  const rightLine = LINE.outside === 0 ? 0 : share < 0.1 ? 1 : 2;

  const iterations = PATH.length - 1;
  const rightSearch = iterations <= 1 ? 0 : iterations < 10 ? 1 : 2;

  const factor = dmath.exp(FITTED.b1);

  const events = RARE.filter((o) => o.y === 1).length;
  const atHalf = confusion(RARE, RARE_FIT, 0.5);
  const atTenth = confusion(RARE, RARE_FIT, 0.1);
  const caughtHalf = atHalf.caught / events;
  const rightRare = caughtHalf >= 0.75 ? 0 : caughtHalf >= 0.25 ? 1 : 2;

  const model = PATH[iteration];
  const there = probability(FITTED, spread);
  const above = probability(FITTED, spread + 1);
  const at = confusion(RARE, RARE_FIT, threshold);
  const separable10 = useMemo(() => newtonPath(SEPARABLE, FLAT, 10).at(-1)!, []);
  const separable25 = useMemo(() => newtonPath(SEPARABLE, FLAT, MAX_STEPS).at(-1)!, []);

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("mois hors de [0 ; 1] pour la droite", "months outside [0, 1] for the line")} <b>{curve ? 0 : LINE.outside}</b></span>
          <span>{tr("probabilité la plus basse", "lowest probability")} <b>{curve ? num(Math.min(...OBS.map((o) => probability(FITTED, o.s)))) : num(LINE.lowest)}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("log-vraisemblance", "log-likelihood")} <b>{likelihood(logLikelihood(OBS, model))}</b></span>
          <span>{tr("maximum atteignable", "best attainable")} <b>{likelihood(logLikelihood(OBS, FITTED))}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr(`probabilité à ${num(spread, 1)}`, `probability at ${num(spread, 1)}`)} <b>{percent(there)}</b></span>
          <span>{tr(`probabilité à ${num(spread + 1, 1)}`, `probability at ${num(spread + 1, 1)}`)} <b>{percent(above)}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr("récessions détectées", "recessions caught")} <b>{at.caught} / {events}</b></span>
        <span>{tr("exactitude", "accuracy")} <b>{percent(at.accuracy)}</b></span>
        <span>{tr("sans jamais alerter", "never alerting")} <b>{percent(at.baseline)}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <Curve obs={OBS} model={FITTED} threshold={0.5} truth={false} straight={curve ? null : LINE} handlers={{}} />}
      {active === 1 && <Curve obs={OBS} model={model} threshold={0.5} truth={false} straight={null} handlers={{}} />}
      {active === 2 && <Curve obs={OBS} model={FITTED} threshold={0.5} truth={false} straight={null} handlers={{}} />}
      {active >= 3 && <RatesChart obs={RARE} model={RARE_FIT} threshold={threshold} onSelect={setThreshold} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Une probabilité, pas une droite", "A probability, not a line")}
          keep={guessed.line ? tr("une probabilité reste entre 0 et 1 : on la modélise par une courbe en S, pas par une droite tracée sur des 0 et des 1.", "a probability stays between 0 and 1: it is modeled by an S-curve, not by a line drawn through 0s and 1s.") : undefined}>
          <p>{tr(`${OBS.length} mois simulés, chacun avec l’écart de taux de l’époque et une issue : récession (1) ou non (0). On veut la probabilité d’une récession.`, `${OBS.length} simulated months, each with the rate spread of the time and an outcome: recession (1) or not (0). We want the probability of a recession.`)}</p>
          <Quiz question={tr(`On trace la droite des moindres carrés à travers les 0 et les 1. Pour combien de mois sur ${OBS.length} annonce-t-elle une probabilité hors de [0 ; 1] ?`, `The least-squares line is drawn through the 0s and 1s. For how many months out of ${OBS.length} does it announce a probability outside [0, 1]?`)}
            options={[tr("aucun", "none"), tr("quelques-uns, moins d’un sur dix", "a few, fewer than one in ten"), tr("plus d’un sur dix", "more than one in ten")]}
            right={rightLine}
            onAnswer={() => { guess("line"); setCurve(true); }}
            why={tr(`${LINE.outside} mois sur ${OBS.length}, jusqu’à ${num(LINE.lowest)} : une probabilité négative. La courbe en S, elle, reste toujours entre 0 et 1.`, `${LINE.outside} months out of ${OBS.length}, down to ${num(LINE.lowest)}: a negative probability. The S-curve always stays between 0 and 1.`)} />
          <Do>
            <Choice question={CURVE_Q} value={curve} options={CURVE_OPTIONS} onChange={setCurve} />
          </Do>
          <See>{curve
            ? tr(`Avec la courbe en S, aucune probabilité ne sort de [0 ; 1] : elle s’aplatit vers 0 pour les écarts de taux élevés.`, `With the S-curve, no probability leaves [0, 1]: it flattens towards 0 for high rate spreads.`)
            : tr(`La droite sort de [0 ; 1] pour ${LINE.outside} mois sur ${OBS.length} et descend jusqu’à ${num(LINE.lowest)}.`, `The line leaves [0, 1] for ${LINE.outside} months out of ${OBS.length} and goes down to ${num(LINE.lowest)}.`)}</See>
        </Step>

        <Step title={tr("Chercher la bonne courbe", "Searching for the right curve")}
          keep={guessed.search ? tr("il n’y a pas de formule exacte : le maximum de vraisemblance se cherche par itérations, en quelques pas, de plus en plus petits.", "there is no exact formula: maximum likelihood is searched for by iterations, in a few steps, smaller and smaller.") : undefined}>
          <p>{tr("On part d’une courbe plate, qui annonce partout la même probabilité, puis on la corrige à chaque itération pour que les issues observées deviennent plus vraisemblables.", "We start from a flat curve, which announces the same probability everywhere, then correct it at each iteration so that the observed outcomes become more likely.")}</p>
          <Quiz question={tr("En partant de la courbe plate, combien d’itérations de Newton faut-il pour que les coefficients ne bougent plus ?", "Starting from the flat curve, how many Newton iterations does it take for the coefficients to stop moving?")}
            options={[tr("une seule", "just one"), tr("quelques-unes, moins de dix", "a few, fewer than ten"), tr("plus de vingt", "more than twenty")]}
            right={rightSearch}
            onAnswer={() => { guess("search"); setIteration(iterations); }}
            why={tr(`${iterations} itérations : la log-vraisemblance passe de ${likelihood(logLikelihood(OBS, FLAT))} à ${likelihood(logLikelihood(OBS, FITTED))}, avec β₀ = ${num(FITTED.b0)} et β₁ = ${num(FITTED.b1)}.`, `${iterations} iterations: the log-likelihood goes from ${likelihood(logLikelihood(OBS, FLAT))} to ${likelihood(logLikelihood(OBS, FITTED))}, with β₀ = ${num(FITTED.b0)} and β₁ = ${num(FITTED.b1)}.`)} />
          <Do>
            <Slider question={tr("Après combien d’itérations ?", "After how many iterations?")} value={iteration} output={String(iteration)} min={0} max={MOST} step={1} ends={[tr("courbe plate", "flat curve"), tr("estimation", "estimate")]} onChange={setIteration} />
          </Do>
          <See>{tr(`Après ${iteration} itération${iteration > 1 ? "s" : ""} : β₀ = ${num(model.b0)}, β₁ = ${num(model.b1)}, log-vraisemblance ${likelihood(logLikelihood(OBS, model))}, pour un maximum de ${likelihood(logLikelihood(OBS, FITTED))}.`,
            `After ${iteration} iteration${iteration > 1 ? "s" : ""}: β₀ = ${num(model.b0)}, β₁ = ${num(model.b1)}, log-likelihood ${likelihood(logLikelihood(OBS, model))}, for a maximum of ${likelihood(logLikelihood(OBS, FITTED))}.`)}</See>
        </Step>

        <Step title={tr("Lire le coefficient : des cotes", "Reading the coefficient: odds")}
          keep={guessed.odds ? tr("β₁ s’ajoute sur l’échelle logit : c’est la cote p / (1 − p) qui est multipliée par e^β₁ à chaque point d’écart de taux, pas la probabilité qui bouge d’autant.", "β₁ adds on the logit scale: it is the odds p / (1 − p) that are multiplied by e^β₁ for each point of rate spread, not the probability that moves by as much.") : undefined}>
          <p>{tr(`La courbe estimée a β₁ = ${num(FITTED.b1)} : l’écart de taux est un signal de calme.`, `The estimated curve has β₁ = ${num(FITTED.b1)}: the rate spread is a signal of calm.`)}</p>
          <Quiz question={tr("Quand l’écart de taux augmente d’un point, la cote de récession p / (1 − p) est…", "When the rate spread rises by one point, the odds of recession p / (1 − p) are…")}
            options={[tr(`multipliée par environ ${num(factor, 1)}`, `multiplied by about ${num(factor, 1)}`), tr("multipliée par environ 0,9", "multiplied by about 0.9"), tr(`diminuée de ${num(Math.abs(FITTED.b1))}`, `reduced by ${num(Math.abs(FITTED.b1))}`)]}
            right={0}
            onAnswer={() => guess("odds")}
            why={tr(`Elle est multipliée par e^β₁ = ${num(factor)}, soit divisée par ${num(1 / factor, 1)}. À écart nul la probabilité est ${percent(probability(FITTED, 0))}, un point plus haut ${percent(probability(FITTED, 1))}.`, `It is multiplied by e^β₁ = ${num(factor)}, that is divided by ${num(1 / factor, 1)}. At zero spread the probability is ${percent(probability(FITTED, 0))}, one point higher ${percent(probability(FITTED, 1))}.`)} />
          <Do>
            <Slider question={tr("À quel écart de taux ?", "At which rate spread?")} value={spread} output={num(spread, 1)} min={-2} max={3} step={0.5} ends={["−2", "3"]} onChange={setSpread} />
          </Do>
          <See>{tr(`À ${num(spread, 1)} : probabilité ${percent(there)}, cote ${num(odds(there))}. Un point plus haut : ${percent(above)}, cote ${num(odds(above))}. Le rapport des cotes vaut ${num(odds(above) / odds(there))}, c’est e^β₁.`,
            `At ${num(spread, 1)}: probability ${percent(there)}, odds ${num(odds(there))}. One point higher: ${percent(above)}, odds ${num(odds(above))}. The odds ratio is ${num(odds(above) / odds(there))}, which is e^β₁.`)}</See>
        </Step>

        <Step title={tr("Choisir le seuil d’alerte", "Choosing the alert threshold")}
          keep={guessed.rare ? tr("avec un événement rare, l’exactitude ne dit presque rien : comparez-la à « ne jamais alerter », puis choisissez le seuil selon le coût de chaque erreur.", "with a rare event, accuracy says almost nothing: compare it with “never alert”, then choose the threshold according to the cost of each error.") : undefined}>
          <p>{tr(`Le modèle donne une probabilité ; il faut décider à partir de laquelle alerter. Ici, ${RARE.length} mois dont seulement ${events} de récession.`, `The model gives a probability; you must decide at which to alert. Here, ${RARE.length} months of which only ${events} are recessions.`)}</p>
          <Quiz question={tr(`Au seuil 0,5, le modèle affiche ${percent(atHalf.accuracy)} d’exactitude. Sur les ${events} récessions, il en détecte…`, `At threshold 0.5, the model shows ${percent(atHalf.accuracy)} accuracy. Of the ${events} recessions, it catches…`)}
            options={[tr("presque toutes", "almost all"), tr("environ la moitié", "about half"), tr("presque aucune", "almost none")]}
            right={rightRare}
            onAnswer={() => { guess("rare"); setThreshold(0.1); }}
            why={tr(`${atHalf.caught} sur ${events}. Répondre « jamais de récession » obtient ${percent(atHalf.baseline)}. Au seuil 0,1 : ${atTenth.caught} récessions sur ${events} détectées, au prix de ${atTenth.falseAlarms} fausses alertes et de ${percent(atTenth.accuracy)} d’exactitude.`,
              `${atHalf.caught} out of ${events}. Answering “never a recession” scores ${percent(atHalf.baseline)}. At threshold 0.1: ${atTenth.caught} of ${events} recessions caught, at the price of ${atTenth.falseAlarms} false alarms and ${percent(atTenth.accuracy)} accuracy.`)} />
          <Do>
            <Slider question={THRESHOLD_Q} value={threshold} output={num(threshold, 2)} min={0.02} max={0.98} step={0.01} ends={[tr("alerter souvent", "alert often"), tr("rarement", "rarely")]} onChange={setThreshold} />
          </Do>
          <See>{tr(`Au seuil ${num(threshold, 2)} : ${at.caught} récession${at.caught > 1 ? "s" : ""} détectée${at.caught > 1 ? "s" : ""} sur ${events}, ${at.falseAlarms} fausse${at.falseAlarms > 1 ? "s" : ""} alerte${at.falseAlarms > 1 ? "s" : ""}, exactitude ${percent(at.accuracy)} contre ${percent(at.baseline)} sans jamais alerter.`,
            `At threshold ${num(threshold, 2)}: ${at.caught} of ${events} recessions caught, ${at.falseAlarms} false alarm${at.falseAlarms === 1 ? "" : "s"}, accuracy ${percent(at.accuracy)} against ${percent(at.baseline)} never alerting.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Un seul écart de taux sépare exactement les mois de récession des autres. Que fait la recherche du maximum de vraisemblance ?", "A single rate spread separates the recession months from the others exactly. What does the search for the maximum likelihood do?"),
          options: [tr("Elle converge en quelques itérations", "It converges in a few iterations"), tr("Elle ne s’arrête pas : β₁ grandit à chaque itération", "It never stops: β₁ grows at every iteration")], right: 1,
          why: tr(`Après 10 itérations β₁ vaut ${num(separable10.b1, 1)}, après ${MAX_STEPS} il vaut ${num(separable25.b1, 1)}. Une pénalité sur la pente, comme en ridge, donne une estimation finie.`, `After 10 iterations β₁ is ${num(separable10.b1, 1)}, after ${MAX_STEPS} it is ${num(separable25.b1, 1)}. A penalty on the slope, as in ridge, gives a finite estimate.`),
        },
        {
          question: tr(`Le modèle de la leçon a β₁ = ${num(FITTED.b1)}. Quand l’écart de taux monte d’un point, la probabilité de récession…`, `The lesson’s model has β₁ = ${num(FITTED.b1)}. When the rate spread rises by one point, the probability of recession…`),
          options: [tr(`baisse de ${num(Math.abs(FITTED.b1))} point de pourcentage`, `drops by ${num(Math.abs(FITTED.b1))} percentage points`), tr("baisse, mais de combien dépend de l’écart de départ", "drops, but by how much depends on the starting spread")], right: 1,
          why: tr(`À écart nul elle passe de ${percent(probability(FITTED, 0))} à ${percent(probability(FITTED, 1))}, à écart 2 de ${percent(probability(FITTED, 2))} à ${percent(probability(FITTED, 3))} : la cote est divisée par ${num(1 / factor, 1)} à chaque fois, la probabilité ne baisse pas d’autant.`, `At zero spread it goes from ${percent(probability(FITTED, 0))} to ${percent(probability(FITTED, 1))}, at spread 2 from ${percent(probability(FITTED, 2))} to ${percent(probability(FITTED, 3))}: the odds are divided by ${num(1 / factor, 1)} each time, the probability does not drop by as much.`),
        },
        {
          question: tr(`Sur des mois où la récession est rare, un modèle affiche ${percent(atHalf.accuracy)} d’exactitude. Est-il bon ?`, `On months where recession is rare, a model shows ${percent(atHalf.accuracy)} accuracy. Is it good?`),
          options: [tr("Oui : plus de 90 %", "Yes: more than 90%"), tr("On ne sait pas : « jamais de récession » fait aussi bien", "We cannot tell: “never a recession” does as well")], right: 1,
          why: tr(`Ne jamais alerter obtient ${percent(atHalf.baseline)}. Ce modèle, au seuil 0,5, ne détecte aucune des ${events} récessions : il faut regarder les récessions détectées, pas seulement l’exactitude.`, `Never alerting scores ${percent(atHalf.baseline)}. This model, at threshold 0.5, catches none of the ${events} recessions: look at the recessions caught, not only accuracy.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("On modélise la probabilité que la cible vaille 1 par une courbe en S, toujours entre 0 et 1.", "We model the probability that the target is 1 with an S-curve, always between 0 and 1.")}</li>
          <li>{tr("Pas de formule exacte : les coefficients maximisent la vraisemblance, par itérations de Newton.", "There is no exact formula: the coefficients maximize the likelihood, through Newton iterations.")}</li>
          <li>{tr("e^β₁ est le rapport des cotes : de combien la cote p / (1 − p) est multipliée par point d’écart de taux.", "e^β₁ is the odds ratio: by how much the odds p / (1 − p) are multiplied per point of rate spread.")}</li>
          <li>{tr("Avec un événement rare, l’exactitude ne dit rien : comparez-la à « ne jamais alerter », puis choisissez le seuil selon le coût de chaque erreur.", "With a rare event, accuracy tells you nothing: compare it with “never alert”, then choose the threshold according to the cost of each error.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots, la formule en direct, et le calcul refait à la main", "The idea in words, the formula live, and the calculation redone by hand")}</summary>
          <Deeper obs={OBS} model={model} />
        </details>
      </div>
    </>
  );
}

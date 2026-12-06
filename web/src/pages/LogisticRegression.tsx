import { useMemo, useRef, useState, type JSX, type MouseEvent, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { ResultCard } from "../components/lab/ResultCard";
import { LogitChart, RatesChart } from "../components/lab/logitCharts";
import { dataProbability, dataSpread, nearestObs } from "../components/lab/logitView";
import { PlayBar } from "../components/lab/PlayBar";
import type { SvgHandlers } from "../components/lab/Plot";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, MUTED, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { LOGIT_CHALLENGES, logitRun, MAX_STEPS, SAMPLE, type LogitChallenge, type LogitKnobs } from "../lib/challenges/logistic";
import { confusion, contribution, COURSE, linearProbability, logLikelihood, newtonPath, probability, recessionSample, SPREAD, type Logit, type Obs } from "../lib/demos/logit";
import { num, percentOf } from "../lib/format";
import { tr } from "../lib/i18n";
import { alertReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const FLAT: Logit = { b0: 0, b1: 0 };
const END = Number.MAX_SAFE_INTEGER;
const PARTS = [{ id: "curve", name: tr("La courbe en S", "The S-curve") }, { id: "threshold", name: tr("Le seuil d’alerte", "The alert threshold") }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  curve: tr("Glissez β₀ et β₁, ou appuyez sur Lecture pour voir le maximum de vraisemblance trouver la courbe.", "Drag β₀ and β₁, or press Play to watch maximum likelihood find the curve."),
  threshold: tr("Le modèle donne une probabilité ; à vous de choisir à partir de laquelle sonner l’alerte.", "The model gives a probability; you choose the one at which to sound the alert."),
};

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const percent = percentOf;
/** A log-likelihood close to zero keeps enough decimals to be seen moving. */
const likelihood = (v: number) => (v > -0.00005 ? tr("0,0000", "0.0000") : num(v, v > -1 ? 4 : 2));
const observation = (x: number, y: number): Obs => ({ s: clamp(dataSpread(x), SPREAD.min, SPREAD.max), y: dataProbability(y) > 0.5 ? 1 : 0 });

/** The S-shaped chart with its legend. */
function Curve({ obs, model, threshold, truth, straight, handlers }: {
  obs: Obs[]; model: Logit; threshold: number; truth: boolean; straight: { a: number; b: number } | null; handlers: SvgHandlers;
}): JSX.Element {
  return (
    <>
      <LogitChart obs={obs} model={model} threshold={threshold} truth={truth ? COURSE : null} straight={straight} handlers={handlers} />
      <div className="legend">
        <span><i style={{ background: CORAL }} /><b>{tr("probabilité estimée", "estimated probability")}</b></span>
        {truth && <span><i style={{ background: MINT }} /><b>{tr("modèle du cours, qui a généré les données", "course model, which generated the data")}</b></span>}
        {straight && <span><i style={{ background: SKY }} /><b>{tr("droite des moindres carrés", "least-squares line")}</b></span>}
        <span><i style={{ background: AMBER }} /><b>{tr("récession (losanges)", "recession (diamonds)")}</b></span>
        <span><i style={{ background: SKY }} /><b>{tr("pas de récession (ronds)", "no recession (circles)")}</b></span>
        <span><i style={{ background: TEXT }} /><b>{tr("cerclé d’encre : mal classé", "ringed in ink: misclassified")}</b></span>
      </div>
    </>
  );
}

/** The chart of a challenge: its months, the curve the search reaches, and the line on trial. */
function Challenged({ challenge, knobs }: { challenge: LogitChallenge; knobs: LogitKnobs }): JSX.Element {
  const run = logitRun(challenge.id, knobs);
  return <Curve obs={run.obs} model={run.model} threshold={knobs.threshold} truth={run.truth} straight={run.straight} handlers={{}} />;
}

export default function LogisticRegression(): JSX.Element {
  useDocumentTitle(tr("Atlas — Régression logistique", "Atlas — Logistic regression"));

  const [data, setData] = useState(() => ({ seed: SAMPLE.seed, obs: recessionSample(SAMPLE.seed, SAMPLE.n) }));
  const [part, setPart] = useState<Part>("curve");
  const [start, setStart] = useState(FLAT);
  const [threshold, setThreshold] = useState(0.5);
  const [straight, setStraight] = useState(false);
  const [broken, setBroken] = useState(() => untouched(LOGIT_CHALLENGES));
  const drag = useRef<number | null>(null);
  const { obs } = data;

  const path = useMemo(() => newtonPath(obs, start, MAX_STEPS), [obs, start]);
  const stepper = useStepper(END, path.length, 600);
  const model = path[stepper.step - 1];
  const fitted = useMemo(() => {
    const steps = newtonPath(obs, FLAT, MAX_STEPS);
    return steps[steps.length - 1];
  }, [obs]);
  const result = confusion(obs, model, threshold);
  const line = linearProbability(obs);

  /** Starts again from the flat curve, shown at its final estimate. */
  const settle = () => {
    setStart(FLAT);
    stepper.end();
  };
  const reset = () => {
    stepper.stop();
    setData({ seed: SAMPLE.seed, obs: recessionSample(SAMPLE.seed, SAMPLE.n) });
    setThreshold(0.5);
    setStraight(false);
    settle();
  };
  const choose = (next: Logit) => {
    stepper.stop();
    setStart(next);
    stepper.go(1);
  };
  const open = (next: Part) => {
    stepper.stop();
    setPart(next);
  };

  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      stepper.stop();
      const index = nearestObs(obs, ...svgPoint(event.currentTarget, event));
      if (index < 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = index;
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      const index = drag.current;
      if (index === null) return;
      const to = observation(...svgPoint(event.currentTarget, event));
      setData((d) => ({ ...d, obs: d.obs.map((o, i) => (i === index ? to : o)) }));
    },
    onPointerUp: () => {
      drag.current = null;
    },
    onDoubleClick: (event: MouseEvent<SVGSVGElement>) => {
      stepper.stop();
      const [x, y] = svgPoint(event.currentTarget, event);
      const index = nearestObs(obs, x, y);
      setData((d) => {
        if (index >= 0) return d.obs.length > 6 ? { ...d, obs: d.obs.filter((_, i) => i !== index) } : d;
        return { ...d, obs: [...d.obs, observation(x, y)] };
      });
    },
  };

  const rows = obs.slice(0, 5);

  return (
    <ThreeMoments to="/regression-logistique" title={tr("Régression logistique", "Logistic regression")}
      lead={tr("La courbe des taux annonce-t-elle une récession ? Faites glisser la courbe en S, laissez le maximum de vraisemblance l'ajuster, puis décidez à partir de quelle probabilité sonner l'alerte.",
        "Does the yield curve announce a recession? Drag the S-curve, let maximum likelihood fit it, then decide at what probability to sound the alert.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toBreak} ask={ASK[part]}
          result={
            <ResultCard headline={[tr("Exactitude", "Accuracy"), percent(result.accuracy)]} reading={alertReading(result)}
              figures={[
                [tr("Sans jamais alerter", "Without ever alerting"), percent(result.baseline)],
                [tr("Fausses alertes", "False alarms"), percent(result.falsePositiveRate)],
                [tr("Récessions manquées", "Missed recessions"), percent(result.falseNegativeRate)],
                [tr("Log-vraisemblance", "Log-likelihood"), likelihood(logLikelihood(obs, model)), "test"],
                [tr("Maximum atteignable", "Best attainable"), likelihood(logLikelihood(obs, fitted)), "train"],
              ]} />
          }
          controls={part === "curve" ? (
            <>
              <Slider question={tr("Combien d’alertes en général (β₀) ?", "How many alerts in general (β₀)?")} value={clamp(model.b0, -6, 6)} output={num(model.b0, 2)} min={-6} max={6} step={0.05}
                ends={[tr("peu d'alertes", "few alerts"), tr("beaucoup", "many")]} onChange={(b0) => choose({ ...model, b0 })} />
              <Slider question={tr("Quelle raideur pour le S (β₁) ?", "How steep should the S be (β₁)?")} value={clamp(model.b1, -6, 6)} output={num(model.b1, 2)} min={-6} max={6} step={0.05}
                ends={[tr("S descendant", "falling S"), tr("S montant", "rising S")]} onChange={(b1) => choose({ ...model, b1 })} />
              <div className="control-block row">
                <button type="button" className="btn small" onClick={() => { stepper.stop(); stepper.end(); }}>{tr("Aller à l'estimation", "Go to the estimate")}</button>
              </div>
              <details className="more">
                <summary>{tr("Un autre réglage", "Another setting")}</summary>
                <div className="control-block row">
                  <button type="button" className="btn small" aria-pressed={straight} onClick={() => setStraight((v) => !v)}>{straight ? tr("Cacher la droite", "Hide the line") : tr("Comparer à une droite", "Compare with a line")}</button>
                  <button type="button" className="btn small" onClick={() => { stepper.stop(); setData({ seed: data.seed + 1, obs: recessionSample(data.seed + 1, SAMPLE.n) }); settle(); }}>{tr("Nouveau tirage", "New draw")}</button>
                </div>
              </details>
            </>
          ) : (
            <Slider question={tr("À partir de quelle probabilité alerter ?", "At what probability to alert?")} value={threshold} output={num(threshold, 2)} min={0.02} max={0.98} step={0.01}
              ends={[tr("alerter souvent", "alert often"), tr("rarement", "rarely")]} onChange={setThreshold} />
          )}>
          {part === "curve" ? (
            <>
              <p className="hint">{tr("Glissez un mois, y compris de bas en haut pour changer son issue. Double-clic pour en ajouter.", "Drag a month, including from bottom to top to change its outcome. Double-click to add one.")}</p>
              <Curve obs={obs} model={model} threshold={threshold} truth straight={straight ? line : null} handlers={handlers} />
              <PlayBar playing={stepper.running} onToggle={stepper.toggle} onBack={() => stepper.go(stepper.step - 1)}
                onForward={() => stepper.go(stepper.step + 1)} onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
                label={tr(`itération ${stepper.step - 1} / ${path.length - 1}`, `iteration ${stepper.step - 1} / ${path.length - 1}`)} />
              <p className="muted small-text">{tr("Il n'y a pas de formule exacte : la lecture rejoue la recherche du maximum de vraisemblance, une itération de Newton à la fois.", "There is no exact formula: playback replays the search for the maximum likelihood, one Newton iteration at a time.")}</p>
            </>
          ) : (
            <>
              <p className="hint">{tr("Cliquez pour choisir le seuil.", "Click to choose the threshold.")}</p>
              <RatesChart obs={obs} model={model} threshold={threshold} onSelect={setThreshold} />
              <div className="legend">
                <span><i style={{ background: SKY }} /><b>{tr("fausses alertes, en % des mois calmes", "false alarms, in % of quiet months")}</b></span>
                <span><i style={{ background: AMBER }} /><b>{tr("récessions manquées, en % des récessions", "missed recessions, in % of recessions")}</b></span>
                <span><i style={{ background: MINT }} /><b>{tr("exactitude", "accuracy")}</b></span>
                <span><i style={{ background: MUTED }} /><b>{tr("exactitude sans jamais alerter (pointillés)", "accuracy without ever alerting (dotted)")}</b></span>
              </div>
              <h3>{tr("Les décisions au seuil ", "The decisions at threshold ")}{num(threshold, 2)}</h3>
              <div className="panel hand">
                <table aria-label={tr("Matrice de confusion", "Confusion matrix")}>
                  <thead><tr><td /><th scope="col">{tr("alerte", "alert")}</th><th scope="col">{tr("pas d'alerte", "no alert")}</th></tr></thead>
                  <tbody>
                    <tr><th scope="row">{tr("récession", "recession")}</th><td>{result.caught} {tr("détectées", "caught")}</td><td>{result.missed} {tr("manquées", "missed")}</td></tr>
                    <tr><th scope="row">{tr("pas de récession", "no recession")}</th><td>{result.falseAlarms} {tr("fausses alertes", "false alarms")}</td><td>{result.quiet} {tr("calmes confirmés", "quiet confirmed")}</td></tr>
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={LOGIT_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("curve") && (
                <Choice question={tr("Quel modèle pour la probabilité ?", "Which model for the probability?")} value={knobs.curve} options={[[false, tr("une droite", "a line")], [true, tr("la courbe en S", "the S-curve")]]} onChange={(curve) => set({ curve })} />
              )}
              {challenge.offers.includes("lambda") && (
                <Slider question={tr("Quelle pénalité sur la pente (λ) ?", "What penalty on the slope (λ)?")} value={knobs.lambda} output={num(knobs.lambda, 2)} min={0} max={2} step={0.05} ends={[tr("aucune", "none"), tr("forte", "strong")]} onChange={(lambda) => set({ lambda })} />
              )}
              {challenge.offers.includes("threshold") && (
                <Slider question={tr("À partir de quelle probabilité alerter ?", "At what probability to alert?")} value={knobs.threshold} output={num(knobs.threshold, 2)} min={0.02} max={0.98} step={0.01} ends={[tr("alerter souvent", "alert often"), tr("rarement", "rarely")]} onChange={(threshold) => set({ threshold })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "On modélise la probabilité que la cible vaille 1 par une courbe en S, toujours entre 0 et 1.",
            "Pas de formule exacte : les coefficients maximisent la vraisemblance, par itérations de Newton.",
            "e^β₁ est le rapport des cotes : de combien la cote p / (1 − p) est multipliée par point d’écart de taux.",
            "Avec un événement rare, l’exactitude ne dit rien : comparez-la à « ne jamais alerter », puis choisissez le seuil selon le coût de chaque erreur.",
          ], [
            "We model the probability that the target is 1 with an S-curve, always between 0 and 1.",
            "There is no exact formula: the coefficients maximize the likelihood, through Newton iterations.",
            "e^β₁ is the odds ratio: by how much the odds p / (1 − p) are multiplied per point of rate spread.",
            "With a rare event, accuracy tells you nothing: compare it with “never alert”, then choose the threshold according to the cost of each error.",
          ])}
          source={<>{tr("Source : Introduction to Machine Learning, séance 2. Mois simulés à partir des coefficients du cours (β₀ = −1,08, β₁ = −1,05), ce ne sont pas les données NBER. Calculs en JavaScript dans votre navigateur.",
            "Source: Introduction to Machine Learning, session 2. Months simulated from the course coefficients (β₀ = −1.08, β₁ = −1.05); this is not the NBER data. Computed in JavaScript in your browser.")}{" "}
            <Link to="/regression">{tr("Voir aussi la première fiche de régression", "See also the first regression entry")}</Link></>}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("La cible vaut 0 ou 1. On modélise la probabilité qu'elle vaille 1 par une courbe en S, qui reste toujours entre 0 et 1. Les coefficients sont ceux qui rendent les issues observées les plus vraisemblables.",
              "The target is 0 or 1. We model the probability that it is 1 with an S-curve, which always stays between 0 and 1. The coefficients are those that make the observed outcomes the most likely.")}</p>
            <p>
              e<sup>β₁</sup>{tr(" est le rapport des cotes : quand l'écart de taux augmente d'un point, la cote p / (1 − p) est multipliée par e", " is the odds ratio: when the rate spread rises by one point, the odds p / (1 − p) are multiplied by e")}<sup>β₁</sup>
              {Math.abs(model.b1) > 12
                ? tr(". Ici β₁ s'emballe et ce rapport n'a plus de sens.", ". Here β₁ runs away and this ratio no longer means anything.")
                : tr(`, soit ${num(Math.exp(model.b1))} pour ce modèle.`, `, that is ${num(Math.exp(model.b1))} for this model.`)}
            </p>
            <p>{tr("Le modèle suppose des observations indépendantes, une relation linéaire sur l'échelle logit, aucune séparation parfaite et assez d'événements. Dans les données mensuelles du cours, 869 mois ne contiennent qu'une dizaine de récessions et les horizons de 12 mois se chevauchent : la précision réelle est bien plus faible que la taille de l'échantillon ne le suggère.",
              "The model assumes independent observations, a linear relationship on the logit scale, no perfect separation and enough events. In the course’s monthly data, 869 months contain only about ten recessions and the 12-month horizons overlap: the real precision is much lower than the sample size suggests.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>{tr("P(récession | s)", "P(recession | s)")} = 1 / (1 + e<sup>−(β₀ + β₁s)</sup>)</>} name={tr("probabilité à écart nul", "probability at zero spread")} value={percent(probability(model, 0), 0)} color={CORAL} />
              <span>,</span>
              <Term expr={<>ℓ = Σ [y log p + (1 − y) log(1 − p)]</>} name={tr("log-vraisemblance", "log-likelihood")} value={likelihood(logLikelihood(obs, model))} color={AMBER} />
            </div>
            <div className="panel hand">
              <table aria-label={tr("Probabilités selon l'écart de taux", "Probabilities by rate spread")}>
                <thead><tr><th scope="col">{tr("Écart de taux", "Rate spread")}</th><th scope="col">{tr("ce modèle", "this model")}</th><th scope="col">{tr("modèle du cours", "course model")}</th></tr></thead>
                <tbody>
                  {[2, 0, -1].map((s) => (
                    <tr key={s}><th scope="row">{s > 0 ? `+${s}` : num(s, 0)}</th><td>{percent(probability(model, s), 0)}</td><td>{percent(probability(COURSE, s), 0)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
            <p>{tr(`Avec β₀ = ${num(model.b0)} et β₁ = ${num(model.b1)}, voici les 5 premiers mois. La somme porte sur les ${obs.length}.`, `With β₀ = ${num(model.b0)} and β₁ = ${num(model.b1)}, here are the first 5 months. The sum runs over all ${obs.length}.`)}</p>
            <div className="panel hand">
              <table aria-label={tr("Calcul de la log-vraisemblance", "Computing the log-likelihood")}>
                <thead><tr><th scope="col">s</th><th scope="col">y</th><th scope="col">β₀ + β₁s</th><th scope="col">p</th><th scope="col">{tr("apport à ℓ", "contribution to ℓ")}</th></tr></thead>
                <tbody>
                  {rows.map((o, i) => (
                    <tr key={i}><td>{num(o.s)}</td><td>{o.y}</td><td>{num(model.b0 + model.b1 * o.s)}</td><td>{num(probability(model, o.s))}</td><td>{num(contribution(model, o))}</td></tr>
                  ))}
                  <tr><th scope="row">Total</th><td colSpan={4}>ℓ = {likelihood(logLikelihood(obs, model))} {tr("sur", "over")} {obs.length} {tr("mois", "months")}</td></tr>
                </tbody>
              </table>
            </div>
          </section>
        </CourseSheet>
      )} />
  );
}

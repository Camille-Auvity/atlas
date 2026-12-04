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
import { fr } from "../lib/format";
import { alertReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const FLAT: Logit = { b0: 0, b1: 0 };
const END = Number.MAX_SAFE_INTEGER;
const PARTS = [{ id: "curve", name: "La courbe en S" }, { id: "threshold", name: "Le seuil d’alerte" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  curve: "Glissez β₀ et β₁, ou appuyez sur Lecture pour voir le maximum de vraisemblance trouver la courbe.",
  threshold: "Le modèle donne une probabilité ; à vous de choisir à partir de laquelle sonner l’alerte.",
};

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;
/** A log-likelihood close to zero keeps enough decimals to be seen moving. */
const likelihood = (v: number) => (v > -0.00005 ? "0,0000" : fr(v, v > -1 ? 4 : 2));
const observation = (x: number, y: number): Obs => ({ s: clamp(dataSpread(x), SPREAD.min, SPREAD.max), y: dataProbability(y) > 0.5 ? 1 : 0 });

/** The S-shaped chart with its legend. */
function Curve({ obs, model, threshold, truth, straight, handlers }: {
  obs: Obs[]; model: Logit; threshold: number; truth: boolean; straight: { a: number; b: number } | null; handlers: SvgHandlers;
}): JSX.Element {
  return (
    <>
      <LogitChart obs={obs} model={model} threshold={threshold} truth={truth ? COURSE : null} straight={straight} handlers={handlers} />
      <div className="legend">
        <span><i style={{ background: CORAL }} /><b>probabilité estimée</b></span>
        {truth && <span><i style={{ background: MINT }} /><b>modèle du cours, qui a généré les données</b></span>}
        {straight && <span><i style={{ background: SKY }} /><b>droite des moindres carrés</b></span>}
        <span><i style={{ background: AMBER }} /><b>récession (losanges)</b></span>
        <span><i style={{ background: SKY }} /><b>pas de récession (ronds)</b></span>
        <span><i style={{ background: TEXT }} /><b>cerclé de blanc : mal classé</b></span>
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
  useDocumentTitle("Atlas — Régression logistique");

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
    <ThreeMoments to="/regression-logistique" title="Régression logistique"
      lead="La courbe des taux annonce-t-elle une récession ? Faites glisser la courbe en S, laissez le maximum de vraisemblance l'ajuster, puis décidez à partir de quelle probabilité sonner l'alerte."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toBreak} ask={ASK[part]}
          result={
            <ResultCard headline={["Exactitude", percent(result.accuracy)]} reading={alertReading(result)}
              figures={[
                ["Sans jamais alerter", percent(result.baseline)],
                ["Fausses alertes", percent(result.falsePositiveRate)],
                ["Récessions manquées", percent(result.falseNegativeRate)],
                ["Log-vraisemblance", likelihood(logLikelihood(obs, model)), "test"],
                ["Maximum atteignable", likelihood(logLikelihood(obs, fitted)), "train"],
              ]} />
          }
          controls={part === "curve" ? (
            <>
              <Slider question="Combien d’alertes en général (β₀) ?" value={clamp(model.b0, -6, 6)} output={fr(model.b0, 2)} min={-6} max={6} step={0.05}
                ends={["peu d'alertes", "beaucoup"]} onChange={(b0) => choose({ ...model, b0 })} />
              <Slider question="Quelle raideur pour le S (β₁) ?" value={clamp(model.b1, -6, 6)} output={fr(model.b1, 2)} min={-6} max={6} step={0.05}
                ends={["S descendant", "S montant"]} onChange={(b1) => choose({ ...model, b1 })} />
              <div className="control-block row">
                <button type="button" className="btn small" onClick={() => { stepper.stop(); stepper.end(); }}>Aller à l'estimation</button>
              </div>
              <details className="more">
                <summary>Un autre réglage</summary>
                <div className="control-block row">
                  <button type="button" className="btn small" aria-pressed={straight} onClick={() => setStraight((v) => !v)}>{straight ? "Cacher la droite" : "Comparer à une droite"}</button>
                  <button type="button" className="btn small" onClick={() => { stepper.stop(); setData({ seed: data.seed + 1, obs: recessionSample(data.seed + 1, SAMPLE.n) }); settle(); }}>Nouveau tirage</button>
                </div>
              </details>
            </>
          ) : (
            <Slider question="À partir de quelle probabilité alerter ?" value={threshold} output={fr(threshold, 2)} min={0.02} max={0.98} step={0.01}
              ends={["alerter souvent", "rarement"]} onChange={setThreshold} />
          )}>
          {part === "curve" ? (
            <>
              <p className="hint">Glissez un mois, y compris de bas en haut pour changer son issue. Double-clic pour en ajouter.</p>
              <Curve obs={obs} model={model} threshold={threshold} truth straight={straight ? line : null} handlers={handlers} />
              <PlayBar playing={stepper.running} onToggle={stepper.toggle} onBack={() => stepper.go(stepper.step - 1)}
                onForward={() => stepper.go(stepper.step + 1)} onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
                label={`itération ${stepper.step - 1} / ${path.length - 1}`} />
              <p className="muted small-text">Il n'y a pas de formule exacte : la lecture rejoue la recherche du maximum de vraisemblance, une itération de Newton à la fois.</p>
            </>
          ) : (
            <>
              <p className="hint">Cliquez pour choisir le seuil.</p>
              <RatesChart obs={obs} model={model} threshold={threshold} onSelect={setThreshold} />
              <div className="legend">
                <span><i style={{ background: SKY }} /><b>fausses alertes, en % des mois calmes</b></span>
                <span><i style={{ background: AMBER }} /><b>récessions manquées, en % des récessions</b></span>
                <span><i style={{ background: MINT }} /><b>exactitude</b></span>
                <span><i style={{ background: MUTED }} /><b>exactitude sans jamais alerter (pointillés)</b></span>
              </div>
              <h3>Les décisions au seuil {fr(threshold, 2)}</h3>
              <div className="panel hand">
                <table aria-label="Matrice de confusion">
                  <thead><tr><td /><th scope="col">alerte</th><th scope="col">pas d'alerte</th></tr></thead>
                  <tbody>
                    <tr><th scope="row">récession</th><td>{result.caught} détectées</td><td>{result.missed} manquées</td></tr>
                    <tr><th scope="row">pas de récession</th><td>{result.falseAlarms} fausses alertes</td><td>{result.quiet} calmes confirmés</td></tr>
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
                <Choice question="Quel modèle pour la probabilité ?" value={knobs.curve} options={[[false, "une droite"], [true, "la courbe en S"]]} onChange={(curve) => set({ curve })} />
              )}
              {challenge.offers.includes("lambda") && (
                <Slider question="Quelle pénalité sur la pente (λ) ?" value={knobs.lambda} output={fr(knobs.lambda, 2)} min={0} max={2} step={0.05} ends={["aucune", "forte"]} onChange={(lambda) => set({ lambda })} />
              )}
              {challenge.offers.includes("threshold") && (
                <Slider question="À partir de quelle probabilité alerter ?" value={knobs.threshold} output={fr(knobs.threshold, 2)} min={0.02} max={0.98} step={0.01} ends={["alerter souvent", "rarement"]} onChange={(threshold) => set({ threshold })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "On modélise la probabilité que la cible vaille 1 par une courbe en S, toujours entre 0 et 1.",
            "Pas de formule exacte : les coefficients maximisent la vraisemblance, par itérations de Newton.",
            "e^β₁ est le rapport des cotes : de combien la cote p / (1 − p) est multipliée par point d’écart de taux.",
            "Avec un événement rare, l’exactitude ne dit rien : comparez-la à « ne jamais alerter », puis choisissez le seuil selon le coût de chaque erreur.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 2. Mois simulés à partir des coefficients du cours (β₀ = −1,08, β₁ = −1,05), ce ne sont pas les données NBER. Calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/regression">Voir aussi la première fiche de régression</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>La cible vaut 0 ou 1. On modélise la probabilité qu'elle vaille 1 par une courbe en S, qui reste toujours entre 0 et 1. Les coefficients sont ceux qui rendent les issues observées les plus vraisemblables.</p>
            <p>
              e<sup>β₁</sup> est le rapport des cotes : quand l'écart de taux augmente d'un point, la cote p / (1 − p) est multipliée par e<sup>β₁</sup>
              {Math.abs(model.b1) > 12 ? ". Ici β₁ s'emballe et ce rapport n'a plus de sens." : `, soit ${fr(Math.exp(model.b1))} pour ce modèle.`}
            </p>
            <p>Le modèle suppose des observations indépendantes, une relation linéaire sur l'échelle logit, aucune séparation parfaite et assez d'événements. Dans les données mensuelles du cours, 869 mois ne contiennent qu'une dizaine de récessions et les horizons de 12 mois se chevauchent : la précision réelle est bien plus faible que la taille de l'échantillon ne le suggère.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>P(récession | s) = 1 / (1 + e<sup>−(β₀ + β₁s)</sup>)</>} name="probabilité à écart nul" value={percent(probability(model, 0), 0)} color={CORAL} />
              <span>,</span>
              <Term expr={<>ℓ = Σ [y log p + (1 − y) log(1 − p)]</>} name="log-vraisemblance" value={likelihood(logLikelihood(obs, model))} color={AMBER} />
            </div>
            <div className="panel hand">
              <table aria-label="Probabilités selon l'écart de taux">
                <thead><tr><th scope="col">Écart de taux</th><th scope="col">ce modèle</th><th scope="col">modèle du cours</th></tr></thead>
                <tbody>
                  {[2, 0, -1].map((s) => (
                    <tr key={s}><th scope="row">{s > 0 ? `+${s}` : fr(s, 0)}</th><td>{percent(probability(model, s), 0)}</td><td>{percent(probability(COURSE, s), 0)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Avec β₀ = {fr(model.b0)} et β₁ = {fr(model.b1)}, voici les 5 premiers mois. La somme porte sur les {obs.length}.</p>
            <div className="panel hand">
              <table aria-label="Calcul de la log-vraisemblance">
                <thead><tr><th scope="col">s</th><th scope="col">y</th><th scope="col">β₀ + β₁s</th><th scope="col">p</th><th scope="col">apport à ℓ</th></tr></thead>
                <tbody>
                  {rows.map((o, i) => (
                    <tr key={i}><td>{fr(o.s)}</td><td>{o.y}</td><td>{fr(model.b0 + model.b1 * o.s)}</td><td>{fr(probability(model, o.s))}</td><td>{fr(contribution(model, o))}</td></tr>
                  ))}
                  <tr><th scope="row">Total</th><td colSpan={4}>ℓ = {likelihood(logLikelihood(obs, model))} sur {obs.length} mois</td></tr>
                </tbody>
              </table>
            </div>
          </section>
        </CourseSheet>
      )} />
  );
}

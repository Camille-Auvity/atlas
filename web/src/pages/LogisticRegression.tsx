import { useMemo, useRef, useState, type JSX, type MouseEvent, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { LabHead } from "../components/lab/LabHead";
import { ResultCard } from "../components/lab/ResultCard";
import { LogitChart, RatesChart } from "../components/lab/logitCharts";
import { dataProbability, dataSpread, nearestObs } from "../components/lab/logitView";
import { PlayBar } from "../components/lab/PlayBar";
import { Term } from "../components/lab/Term";
import { useStepper } from "../components/lab/useStepper";
import { AMBER, CORAL, MINT, MUTED, SKY, TEXT } from "../components/lab/view";
import {
  confusion, contribution, COURSE, linearProbability, logLikelihood, newtonPath, probability, rareSample, recessionSample, separableSample, SPREAD,
  type Logit, type Obs,
} from "../lib/demos/logit";
import { fr } from "../lib/format";
import { alertReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const SEED = 1;
const N = 80;
const MAX_STEPS = 25;
const FLAT: Logit = { b0: 0, b1: 0 };
const END = Number.MAX_SAFE_INTEGER;

type Kind = "recession" | "separable" | "rare";
const SAMPLES: Record<Kind, (seed: number) => Obs[]> = {
  recession: (seed) => recessionSample(seed, N),
  separable: (seed) => separableSample(seed, 40),
  rare: (seed) => rareSample(seed, N),
};

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;
/** A log-likelihood close to zero keeps enough decimals to be seen moving. */
const likelihood = (v: number) => (v > -0.00005 ? "0,0000" : fr(v, v > -1 ? 4 : 2));
const observation = (x: number, y: number): Obs => ({ s: clamp(dataSpread(x), SPREAD.min, SPREAD.max), y: dataProbability(y) > 0.5 ? 1 : 0 });

export default function LogisticRegression(): JSX.Element {
  useDocumentTitle("Atlas — Régression logistique");

  const [data, setData] = useState(() => ({ kind: "recession" as Kind, seed: SEED, obs: SAMPLES.recession(SEED) }));
  const [start, setStart] = useState(FLAT);
  const [threshold, setThreshold] = useState(0.5);
  const [tab, setTab] = useState<"curve" | "threshold">("curve");
  const [straight, setStraight] = useState(false);
  const [verdict, setVerdict] = useState<string | null>(null);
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
  const events = result.caught + result.missed;
  const line = linearProbability(obs);

  const interrupt = () => {
    stepper.stop();
    setVerdict(null);
  };
  const load = (kind: Kind, seed: number) => {
    const next = SAMPLES[kind](seed);
    setData({ kind, seed, obs: next });
    return next;
  };
  /** Starts again from the flat curve, shown at its final estimate. */
  const settle = () => {
    setStart(FLAT);
    stepper.end();
  };
  const reset = () => {
    interrupt();
    load("recession", SEED);
    setThreshold(0.5);
    setStraight(false);
    setTab("curve");
    settle();
  };
  const choose = (next: Logit) => {
    setVerdict(null);
    setStart(next);
    stepper.go(1);
  };

  const breakWith = (scenario: "straight" | "separable" | "rare" | "threshold") => {
    stepper.stop();
    if (scenario === "straight") {
      setStraight(true);
      setTab("curve");
      settle();
      setVerdict(
        `La droite des moindres carrés sur les 0/1 sort de l'intervalle [0 ; 1] pour ${line.outside} mois sur ${obs.length}, jusqu'à ${fr(line.lowest)}. Une probabilité négative n'a aucun sens.`,
      );
    } else if (scenario === "separable") {
      const next = load("separable", 3);
      const short = newtonPath(next, FLAT, 10);
      const long = newtonPath(next, FLAT, MAX_STEPS);
      setStraight(false);
      setTab("curve");
      settle();
      setVerdict(
        `Un seul écart de taux sépare parfaitement les deux issues. Après ${short.length - 1} itérations β₁ vaut ${fr(short[short.length - 1].b1, 1)}, après ${long.length - 1} il vaut ${fr(long[long.length - 1].b1, 1)} et la vraisemblance monte encore : il n'existe pas d'estimation finie.`,
      );
    } else if (scenario === "rare") {
      const next = load("rare", SEED);
      const steps = newtonPath(next, FLAT, MAX_STEPS);
      const at = confusion(next, steps[steps.length - 1], 0.5);
      setStraight(false);
      setTab("curve");
      setThreshold(0.5);
      settle();
      setVerdict(
        `${at.caught + at.missed} récessions sur ${next.length} mois. Au seuil 0,5 le modèle en détecte ${at.caught} et affiche pourtant ${percent(at.accuracy)} de précision. Répondre « jamais de récession » obtient ${percent(at.baseline)}.`,
      );
    } else {
      const rate = Math.round((events / obs.length) * 100) / 100;
      const before = confusion(obs, model, 0.5);
      const after = confusion(obs, model, rate);
      setThreshold(rate);
      setTab("curve");
      setVerdict(
        `Seuil abaissé de 0,5 à ${fr(rate, 2)}, la fréquence observée. Récessions détectées : de ${before.caught} à ${after.caught}. Fausses alertes : de ${before.falseAlarms} à ${after.falseAlarms}. Précision : de ${percent(before.accuracy)} à ${percent(after.accuracy)}. Le bon seuil dépend du coût de chaque erreur.`,
      );
    }
  };

  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      interrupt();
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
      interrupt();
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
    <>
      <LabHead to="/regression-logistique" title="Régression logistique"
        lead="La courbe des taux annonce-t-elle une récession ? Faites glisser la courbe en S, laissez le maximum de vraisemblance l'ajuster, puis décidez à partir de quelle probabilité sonner l'alerte." />

      <div className="lab">
        <section className="stage panel" aria-label="Graphique">
          <div className="stage-top">
            <div className="seg" role="tablist" aria-label="Graphique affiché">
              <button type="button" role="tab" aria-selected={tab === "curve"} onClick={() => setTab("curve")}>La courbe en S</button>
              <button type="button" role="tab" aria-selected={tab === "threshold"} onClick={() => setTab("threshold")}>Le seuil d'alerte</button>
            </div>
            <p className="hint">
              {tab === "curve" ? "Glissez un mois, y compris de bas en haut pour changer son issue. Double-clic pour en ajouter." : "Cliquez pour choisir le seuil."}
            </p>
          </div>

          {tab === "curve" ? (
            <>
              <LogitChart obs={obs} model={model} threshold={threshold} truth={data.kind === "recession" ? COURSE : null}
                straight={straight ? line : null} handlers={handlers} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>probabilité estimée</b></span>
                {data.kind === "recession" && <span><i style={{ background: MINT }} /><b>modèle du cours, qui a généré les données</b></span>}
                {straight && <span><i style={{ background: SKY }} /><b>droite des moindres carrés</b></span>}
                <span><i style={{ background: AMBER }} /><b>récession (losanges)</b></span>
                <span><i style={{ background: SKY }} /><b>pas de récession (ronds)</b></span>
                <span><i style={{ background: TEXT }} /><b>cerclé de blanc : mal classé</b></span>
              </div>
            </>
          ) : (
            <>
              <RatesChart obs={obs} model={model} threshold={threshold} onSelect={(t) => { setVerdict(null); setThreshold(t); }} />
              <div className="legend">
                <span><i style={{ background: SKY }} /><b>fausses alertes, en % des mois calmes</b></span>
                <span><i style={{ background: AMBER }} /><b>récessions manquées, en % des récessions</b></span>
                <span><i style={{ background: MINT }} /><b>précision</b></span>
                <span><i style={{ background: MUTED }} /><b>précision sans jamais alerter (pointillés)</b></span>
              </div>
            </>
          )}

          <PlayBar playing={stepper.running} onToggle={() => { setVerdict(null); stepper.toggle(); }} onBack={() => stepper.go(stepper.step - 1)}
            onForward={() => stepper.go(stepper.step + 1)} onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
            label={`itération ${stepper.step - 1} / ${path.length - 1}`} />
          <p className="muted small-text">Il n'y a pas de formule exacte : la lecture rejoue la recherche du maximum de vraisemblance, une itération de Newton à la fois.</p>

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
        </section>

        <aside className="controls side-stack" aria-label="Réglages">
          <div className="panel">
            <label className="slider">
              <span className="slider-label"><span>Combien d’alertes en général (β₀) ?</span><output>{fr(model.b0, 2)}</output></span>
              <input type="range" min={-6} max={6} step={0.05} value={clamp(model.b0, -6, 6)} aria-label="Combien d’alertes en général (β₀) ?" onChange={(e) => { stepper.stop(); choose({ ...model, b0: Number(e.target.value) }); }} />
              <span className="ends"><span>peu d'alertes</span><span>beaucoup</span></span>
            </label>
            <label className="slider">
              <span className="slider-label"><span>Quelle raideur pour le S (β₁) ?</span><output>{fr(model.b1, 2)}</output></span>
              <input type="range" min={-6} max={6} step={0.05} value={clamp(model.b1, -6, 6)} aria-label="Quelle raideur pour le S (β₁) ?" onChange={(e) => { stepper.stop(); choose({ ...model, b1: Number(e.target.value) }); }} />
              <span className="ends"><span>S descendant</span><span>S montant</span></span>
            </label>
            <label className="slider">
              <span className="slider-label"><span>À partir de quelle probabilité alerter ?</span><output>{fr(threshold, 2)}</output></span>
              <input type="range" min={0.02} max={0.98} step={0.01} value={threshold} aria-label="À partir de quelle probabilité alerter ?" onChange={(e) => { setVerdict(null); setThreshold(Number(e.target.value)); }} />
              <span className="ends"><span>alerter souvent</span><span>rarement</span></span>
            </label>
            <div className="control-block row">
              <button type="button" className="btn small" onClick={() => { interrupt(); stepper.end(); }}>Aller à l'estimation</button>
              <button type="button" className="btn small" aria-pressed={straight} onClick={() => setStraight((v) => !v)}>{straight ? "Cacher la droite" : "Comparer à une droite"}</button>
            </div>

            <div className="row control-block">
              <button type="button" className="btn small" onClick={() => { interrupt(); load(data.kind, data.seed + 1); settle(); }}>Nouveau tirage</button>
            </div>
          </div>

          <ResultCard headline={["Précision", percent(result.accuracy)]} reading={alertReading(result)}
            figures={[
              ["Sans jamais alerter", percent(result.baseline)],
              ["Fausses alertes", percent(result.falsePositiveRate)],
              ["Récessions manquées", percent(result.falseNegativeRate)],
              ["Log-vraisemblance", likelihood(logLikelihood(obs, model)), "test"],
              ["Maximum atteignable", data.kind === "separable" ? "0, jamais atteint" : likelihood(logLikelihood(obs, fitted)), "train"],
            ]} />

          <div className="panel">
            <h3>Casse le modèle</h3>
            <div className="breaks">
              <button type="button" className="btn primary" onClick={() => breakWith("straight")}>Une droite à la place du S</button>
              <button type="button" className="btn" onClick={() => breakWith("separable")}>Séparation parfaite</button>
              <button type="button" className="btn" onClick={() => breakWith("rare")}>Un événement rare</button>
              <button type="button" className="btn" onClick={() => breakWith("threshold")}>Baisser le seuil</button>
            </div>
            {verdict && <p className="verdict" role="status">{verdict}</p>}
          </div>
        </aside>
      </div>

      <div className="explain">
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
        <p className="source">
          Source : Introduction to Machine Learning, séance 2. Mois simulés à partir des coefficients du cours (β₀ = −1,08, β₁ = −1,05), ce ne sont pas les données NBER. Calculs en JavaScript dans votre navigateur.{" "}
          <Link to="/regression">Voir aussi la première fiche de régression</Link>
        </p>
      </div>
    </>
  );
}

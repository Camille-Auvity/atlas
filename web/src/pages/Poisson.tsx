import { useMemo, useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { COUNT_CHALLENGES, COUNTS, errorOf, fitModel, lowest, obsOf, type Model } from "../lib/challenges/poisson";
import { fitPoisson, rateAt, TRUE } from "../lib/demos/poisson";
import { dmath } from "../lib/dmath";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { countReading, dispersionReading, exposureReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { PoissonLesson } from "./poisson/Lesson";
import { PoissonMemo } from "./poisson/Memo";
import { ASK, lineCurve, meanTime, MODEL_OPTIONS, MODEL_Q, NOISE_OPTIONS, NOISE_Q, OFFSET_OPTIONS, OFFSET_Q, PARTS, poissonCurve, SCALED_OPTIONS, SCALED_Q, truthCurve, type Part } from "./poisson/settings";
import { Challenged, CountLegend, Counts } from "./poisson/views";

export default function Poisson(): JSX.Element {
  useDocumentTitle(tr("Atlas — Régression de Poisson", "Atlas — Poisson regression"));

  const [part, setPart] = useState<Part>("fit");
  const [seed, setSeed] = useState(COUNTS.seed);
  const [model, setModel] = useState<Model>("poisson");
  const [noise, setNoise] = useState(0);
  const [offset, setOffset] = useState(false);
  const [truth, setTruth] = useState(true);
  const [broken, setBroken] = useState(() => untouched(COUNT_CHALLENGES));

  const obs = useMemo(() => obsOf(seed, COUNTS.n, noise), [seed, noise]);
  const fit = useMemo(() => fitModel(model, obs), [model, obs]);
  const poisson = useMemo(() => fitPoisson(obs), [obs]);
  const line = useMemo(() => fitModel("linear", obs), [obs]);
  const timed = useMemo(() => obsOf(seed, COUNTS.n, 0, true), [seed]);
  const timedFit = useMemo(() => fitPoisson(timed, offset), [timed, offset]);
  const reset = () => {
    setSeed(COUNTS.seed);
    setModel("poisson");
    setNoise(0);
    setOffset(false);
    setTruth(true);
  };

  const low = lowest(fit);
  const error = errorOf(fit, seed, noise);
  const lineError = errorOf(line, seed, noise);
  const entries = [model === "linear" ? lineCurve(fit.f) : poissonCurve(fit.f), ...(truth ? [truthCurve(rateAt)] : [])];
  const timedEntries = [poissonCurve((x) => timedFit.f(x) * (offset ? meanTime(x) : 1), tr("moyenne ajustée", "fitted mean")), ...(truth ? [truthCurve((x) => rateAt(x) * meanTime(x))] : [])];
  const times = timed.map((o) => o.t);

  return (
    <FicheLayers to="/regression-poisson" title={tr("Régression de Poisson", "Poisson regression")} minutes={15}
      lead={tr("Modélisez un compte : des appels, des pannes, des visites. Le logarithme de la moyenne est une droite, donc la moyenne reste positive et chaque unité de x la multiplie par un même facteur. Reste à voir ce qui se passe quand les comptes varient trop, ou quand on ne les observe pas aussi longtemps.",
        "Model a count: calls, failures, visits. The logarithm of the mean is a line, so the mean stays positive and each unit of x multiplies it by the same factor. What is left is to see what happens when the counts vary too much, or when they are not observed for equally long.")}
      goals={[
        tr("voir pourquoi une droite convient mal à un compte, et ce que change le lien logarithmique ;", "see why a line suits a count poorly, and what the log link changes;"),
        tr("lire un coefficient comme un facteur sur le taux, et reconnaître des comptes trop dispersés ;", "read a coefficient as a factor on the rate, and recognize counts that are too dispersed;"),
        tr("tenir compte de durées d’observation différentes avec un décalage.", "account for different observation times with an offset."),
      ]}
      needs={[{ to: "/regression-lineaire", name: tr("Régression linéaire", "Linear regression") }, { to: "/regression-logistique", name: tr("Régression logistique", "Logistic regression") }]}
      lesson={(go) => <PoissonLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
          result={part === "fit" ? (
            <ResultCard headline={[tr("Plus petite valeur prédite", "Lowest predicted value"), num(low, 2)]}
              reading={`${countReading({ model, lowest: low, slope: fit.slope, error, lineError })}${model === "poisson" && poisson.phi >= 1.3 ? ` ${dispersionReading({ phi: poisson.phi, se: poisson.se, seScaled: poisson.seScaled })}` : ""}`}
              figures={model === "poisson" ? [
                [tr("Pente (échelle log)", "Slope (log scale)"), num(fit.slope, 2)],
                [tr("Facteur par unité de x", "Factor per unit of x"), num(dmath.exp(fit.slope), 2)],
                [tr("Erreur sur des comptes neufs", "Error on fresh counts"), num(error, 2)],
                [tr("Dispersion", "Dispersion"), num(poisson.phi, 1)],
              ] : [
                [tr("Pente (comptes par unité de x)", "Slope (counts per unit of x)"), num(fit.slope, 2)],
                [tr("Erreur sur des comptes neufs", "Error on fresh counts"), num(error, 2)],
                [tr("Erreur de Poisson, pour comparer", "Poisson error, for comparison"), num(errorOf(fitModel("poisson", obs), seed, noise), 2)],
              ]} />
          ) : (
            <ResultCard headline={[tr("Pente lue", "Slope read"), num(timedFit.b, 2)]}
              reading={exposureReading({ offset, slope: timedFit.b, truth: TRUE.b })}
              figures={[
                [tr("Vraie pente", "True slope"), num(TRUE.b, 2)],
                [tr("Écart", "Gap"), num(Math.abs(timedFit.b - TRUE.b), 2)],
                [tr("Durée la plus courte", "Shortest time"), num(Math.min(...times), 2)],
                [tr("Durée la plus longue", "Longest time"), num(Math.max(...times), 2)],
              ]} />
          )}
          controls={part === "fit" ? (
            <>
              <Choice question={MODEL_Q} value={model} options={MODEL_OPTIONS} onChange={setModel} />
              <Choice question={NOISE_Q} value={noise} options={NOISE_OPTIONS} onChange={setNoise} />
              <details className="more">
                <summary>{tr("Un autre réglage", "More settings")}</summary>
                <div className="control-block row">
                  <button type="button" className="btn small" aria-pressed={truth} onClick={() => setTruth((v) => !v)}>{truth ? tr("Cacher la vraie moyenne", "Hide the true mean") : tr("Montrer la vraie moyenne", "Show the true mean")}</button>
                  <button type="button" className="btn small" onClick={() => setSeed((s) => s + 1)}>{tr("Nouveau tirage", "New draw")}</button>
                  <button type="button" className="btn small" onClick={reset}>{tr("Réinitialiser", "Reset")}</button>
                </div>
              </details>
            </>
          ) : (
            <>
              <Choice question={OFFSET_Q} value={offset} options={OFFSET_OPTIONS} onChange={setOffset} />
              <details className="more">
                <summary>{tr("Un autre réglage", "More settings")}</summary>
                <div className="control-block row">
                  <button type="button" className="btn small" aria-pressed={truth} onClick={() => setTruth((v) => !v)}>{truth ? tr("Cacher la vraie moyenne", "Hide the true mean") : tr("Montrer la vraie moyenne", "Show the true mean")}</button>
                  <button type="button" className="btn small" onClick={() => setSeed((s) => s + 1)}>{tr("Nouveau tirage", "New draw")}</button>
                  <button type="button" className="btn small" onClick={reset}>{tr("Réinitialiser", "Reset")}</button>
                </div>
              </details>
            </>
          )}>
          {part === "fit"
            ? <><Counts obs={obs} curves={entries} /><CountLegend entries={entries} /></>
            : <><Counts obs={timed} curves={timedEntries} sized /><CountLegend entries={timedEntries} /></>}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={COUNT_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("model") && <Choice question={MODEL_Q} value={knobs.model} options={MODEL_OPTIONS} onChange={(next) => set({ model: next })} />}
              {challenge.offers.includes("scaled") && <Choice question={SCALED_Q} value={knobs.scaled} options={SCALED_OPTIONS} onChange={(next) => set({ scaled: next })} />}
              {challenge.offers.includes("offset") && <Choice question={OFFSET_Q} value={knobs.offset} options={OFFSET_OPTIONS} onChange={(next) => set({ offset: next })} />}
            </>
          )} />
      )}
      memo={() => <PoissonMemo />} />
  );
}

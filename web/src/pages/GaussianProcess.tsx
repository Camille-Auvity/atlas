import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Slider } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { AMPLITUDES, evidenceGrid, FIRST, GP_CHALLENGES, LENGTHS, NOISES, run, SEEN } from "../lib/challenges/gaussian";
import { round } from "../lib/challenges/svm";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { evidenceReading, processReading, uncertaintyReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { GaussianLesson } from "./gaussian/Lesson";
import { GaussianMemo } from "./gaussian/Memo";
import { AMPLITUDE_ENDS, AMPLITUDE_Q, ASK, NOISE_ENDS, NOISE_Q, PARTS, percent, REACH_ENDS, REACH_Q, SEEN_Q, type Part } from "./gaussian/settings";
import { Challenged, EvidenceStage, FitStage, PriorStage } from "./gaussian/views";

/** A slider that walks a list of round values. */
const walk = (question: string, list: number[], value: number, ends: [string, string], onChange: (next: number) => void) => (
  <Slider question={question} value={list.indexOf(value)} output={round(value)} min={0} max={list.length - 1} ends={ends} onChange={(i) => onChange(list[i])} />
);

export default function GaussianProcess(): JSX.Element {
  useDocumentTitle(tr("Atlas — Processus gaussien", "Atlas — Gaussian process"));

  const [part, setPart] = useState<Part>("seen");
  const [seen, setSeen] = useState(4);
  const [h, setH] = useState(FIRST);
  const [pair, setPair] = useState({ length: FIRST.length, noise: FIRST.noise });
  const [broken, setBroken] = useState(() => untouched(GP_CHALLENGES));

  const result = () => {
    if (part === "seen") {
      const r = run(h, seen);
      return (
        <ResultCard wide headline={[tr("Incertitude dans le trou", "Uncertainty in the gap"), num(r.at.gap, 2)]} reading={uncertaintyReading({ seen, atSeen: r.at.seen, inGap: r.at.gap, beyond: r.at.beyond, prior: r.at.prior })}
          figures={[
            [tr("Sur un point vu", "On a point seen"), num(r.at.seen, 2)],
            [tr("Au-delà des points", "Beyond the points"), num(r.at.beyond, 2)],
            [tr("Avant tout point (le prior)", "Before any point (the prior)"), num(r.at.prior, 2)],
          ]} />
      );
    }
    if (part === "settings") {
      const r = run(h);
      return (
        <ResultCard wide headline={[tr("Distance à la vraie courbe", "Distance to the true curve"), num(r.rmse, 3)]}
          reading={processReading({ length: h.length, amplitude: h.amplitude, noise: h.noise, rmse: r.rmse, coverage: r.coverage })}
          figures={[
            [tr("Bande de 95 % : part des nouveaux points dedans", "95% band: share of new points inside"), percent(r.coverage)],
            [tr("Vraisemblance", "Evidence"), num(r.evidence, 1)],
            [tr("Incertitude dans le trou", "Uncertainty in the gap"), num(r.at.gap, 2)],
          ]} />
      );
    }
    const { cells, chosen } = evidenceGrid();
    const cell = cells.find((c) => c.length === pair.length && c.noise === pair.noise)!;
    return (
      <ResultCard wide headline={[tr("Vraisemblance", "Evidence"), num(cell.evidence, 1)]}
        reading={evidenceReading({ evidence: cell.evidence, best: chosen.evidence, coverage: cell.coverage, rmse: cell.rmse, isChosen: cell === chosen })}
        figures={[
          [tr("Distance à la vraie courbe", "Distance to the true curve"), num(cell.rmse, 3)],
          [tr("Bande de 95 % : part des nouveaux points dedans", "95% band: share of new points inside"), percent(cell.coverage)],
          [tr("Couple le plus vraisemblable", "Most likely pair"), `ℓ = ${round(chosen.length)}, ${tr("bruit", "noise")} ${round(chosen.noise)}`],
        ]} />
    );
  };

  return (
    <FicheLayers to="/processus-gaussien" title={tr("Processus gaussien", "Gaussian process")} minutes={20}
      lead={tr("Au lieu d’une courbe, une loi sur toutes les courbes qui vont avec les points : en chaque endroit, une prédiction et le degré de confiance qu’on peut lui accorder.", "Instead of one curve, a distribution over all the curves that go with the points: at each place, a prediction and how far it can be trusted.")}
      goals={[
        tr("comprendre ce que garde un processus gaussien parmi toutes les courbes, et ce que dit sa bande ;", "understand what a Gaussian process keeps among all the curves, and what its band says;"),
        tr("voir l’incertitude tomber sur les points, remonter dans les trous et revenir à son niveau de départ au-delà des données ;", "see the uncertainty fall on the points, rise in the gaps and return to its starting level beyond the data;"),
        tr("régler la portée, l’amplitude et le bruit supposé, et vérifier qu’une bande de 95 % contient bien 95 % des nouveaux points.", "set the reach, the amplitude and the noise assumed, and check that a 95% band does hold 95% of new points."),
      ]}
      needs={[{ to: "/svm-noyau", name: tr("SVM à noyau", "Kernel SVM") }, { to: "/regression-lineaire", name: tr("Régression linéaire", "Linear regression") }]}
      lesson={(go) => <GaussianLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()}
          controls={part === "seen" ? (
            <>
              {walk(SEEN_Q, SEEN, seen, tr(["aucun", "tous"], ["none", "all"]), setSeen)}
              {walk(REACH_Q, LENGTHS, h.length, REACH_ENDS, (length) => setH({ ...h, length }))}
            </>
          ) : part === "settings" ? (
            <>
              {walk(REACH_Q, LENGTHS, h.length, REACH_ENDS, (length) => setH({ ...h, length }))}
              {walk(AMPLITUDE_Q, AMPLITUDES, h.amplitude, AMPLITUDE_ENDS, (amplitude) => setH({ ...h, amplitude }))}
              {walk(NOISE_Q, NOISES, h.noise, NOISE_ENDS, (noise) => setH({ ...h, noise }))}
            </>
          ) : (
            <>
              {walk(REACH_Q, LENGTHS, pair.length, REACH_ENDS, (length) => setPair({ ...pair, length }))}
              {walk(NOISE_Q, NOISES, pair.noise, NOISE_ENDS, (noise) => setPair({ ...pair, noise }))}
            </>
          )}>
          {part === "seen" ? (
            seen === 0 ? <PriorStage length={h.length} /> : <FitStage h={h} seen={seen} curves={seen === SEEN[SEEN.length - 1] ? 0 : 4} />
          ) : part === "settings" ? <FitStage h={h} /> : <EvidenceStage length={pair.length} noise={pair.noise} onPick={(length, noise) => setPair({ length, noise })} />}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={GP_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("length") && walk(REACH_Q, LENGTHS, knobs.length, REACH_ENDS, (length) => set({ length }))}
              {challenge.offers.includes("noise") && walk(NOISE_Q, NOISES, knobs.noise, NOISE_ENDS, (noise) => set({ noise }))}
              {challenge.offers.includes("amplitude") && walk(AMPLITUDE_Q, AMPLITUDES, knobs.amplitude, AMPLITUDE_ENDS, (amplitude) => set({ amplitude }))}
            </>
          )} />
      )}
      memo={() => <GaussianMemo />} />
  );
}

import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { aucCurve, count, LOF_CHALLENGES, lofRun } from "../lib/challenges/lof";
import { alertQuality } from "../lib/demos/isolation";
import { flagTop, type Method, type World } from "../lib/demos/lof";
import { fixed } from "../lib/format";
import { tr } from "../lib/i18n";
import { alertsReading, kReading, lofReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { LofLesson } from "./lof/Lesson";
import { LofMemo } from "./lof/Memo";
import { ASK, K_OPTIONS, K_Q, MAX_K, METHOD_OPTIONS, METHOD_Q, MIN_K, PARTS, percent, RULE_OPTIONS, RULE_Q, SHARE_Q, WORLD_OPTIONS, WORLD_Q, type Part } from "./lof/settings";
import { topFlags } from "./lof/maps";
import { Challenged, KCurve, LofLegend, LofMap } from "./lof/views";

export default function AnomalyDetection(): JSX.Element {
  useDocumentTitle(tr("Atlas — Détection d’anomalies (LOF)", "Atlas — Anomaly detection (LOF)"));

  const [part, setPart] = useState<Part>("who");
  const [world, setWorld] = useState<World>("densities");
  const [method, setMethod] = useState<Method>("distance");
  const [k, setK] = useState(10);
  const [world2, setWorld2] = useState<World>("densities");
  const [k2, setK2] = useState(10);
  const [world3, setWorld3] = useState<World>("round");
  const [k3, setK3] = useState(20);
  const [share, setShare] = useState(5);
  const [broken, setBroken] = useState(() => untouched(LOF_CHALLENGES));

  const run = lofRun({ world, k, method });
  const lofAt2 = lofRun({ world: world2, k: k2, method: "lof" });
  const distAt2 = lofRun({ world: world2, k: k2, method: "distance" });
  const run3 = lofRun({ world: world3, k: k3, method: "lof" });
  const flags3 = flagTop(run3.scores, share / 100);
  const quality = alertQuality(flags3, run3.anomalies);
  const reset = () => {
    setWorld("densities");
    setMethod("distance");
    setK(10);
    setWorld2("densities");
    setK2(10);
    setWorld3("round");
    setK3(20);
    setShare(5);
  };
  const more = (
    <details className="more">
      <summary>{tr("Un autre réglage", "More settings")}</summary>
      <div className="control-block row"><button type="button" className="btn small" onClick={reset}>{tr("Réinitialiser", "Reset")}</button></div>
    </details>
  );
  const kSlider = (value: number, onChange: (v: number) => void) => <Slider question={K_Q} value={value} output={String(value)} min={MIN_K} max={MAX_K} step={1} ends={[String(MIN_K), String(MAX_K)]} onChange={onChange} />;

  return (
    <FicheLayers to="/detection-anomalies" title={tr("Détection d’anomalies (LOF)", "Anomaly detection (LOF)")} minutes={14}
      lead={tr("Repérer un point étrange par rapport à son voisinage, pas par rapport à tout le monde : le facteur local d’anomalie divise la densité de ses voisins par la sienne, et reste juste quand une partie des données est naturellement plus clairsemée.",
        "Spot a point that is strange compared with its neighbourhood, not compared with everyone: the local outlier factor divides the density of its neighbours by its own, and stays right when part of the data is naturally looser.")}
      goals={[
        tr("comprendre pourquoi une distance seule accuse les nuages clairsemés ;", "understand why a distance alone accuses loose clouds;"),
        tr("lire un facteur local, et voir ce que change k ;", "read a local factor, and see what k changes;"),
        tr("savoir où mettre le seuil d’alerte, et pourquoi ce n’est pas 1.", "know where to put the alert threshold, and why it is not 1."),
      ]}
      needs={[{ to: "/dbscan", name: tr("DBSCAN", "DBSCAN") }, { to: "/k-plus-proches-voisins", name: tr("k plus proches voisins", "k nearest neighbours") }]}
      lesson={(go) => <LofLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
          result={part === "who" ? (
            <ResultCard headline={[tr("Anomalies parmi les scores les plus hauts", "Anomalies among the highest scores"), `${run.hits} / ${run.planted}`]}
              reading={lofReading({ method, world, k, hits: run.hits, planted: run.planted })}
              figures={[
                ["AUC", fixed(run.auc, 3)],
                [tr("Points", "Points"), String(run.rows.length)],
                [tr("Anomalies plantées", "Planted anomalies"), String(run.planted)],
                [tr("Voisins (k)", "Neighbours (k)"), String(k)],
              ]} />
          ) : part === "k" ? (
            <ResultCard headline={[tr("AUC du facteur local", "AUC of the local factor"), fixed(lofAt2.auc, 3)]}
              reading={kReading({ world: world2, k: k2, lofAuc: lofAt2.auc, distanceAuc: distAt2.auc })}
              figures={[
                [tr("AUC de la distance", "AUC of the distance"), fixed(distAt2.auc, 3)],
                [tr("Anomalies retrouvées, facteur", "Anomalies found, factor"), `${lofAt2.hits} / ${lofAt2.planted}`],
                [tr("Anomalies retrouvées, distance", "Anomalies found, distance"), `${distAt2.hits} / ${distAt2.planted}`],
                [tr("Meilleur k, facteur", "Best k, factor"), String(aucCurve(world2, "lof").reduce((best, v, i, all) => (v > all[best] ? i : best), 1) + 1)],
              ]} />
          ) : (
            <ResultCard headline={[tr("Alertes justes", "Alerts that are right"), percent(quality.precision)]}
              reading={alertsReading({ alerts: quality.alerts, precision: quality.precision, recall: quality.recall, planted: run3.planted })}
              figures={[
                [tr("Alertes", "Alerts"), count(quality.alerts)],
                [tr("Anomalies retrouvées", "Anomalies found"), percent(quality.recall)],
                [tr("Anomalies plantées", "Planted anomalies"), `${run3.planted} / ${run3.rows.length}`],
                [tr("Facteur le plus haut", "Highest factor"), fixed(Math.max(...run3.scores), 1)],
              ]} />
          )}
          controls={part === "who" ? (
            <>
              <Choice question={WORLD_Q} value={world} options={WORLD_OPTIONS} onChange={setWorld} />
              <Choice question={METHOD_Q} value={method} options={METHOD_OPTIONS} onChange={setMethod} />
              {kSlider(k, setK)}
              {more}
            </>
          ) : part === "k" ? (
            <>
              <Choice question={WORLD_Q} value={world2} options={WORLD_OPTIONS} onChange={setWorld2} />
              {kSlider(k2, setK2)}
              {more}
            </>
          ) : (
            <>
              <Choice question={WORLD_Q} value={world3} options={WORLD_OPTIONS} onChange={setWorld3} />
              {kSlider(k3, setK3)}
              <Slider question={SHARE_Q} value={share} output={`${share} %`} min={1} max={30} step={1} ends={["1 %", "30 %"]} onChange={setShare} />
              {more}
            </>
          )}>
          {part === "who" ? <><LofMap world={world} k={k} method={method} flags={topFlags(world, k, method)} /><LofLegend method={method} /></>
            : part === "k" ? <KCurve world={world2} k={k2} />
              : <><LofMap world={world3} k={k3} method="lof" flags={flags3} /><LofLegend /></>}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={LOF_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("method") && <Choice question={METHOD_Q} value={knobs.method} options={METHOD_OPTIONS} onChange={(next) => set({ method: next })} />}
              {challenge.offers.includes("k") && <Choice question={K_Q} value={knobs.k} options={K_OPTIONS} onChange={(next) => set({ k: next })} />}
              {challenge.offers.includes("rule") && <Choice question={RULE_Q} value={knobs.rule} options={RULE_OPTIONS} onChange={(next) => set({ rule: next })} />}
            </>
          )} />
      )}
      memo={() => <LofMemo />} />
  );
}

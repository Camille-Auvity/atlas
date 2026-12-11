import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { count, ISO_CHALLENGES, isoRun, spotRow, TREE_COUNTS, type Spot } from "../lib/challenges/isolation";
import { alertQuality, averagePath, cutsToIsolate, flagTop, pathLength, scoreOfPath, type World } from "../lib/demos/isolation";
import { fixed, num } from "../lib/format";
import { tr } from "../lib/i18n";
import { alertsReading, isolationReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { IsolationLesson } from "./isolation/Lesson";
import { IsolationMemo } from "./isolation/Memo";
import { ASK, PARTS, percent, RULE_OPTIONS, RULE_Q, SHARE_Q, SPOT_OPTIONS, SPOT_Q, SUB_OPTIONS, SUB_Q, TREES, TREES_Q, WORLD_OPTIONS, WORLD_Q, type Part } from "./isolation/settings";
import { usePathMaps } from "./isolation/maps";
import { Challenged, IsolationLegend, IsolationPair, ScoreMap } from "./isolation/views";

export default function IsolationForest(): JSX.Element {
  useDocumentTitle(tr("Atlas — Isolation forest", "Atlas — Isolation forest"));

  const [part, setPart] = useState<Part>("isolate");
  const [spot, setSpot] = useState<Spot>("far");
  const [size, setSize] = useState(20);
  const [subsample, setSubsample] = useState(256);
  const [world, setWorld] = useState<World>("group");
  const [subsample2, setSubsample2] = useState(256);
  const [share, setShare] = useState(12);
  const [broken, setBroken] = useState(() => untouched(ISO_CHALLENGES));

  const run = isoRun({ world: "round", trees: TREES, subsample });
  const run2 = isoRun({ world, trees: TREES, subsample: subsample2 });
  const maps2 = usePathMaps(run2);
  const point = run.rows[spotRow(spot)].x;
  const paths = run.forest.trees.slice(0, size).map((t) => pathLength(t, point));
  const meanPath = paths.reduce((s, v) => s + v, 0) / size;
  const flags = flagTop(run2.scores, share / 100);
  const quality = alertQuality(flags, run2.anomalies);
  const reset = () => {
    setSpot("far");
    setSize(20);
    setSubsample(256);
    setWorld("group");
    setSubsample2(256);
    setShare(12);
  };
  const more = (
    <details className="more">
      <summary>{tr("Un autre réglage", "More settings")}</summary>
      <div className="control-block row"><button type="button" className="btn small" onClick={reset}>{tr("Réinitialiser", "Reset")}</button></div>
    </details>
  );

  return (
    <FicheLayers to="/isolation-forest" title={tr("Isolation forest", "Isolation forest")} minutes={14}
      lead={tr("Repérer les points inhabituels sans étiquette : des arbres coupent au hasard de petits échantillons, et un point que peu de coupes suffisent à isoler est une anomalie. Un score à lire avec prudence : il classe, il ne dit pas où s’arrêter.",
        "Spot unusual points without labels: trees cut small samples at random, and a point that few cuts are enough to isolate is an anomaly. A score to read with care: it ranks, it does not say where to stop.")}
      goals={[
        tr("comprendre pourquoi une anomalie s’isole en peu de coupes ;", "understand why an anomaly is isolated in few cuts;"),
        tr("lire le score, et voir ce que changent le nombre d’arbres et la taille des échantillons ;", "read the score, and see what the number of trees and the size of the samples change;"),
        tr("savoir où mettre le seuil d’alerte, et pourquoi ce n’est pas 0,5.", "know where to put the alert threshold, and why it is not 0.5."),
      ]}
      needs={[{ to: "/foret-aleatoire", name: tr("Forêt aléatoire", "Random forest") }, { to: "/extra-trees", name: tr("Extra-trees", "Extra-trees") }]}
      lesson={(go) => <IsolationLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
          result={part === "isolate" ? (
            <ResultCard headline={[tr("Score du point", "Score of the point"), num(scoreOfPath(meanPath, run.forest.subsample), 2)]}
              reading={isolationReading({ score: scoreOfPath(meanPath, run.forest.subsample), meanPath, average: averagePath(run.forest.subsample), trees: size })}
              figures={[
                [tr("Coupes en moyenne", "Cuts on average"), num(meanPath, 1)],
                [tr("Point moyen, c(ψ)", "Average point, c(ψ)"), num(averagePath(run.forest.subsample), 1)],
                [tr(`Coupes dans l’arbre n° ${size}`, `Cuts in tree no. ${size}`), String(cutsToIsolate(run.forest.trees[size - 1], point).cuts)],
                [tr("AUC du classement", "AUC of the ranking"), fixed(run.history[size - 1], 3)],
              ]} />
          ) : (
            <ResultCard headline={[tr("Alertes justes", "Alerts that are right"), percent(quality.precision)]}
              reading={alertsReading({ alerts: quality.alerts, precision: quality.precision, recall: quality.recall, planted: run2.planted })}
              figures={[
                [tr("Alertes", "Alerts"), count(quality.alerts)],
                [tr("Anomalies retrouvées", "Anomalies found"), percent(quality.recall)],
                [tr("Anomalies plantées", "Planted anomalies"), `${run2.planted} / ${run2.rows.length}`],
                ["AUC", fixed(run2.auc, 3)],
              ]} />
          )}
          controls={part === "isolate" ? (
            <>
              <Choice question={SPOT_Q} value={spot} options={SPOT_OPTIONS} onChange={setSpot} />
              <Slider question={TREES_Q} value={size} output={String(size)} min={1} max={TREES} step={1} ends={["1", String(TREES)]} onChange={setSize} />
              <Choice question={SUB_Q} value={subsample} options={SUB_OPTIONS} onChange={setSubsample} />
              {more}
            </>
          ) : (
            <>
              <Choice question={WORLD_Q} value={world} options={WORLD_OPTIONS} onChange={setWorld} />
              <Choice question={SUB_Q} value={subsample2} options={SUB_OPTIONS} onChange={setSubsample2} />
              <Slider question={SHARE_Q} value={share} output={`${share} %`} min={1} max={30} step={1} ends={["1 %", "30 %"]} onChange={setShare} />
              {more}
            </>
          )}>
          {part === "isolate"
            ? <IsolationPair run={run} size={size} spot={spot} />
            : <><ScoreMap run={run2} maps={maps2} size={TREES} flags={flags} bare={false} /><IsolationLegend alerts /></>}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={ISO_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("subsample") && <Choice question={SUB_Q} value={knobs.subsample} options={SUB_OPTIONS} onChange={(next) => set({ subsample: next })} />}
              {challenge.offers.includes("trees") && <Choice question={TREES_Q} value={knobs.trees} options={TREE_COUNTS.map((v): [number, string] => [v, String(v)])} onChange={(next) => set({ trees: next })} />}
              {challenge.offers.includes("rule") && <Choice question={RULE_Q} value={knobs.rule} options={RULE_OPTIONS} onChange={(next) => set({ rule: next })} />}
            </>
          )} />
      )}
      memo={() => <IsolationMemo />} />
  );
}

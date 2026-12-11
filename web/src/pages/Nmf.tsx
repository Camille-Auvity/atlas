import { useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Slider } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { errorCurve, FIRST_RANK, fit, FULL, NMF_CHALLENGES, pcaRun, percent, RANKS, ROUNDS, TRUE_PARTS } from "../lib/challenges/nmf";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { partsReading, rankReading, versusReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { NmfLesson } from "./nmf/Lesson";
import { NmfMemo } from "./nmf/Memo";
import { ASK, PARTS, RANK_ENDS, RANK_Q, ROUNDS_ENDS, ROUNDS_Q, type Part } from "./nmf/settings";
import { Challenged, PartsStage, RankStage, VersusStage } from "./nmf/views";

/** A slider that walks a list of round values. */
const walk = (question: string, list: number[], value: number, ends: [string, string], onChange: (next: number) => void) => (
  <Slider question={question} value={list.indexOf(value)} output={String(value)} min={0} max={list.length - 1} ends={ends} onChange={(i) => onChange(list[i])} />
);

export default function Nmf(): JSX.Element {
  useDocumentTitle(tr("Atlas — NMF", "Atlas — NMF"));

  const [part, setPart] = useState<Part>("parts");
  const [r, setR] = useState(FIRST_RANK);
  const [rounds, setRounds] = useState(50);
  const [broken, setBroken] = useState(() => untouched(NMF_CHALLENGES));

  const result = () => {
    if (part === "parts") {
      const run = fit(r, rounds);
      return (
        <ResultCard wide headline={[tr("Composantes lisibles", "Readable components"), percent(run.readable)]}
          reading={partsReading({ r, parts: TRUE_PARTS, readable: run.readable, recovered: run.recovered, rounds })}
          figures={[
            [tr("Barres retrouvées", "Bars recovered"), percent(run.recovered)],
            [tr("Erreur de reconstruction", "Reconstruction error"), num(run.error, 3)],
            [tr("Barres réelles", "Real bars"), String(TRUE_PARTS)],
          ]} />
      );
    }
    if (part === "versus") {
      const run = fit(r, FULL);
      const p = pcaRun(r);
      return (
        <ResultCard wide headline={[tr("Poids négatif des composantes de PCA", "Negative weight of the PCA components"), percent(p.negative)]}
          reading={versusReading({ nmfError: run.error, pcaError: p.error, negative: p.negative, nmfReadable: run.readable, pcaReadable: 0 })}
          figures={[
            [tr("Erreur : NMF, PCA", "Error: NMF, PCA"), `${num(run.error, 3)} ; ${num(p.error, 3)}`],
            [tr("Composantes lisibles : NMF", "Readable components: NMF"), percent(run.readable)],
            [tr("Composantes lisibles : PCA", "Readable components: PCA"), "0 %"],
          ]} />
      );
    }
    const run = fit(r, FULL);
    const c = errorCurve();
    const at = RANKS.indexOf(r);
    return (
      <ResultCard wide headline={[tr("Erreur de reconstruction", "Reconstruction error"), num(run.error, 3)]}
        reading={rankReading({ r, error: run.error, before: at > 0 ? c.nmf[at - 1] : null, last: c.nmf[c.nmf.length - 1], readable: run.readable })}
        figures={[
          [tr("Composantes lisibles", "Readable components"), percent(run.readable)],
          [tr("Barres retrouvées", "Bars recovered"), percent(run.recovered)],
          [tr("Erreur de PCA, au même nombre", "PCA's error, at the same number"), num(c.pca[at], 3)],
        ]} />
    );
  };

  return (
    <FicheLayers to="/nmf" title={tr("NMF", "NMF")} minutes={20}
      lead={tr("Une table de nombres positifs écrite comme une somme de parties positives : des composantes que l’on peut lire, là où celles de PCA se compensent.", "A table of positive numbers written as a sum of positive parts: components that can be read, where those of PCA cancel each other out.")}
      goals={[
        tr("comprendre ce que gagne et ce que perd NMF face à PCA : des parties lisibles contre une reconstruction un peu moins bonne ;", "understand what NMF gains and loses against PCA: readable parts against a slightly worse reconstruction;"),
        tr("suivre des mises à jour qui ne font que multiplier, et voir les composantes se resserrer sur les parties ;", "follow updates that only multiply, and see the components tighten onto the parts;"),
        tr("choisir le nombre de composantes au coude de l’erreur, et savoir ce que change l’analyse de facteurs.", "choose the number of components at the elbow of the error, and know what factor analysis changes."),
      ]}
      needs={[{ to: "/acp", name: "PCA" }]}
      lesson={(go) => <NmfLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()}
          controls={(
            <>
              {walk(RANK_Q, RANKS, r, RANK_ENDS, setR)}
              {part === "parts" && walk(ROUNDS_Q, ROUNDS, rounds, ROUNDS_ENDS, setRounds)}
            </>
          )}>
          {part === "parts" ? <PartsStage r={r} rounds={rounds} />
            : part === "versus" ? <VersusStage r={r} />
              : <RankStage r={r} />}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={NMF_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("rank") && walk(RANK_Q, RANKS, knobs.rank, RANK_ENDS, (rank) => set({ rank }))}
              {challenge.offers.includes("rounds") && walk(ROUNDS_Q, ROUNDS, knobs.rounds, ROUNDS_ENDS, (n) => set({ rounds: n }))}
            </>
          )} />
      )}
      memo={() => <NmfMemo />} />
  );
}

import { useMemo, useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { BORROWERS, KNN_CHALLENGES } from "../lib/challenges/knn";
import { errorsByK, nearest } from "../lib/demos/knn";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { chooseReading, dimensionReading, neighbourReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { KnnLesson } from "./knn/Lesson";
import { KnnMemo } from "./knn/Memo";
import {
  ADDED, ASK, COLUMNS_Q, defaultShare, errorCurves, FIRST_CLIENT, FIRST_K, K_ENDS, K_Q, MOST_K, ODD, PARTS, percent, SPLIT_Q, sweep, WRITE_Q, X1_Q, X2_Q, type Part,
} from "./knn/settings";
import { Challenged, ByAddedColumns, ErrorsByK, Neighbours } from "./knn/views";

export default function NearestNeighbours(): JSX.Element {
  useDocumentTitle(tr("Atlas — k plus proches voisins", "Atlas — k-nearest neighbors"));

  const [part, setPart] = useState<Part>("look");
  const [client, setClient] = useState<[number, number]>(FIRST_CLIENT);
  const [k, setK] = useState(FIRST_K);
  const [added, setAdded] = useState(0);
  const [broken, setBroken] = useState(() => untouched(KNN_CHALLENGES));

  const close = useMemo(() => nearest(BORROWERS.train, client, k), [client, k]);
  const defaults = close.filter((n) => BORROWERS.train[n.index].y === 1).length;
  const share = defaults / k;
  const [trainError, testError] = useMemo(
    () => [errorsByK(BORROWERS.train, BORROWERS.train, [k])[0], errorsByK(BORROWERS.train, BORROWERS.test, [k])[0]], [k]);

  const askK = <Slider question={K_Q} value={k} output={String(k)} min={1} max={MOST_K} step={2} ends={K_ENDS} onChange={setK} />;

  const result = () => {
    if (part === "look") {
      return (
        <ResultCard wide headline={[tr("Probabilité de défaut estimée", "Estimated probability of default"), percent(share, 0)]} reading={neighbourReading({ share, k })}
          figures={[
            [tr("Voisins en défaut", "Neighbors in default"), tr(`${defaults} sur ${k}`, `${defaults} out of ${k}`)],
            [tr("Distance du plus éloigné", "Distance of the farthest"), num(close[close.length - 1].distance, 3)],
            [tr("Erreur sur de nouveaux clients", "Error on new clients"), percent(testError)],
            [tr("Erreur sur l’entraînement", "Error on the training set"), percent(trainError)],
          ]} />
      );
    }
    if (part === "choose") {
      const { train, validated, fresh, best } = errorCurves();
      const at = ODD.indexOf(k);
      return (
        <ResultCard wide headline={[tr("Erreur sur de nouveaux clients", "Error on new clients"), percent(fresh[at])]}
          reading={chooseReading({ k, best, error: fresh[at], reference: fresh[ODD.indexOf(best)] })}
          figures={[
            [tr("Sur l’entraînement", "On the training set"), percent(train[at])],
            [tr("Par validation croisée", "By cross-validation"), percent(validated[at])],
            [tr("Choisi par validation croisée", "Chosen by cross-validation"), String(best)],
            [tr("Son erreur sur de nouveaux clients", "Its error on new clients"), percent(fresh[ODD.indexOf(best)])],
          ]} />
      );
    }
    const { error, near } = sweep();
    return (
      <ResultCard wide headline={[tr("Erreur sur de nouveaux clients", "Error on new clients"), percent(error[added])]}
        reading={dimensionReading({ extra: ADDED[added], near: near[added] })}
        figures={[
          [tr("Colonnes en tout", "Columns in all"), String(2 + ADDED[added])],
          [tr("Plus proche voisin, en part de la distance moyenne", "Nearest neighbor, as a share of the average distance"), percent(near[added], 0)],
          [tr("Toujours répondre « sans défaut »", "Always answering “no default”"), percent(defaultShare)],
        ]} />
    );
  };

  return (
    <FicheLayers to="/k-plus-proches-voisins" title={tr("k plus proches voisins", "k-nearest neighbors")} minutes={17}
      lead={tr("Pour juger un cas nouveau, regardez les cas anciens qui lui ressemblent le plus. Aucune forme n’est imposée aux données : tout repose sur ce que « proche » veut dire.",
        "To judge a new case, look at the past cases most like it. No shape is imposed on the data: everything rests on what “close” means.")}
      goals={[
        tr("faire voter les k plus proches voisins, et lire la probabilité qui en sort ;", "let the k nearest neighbors vote, and read the probability that comes out;"),
        tr("choisir k : assez de voisins pour ignorer le bruit, pas assez pour effacer la forme ;", "choose k: enough neighbors to ignore the noise, not so many that the shape is erased;"),
        tr("voir ce que cassent les unités, les colonnes inutiles et le mélange du temps.", "see what units, useless columns and the shuffling of time break."),
      ]}
      needs={[{ to: "/train-test", name: tr("Train / test", "Train / test") }, { to: "/mise-a-l-echelle", name: tr("Mise à l’échelle des variables", "Feature scaling") }]}
      lesson={(go) => <KnnLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()}
          controls={part === "look" ? (
            <>
              {askK}
              <Slider question={X1_Q} value={client[0]} output={num(client[0], 2)} min={0} max={1} step={0.01} onChange={(next) => setClient([next, client[1]])} />
              <Slider question={X2_Q} value={client[1]} output={num(client[1], 2)} min={0} max={1} step={0.01} onChange={(next) => setClient([client[0], next])} />
            </>
          ) : part === "choose" ? askK : (
            <Slider question={COLUMNS_Q} value={added} output={String(ADDED[added])} min={0} max={ADDED.length - 1} ends={[tr("aucune", "none"), String(ADDED[ADDED.length - 1])]} onChange={setAdded} />
          )}>
          {part === "look" ? <Neighbours client={client} k={k} onSelect={setClient} /> : part === "choose" ? <ErrorsByK k={k} onSelect={setK} /> : <ByAddedColumns added={added} />}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={KNN_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("standard") && (
                <Choice question={WRITE_Q} value={knobs.standard} options={[[false, tr("telles qu’écrites", "as written")], [true, tr("standardisées", "standardized")]]} onChange={(next) => set({ standard: next })} />
              )}
              {challenge.offers.includes("k") && (
                <Slider question={K_Q} value={knobs.k} output={String(knobs.k)} min={1} max={MOST_K} step={2} ends={K_ENDS} onChange={(next) => set({ k: next })} />
              )}
              {challenge.offers.includes("split") && (
                <Choice question={SPLIT_Q} value={knobs.split} options={[["random", tr("au hasard", "at random")], ["time", tr("les derniers", "the last ones")]]} onChange={(next) => set({ split: next })} />
              )}
            </>
          )} />
      )}
      memo={() => <KnnMemo />} />
  );
}

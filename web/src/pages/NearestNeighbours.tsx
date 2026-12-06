import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { ByColumns, ErrorByK, NeighbourChart, TimeChart } from "../components/lab/knnCharts";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { BORROWERS, HISTORY, KNN_CHALLENGES, knnRun, type KnnChallenge, type KnnKnobs } from "../lib/challenges/knn";
import { crossValidatedErrors, errorsByK, nearest, nearness, voteMap, withNoise } from "../lib/demos/knn";
import { num, percentOf } from "../lib/format";
import { tr } from "../lib/i18n";
import { chooseReading, dimensionReading, neighbourReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "look", name: tr("Regarder les voisins", "Look at the neighbors") }, { id: "choose", name: tr("Choisir k", "Choose k") },
  { id: "dimension", name: tr("La malédiction de la dimension", "The curse of dimensionality") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  look: tr("Un nouveau client demande un prêt. Touchez le plan pour le déplacer : les k anciens clients les plus proches votent.",
    "A new client asks for a loan. Touch the map to move them: the k closest past clients vote."),
  choose: tr("Combien de voisins consulter ? Touchez la courbe, ou réglez k, et comparez les trois erreurs.",
    "How many neighbors to consult? Touch the curve, or set k, and compare the three errors."),
  dimension: tr("On ajoute à chaque client des colonnes tirées au hasard, sans aucun rapport avec le défaut. La distance, elle, les compte.",
    "We add to each client columns drawn at random, with no relation to default. Distance, however, counts them."),
};
const CELLS = 40;
const ODD = Array.from({ length: 100 }, (_, i) => 2 * i + 1);
const MOST_K = ODD[ODD.length - 1];
/** The numbers of columns of pure chance that are tried, with this many neighbours. */
const ADDED = [0, 1, 2, 3, 5, 8, 12, 18, 25, 35, 50];
const SWEEP_K = 15;

const percent = (v: number, digits = 1) => percentOf(v, digits);
const defaultShare = BORROWERS.test.filter((r) => r.y === 1).length / BORROWERS.test.length;

let curves: { train: number[]; validated: number[]; fresh: number[]; best: number } | null = null;
/** The three errors of every odd k; computed once, when first looked at. */
function errorCurves() {
  if (!curves) {
    const validated = crossValidatedErrors(BORROWERS.train, ODD, 5);
    curves = {
      train: errorsByK(BORROWERS.train, BORROWERS.train, ODD),
      validated,
      fresh: errorsByK(BORROWERS.train, BORROWERS.test, ODD),
      best: ODD[validated.indexOf(Math.min(...validated))],
    };
  }
  return curves;
}

let swept: { error: number[]; near: number[] } | null = null;
/** Error and nearness with more and more columns of pure chance: each step keeps the columns of the one before. */
function sweep() {
  if (!swept) {
    const most = ADDED[ADDED.length - 1];
    const train = withNoise(BORROWERS.train, most, 21);
    const test = withNoise(BORROWERS.test, most, 22);
    const cut = (rows: typeof train, extra: number) => rows.map((r) => ({ y: r.y, x: r.x.slice(0, 2 + extra) }));
    swept = {
      error: ADDED.map((extra) => errorsByK(cut(train, extra), cut(test, extra), [SWEEP_K])[0]),
      near: ADDED.map((extra) => nearness(cut(train, extra), cut(test, extra))),
    };
  }
  return swept;
}

function MapLegend(): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: CORAL }} /><b>{tr("défaut, ou zone où le vote dit « défaut »", "default, or area where the vote says “default”")}</b></span>
      <span><i style={{ background: SKY }} /><b>{tr("sans défaut", "no default")}</b></span>
    </div>
  );
}

/** The chart of a challenge: the vote over the borrowers, or the history and its predictions. */
function Challenged({ challenge, knobs }: { challenge: KnnChallenge; knobs: KnnKnobs }): JSX.Element {
  const run = knnRun(challenge.id, knobs);
  const cells = useMemo(() => {
    if (run.kind !== "map") return [];
    return voteMap(BORROWERS.train.map((r) => ({ y: r.y, x: run.view(r.x) })), run.k, CELLS, run.view);
  }, [run]);
  if (run.kind === "time") {
    return (
      <>
        <TimeChart actual={run.actual} predicted={run.predicted} />
        <div className="legend">
          <span><i style={{ background: MINT }} /><b>{tr("l’indice", "the index")}</b></span>
          <span><i style={{ background: CORAL }} /><b>{tr("les prédictions sur les mois de test", "the predictions on the test months")}</b></span>
        </div>
        <p className="muted small-text">{tr(`${HISTORY.length} mois simulés, dont un quart de test. Les deux colonnes, indice des prix et taux long, sont standardisées.`, `${HISTORY.length} simulated months, a quarter of them test. The two columns, price index and long rate, are standardized.`)}</p>
      </>
    );
  }
  return (
    <>
      <NeighbourChart rows={BORROWERS.train} cells={cells} />
      <MapLegend />
    </>
  );
}

export default function NearestNeighbours(): JSX.Element {
  useDocumentTitle(tr("Atlas — k plus proches voisins", "Atlas — k-nearest neighbors"));

  const [part, setPart] = useState<Part>("look");
  const [client, setClient] = useState<[number, number]>([0.72, 0.62]);
  const [k, setK] = useState(15);
  const [added, setAdded] = useState(0);
  const [broken, setBroken] = useState(() => untouched(KNN_CHALLENGES));

  const close = useMemo(() => nearest(BORROWERS.train, client, k), [client, k]);
  const defaults = close.filter((n) => BORROWERS.train[n.index].y === 1).length;
  const share = defaults / k;
  const cells = useMemo(() => voteMap(BORROWERS.train, k, CELLS), [k]);
  const [trainError, testError] = useMemo(
    () => [errorsByK(BORROWERS.train, BORROWERS.train, [k])[0], errorsByK(BORROWERS.train, BORROWERS.test, [k])[0]], [k]);
  const five = nearest(BORROWERS.train, client, 5);
  const fiveDefaults = five.filter((n) => BORROWERS.train[n.index].y === 1).length;

  const askK = (
    <Slider question={tr("Combien de voisins consulter (k) ?", "How many neighbors to consult (k)?")} value={k} output={String(k)} min={1} max={MOST_K} step={2}
      ends={[tr("un seul", "only one"), tr("presque tous", "almost all")]} onChange={setK} />
  );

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

  const chart = () => {
    if (part === "look") {
      return (
        <>
          <NeighbourChart rows={BORROWERS.train} cells={cells} client={client} neighbours={close} onSelect={setClient} />
          <MapLegend />
          <p className="muted small-text">{tr(`${BORROWERS.train.length} anciens clients simulés, décrits par deux caractéristiques entre 0 et 1. Le losange est le nouveau client ; le cercle va jusqu’à son voisin le plus éloigné.`,
            `${BORROWERS.train.length} simulated past clients, described by two features between 0 and 1. The diamond is the new client; the circle reaches its farthest neighbor.`)}</p>
        </>
      );
    }
    if (part === "choose") {
      const { train, validated, fresh, best } = errorCurves();
      return (
        <>
          <ErrorByK ks={ODD} train={train} validated={validated} fresh={fresh} k={k} best={best} onSelect={setK} />
          <div className="legend">
            <span><i style={{ background: CORAL }} /><b>{tr(`sur ${BORROWERS.test.length} nouveaux clients`, `on ${BORROWERS.test.length} new clients`)}</b></span>
            <span><i style={{ background: AMBER }} /><b>{tr("par validation croisée, et le k qu’elle choisit", "by cross-validation, and the k it chooses")}</b></span>
            <span><i style={{ background: SKY }} /><b>{tr("sur l’entraînement", "on the training set")}</b></span>
            <span><i style={{ background: TEXT }} /><b>{tr("votre k", "your k")}</b></span>
          </div>
          <p className="muted small-text">{tr(`La validation croisée en 5 plis n’utilise que les ${BORROWERS.train.length} clients d’entraînement. L’axe des k est logarithmique.`, `The 5-fold cross-validation uses only the ${BORROWERS.train.length} training clients. The k axis is logarithmic.`)}</p>
        </>
      );
    }
    const { error, near } = sweep();
    return (
      <>
        <p className="muted small-text">{tr(`La part des nouveaux clients mal classés, avec ${SWEEP_K} voisins :`, `The share of new clients misclassified, with ${SWEEP_K} neighbors:`)}</p>
        <ByColumns label={tr("L’erreur selon le nombre de colonnes ajoutées", "The error by number of columns added")} counts={ADDED} values={error} at={added} top={0.6}
          reference={defaultShare} referenceName={tr("toujours « sans défaut »", "always “no default”")} />
        <p className="muted small-text">{tr("La distance au plus proche voisin, rapportée à la distance moyenne à un client :", "The distance to the nearest neighbor, relative to the average distance to a client:")}</p>
        <ByColumns label={tr("La proximité du plus proche voisin selon le nombre de colonnes ajoutées", "The closeness of the nearest neighbor by number of columns added")} counts={ADDED} values={near} at={added} top={1}
          reference={1} referenceName={tr("aussi loin qu’un client quelconque", "as far as any client")} />
      </>
    );
  };

  return (
    <ThreeMoments to="/k-plus-proches-voisins" title={tr("k plus proches voisins", "k-nearest neighbors")}
      lead={tr("Pour juger un cas nouveau, regardez les cas anciens qui lui ressemblent le plus. Aucune forme n’est imposée aux données : tout repose sur ce que « proche » veut dire.",
        "To judge a new case, look at the past cases most like it. No shape is imposed on the data: everything rests on what “close” means.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()}
          controls={part === "look" ? (
            <>
              {askK}
              <Slider question={tr("Première caractéristique du nouveau client (x₁)", "First feature of the new client (x₁)")} value={client[0]} output={num(client[0], 2)} min={0} max={1} step={0.01}
                onChange={(next) => setClient([next, client[1]])} />
              <Slider question={tr("Seconde caractéristique (x₂)", "Second feature (x₂)")} value={client[1]} output={num(client[1], 2)} min={0} max={1} step={0.01}
                onChange={(next) => setClient([client[0], next])} />
            </>
          ) : part === "choose" ? askK : (
            <Slider question={tr("Combien de colonnes sans rapport ajouter ?", "How many unrelated columns to add?")} value={added} output={String(ADDED[added])} min={0} max={ADDED.length - 1}
              ends={[tr("aucune", "none"), String(ADDED[ADDED.length - 1])]} onChange={setAdded} />
          )}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={KNN_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("standard") && (
                <Choice question={tr("Comment écrire les deux colonnes ?", "How to write the two columns?")} value={knobs.standard} options={[[false, tr("telles qu’écrites", "as written")], [true, tr("standardisées", "standardized")]]} onChange={(next) => set({ standard: next })} />
              )}
              {challenge.offers.includes("k") && (
                <Slider question={tr("Combien de voisins consulter (k) ?", "How many neighbors to consult (k)?")} value={knobs.k} output={String(knobs.k)} min={1} max={MOST_K} step={2}
                  ends={[tr("un seul", "only one"), tr("presque tous", "almost all")]} onChange={(next) => set({ k: next })} />
              )}
              {challenge.offers.includes("split") && (
                <Choice question={tr("Comment choisir les mois de test ?", "How to choose the test months?")} value={knobs.split} options={[["random", tr("au hasard", "at random")], ["time", tr("les derniers", "the last ones")]]} onChange={(next) => set({ split: next })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "Les k plus proches voisins n’estiment aucun paramètre : un cas nouveau reçoit ce qu’ont reçu les k cas passés les plus semblables.",
            "k règle la souplesse : petit, la frontière suit le bruit ; grand, elle s’aplatit vers la réponse majoritaire. Il se choisit par validation.",
            "La distance dépend des unités : standardisez les colonnes, avec les moyennes et écarts-types de l’entraînement.",
            "Avec beaucoup de variables, les « plus proches » voisins ne sont plus proches : c’est la malédiction de la dimension.",
          ], [
            "k-nearest neighbors estimates no parameter: a new case receives what the k most similar past cases received.",
            "k sets the flexibility: small, the boundary follows the noise; large, it flattens toward the majority answer. It is chosen by validation.",
            "Distance depends on units: standardize the columns, with the means and standard deviations of the training set.",
            "With many features, the “nearest” neighbors are no longer near: that is the curse of dimensionality.",
          ])}
          source={tr(
            <>Introduction to Machine Learning : la méthode sans paramètres (séance 1), la standardisation des méthodes à distance, la malédiction de la dimension et le test chronologique. Clients et historique simulés, calculs en JavaScript dans votre navigateur.{" "}
              <Link to="/validation-croisee">Voir aussi la validation croisée</Link></>,
            <>Introduction to Machine Learning: the method with no parameters (session 1), the standardization of distance-based methods, the curse of dimensionality and the chronological test. Simulated clients and history, computed in JavaScript in your browser.{" "}
              <Link to="/validation-croisee">See also cross-validation</Link></>)}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Un client demande un prêt. On cherche, parmi les anciens clients, les dix qui lui ressemblent le plus, et on regarde combien n’ont pas remboursé : c’est l’estimation de son risque.",
              "A client asks for a loan. Among the past clients, you look for the ten most like them, and see how many did not repay: that is the estimate of their risk.")}</p>
            <p>{tr("Aucune droite, aucune courbe n’est supposée. La seule hypothèse : des clients proches se comportent de façon proche.",
              "No line, no curve is assumed. The only assumption: clients who are close behave in close ways.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>p̂(x) = (1/k) Σ yᵢ</>} name={tr("la part de défauts parmi les k voisins", "the share of defaults among the k neighbors")} value={`${defaults} / ${k}`} color={CORAL} />
              <span>,</span>
              <Term expr={<>d = √((x₁ − x₁ᵢ)² + (x₂ − x₂ᵢ)²)</>} name={tr("la distance au voisin le plus éloigné", "the distance to the farthest neighbor")} value={num(close[close.length - 1].distance, 3)} color={AMBER} />
            </div>
            <p>{tr("La somme porte sur les k anciens clients les plus proches de x, où yᵢ vaut 1 si le client a fait défaut. Pour prédire un nombre plutôt qu’une classe, on fait la moyenne de leurs valeurs.",
              "The sum runs over the k past clients closest to x, where yᵢ is 1 if the client defaulted. To predict a number rather than a class, you average their values.")}</p>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
            <p>{tr(`Le nouveau client est en (${num(client[0], 2)} ; ${num(client[1], 2)}). Les cinq anciens clients les plus proches :`,
              `The new client is at (${num(client[0], 2)}, ${num(client[1], 2)}). The five closest past clients:`)}</p>
            <div className="panel hand">
              <table className="fit" aria-label={tr("Les cinq plus proches voisins à la main", "The five nearest neighbors by hand")}>
                <thead><tr><th scope="col">{tr("distance", "distance")}</th><th scope="col">{tr("défaut ?", "default?")}</th></tr></thead>
                <tbody>
                  {five.map((n) => <tr key={n.index}><td>{num(n.distance, 3)}</td><td>{BORROWERS.train[n.index].y === 1 ? tr("oui", "yes") : tr("non", "no")}</td></tr>)}
                </tbody>
              </table>
            </div>
            <p>{tr(`Il y a ${fiveDefaults} défaut${fiveDefaults > 1 ? "s" : ""} sur 5 : avec k = 5, la probabilité estimée est ${percent(fiveDefaults / 5, 0)}, et le client est classé « ${fiveDefaults > 2 ? "défaut" : "sans défaut"} ».`,
              `There ${fiveDefaults === 1 ? "is" : "are"} ${fiveDefaults} default${fiveDefaults === 1 ? "" : "s"} out of 5: with k = 5, the estimated probability is ${percent(fiveDefaults / 5, 0)}, and the client is classified “${fiveDefaults > 2 ? "default" : "no default"}”.`)}</p>
          </section>
          <section>
            <h2>{tr("Les pièges", "Pitfalls")}</h2>
            <p>{tr("Un revenu en euros et un taux d’endettement entre 0 et 1 ne pèsent pas pareil dans une distance : sans standardisation, le revenu décide seul. Et il n’y a pas d’entraînement, mais il faut garder tous les anciens cas et les parcourir à chaque nouvelle question.",
              "An income in euros and a debt ratio between 0 and 1 do not weigh the same in a distance: without standardization, income decides alone. And there is no training, but you have to keep all the past cases and scan them at every new question.")}</p>
            <p>{tr("Sur des données dans le temps, un test tiré au hasard trompe. L’exemple du cours prédit le niveau du S&P 500 à partir de l’indice des prix et du taux à 10 ans : R² = 0,993 avec un test au hasard, −1,27 avec un test chronologique (2009–2023). Le challenge « Mélanger le temps » refait cette expérience sur un historique simulé.",
              "On data over time, a randomly drawn test misleads. The course example predicts the level of the S&P 500 from the price index and the 10-year rate: R² = 0.993 with a random test, −1.27 with a chronological test (2009–2023). The “Shuffling time” challenge redoes this experiment on a simulated history.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}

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
import { fr } from "../lib/format";
import { chooseReading, dimensionReading, neighbourReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "look", name: "Regarder les voisins" }, { id: "choose", name: "Choisir k" }, { id: "dimension", name: "La malédiction de la dimension" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  look: "Un nouveau client demande un prêt. Touchez le plan pour le déplacer : les k anciens clients les plus proches votent.",
  choose: "Combien de voisins consulter ? Touchez la courbe, ou réglez k, et comparez les trois erreurs.",
  dimension: "On ajoute à chaque client des colonnes tirées au hasard, sans aucun rapport avec le défaut. La distance, elle, les compte.",
};
const CELLS = 40;
const ODD = Array.from({ length: 100 }, (_, i) => 2 * i + 1);
const MOST_K = ODD[ODD.length - 1];
/** The numbers of columns of pure chance that are tried, with this many neighbours. */
const ADDED = [0, 1, 2, 3, 5, 8, 12, 18, 25, 35, 50];
const SWEEP_K = 15;

const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;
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
      <span><i style={{ background: CORAL }} /><b>défaut, ou zone où le vote dit « défaut »</b></span>
      <span><i style={{ background: SKY }} /><b>sans défaut</b></span>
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
          <span><i style={{ background: MINT }} /><b>l’indice</b></span>
          <span><i style={{ background: CORAL }} /><b>les prédictions sur les mois de test</b></span>
        </div>
        <p className="muted small-text">{HISTORY.length} mois simulés, dont un quart de test. Les deux colonnes, indice des prix et taux long, sont standardisées.</p>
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
  useDocumentTitle("Atlas — k plus proches voisins");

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
    <Slider question="Combien de voisins consulter (k) ?" value={k} output={String(k)} min={1} max={MOST_K} step={2}
      ends={["un seul", "presque tous"]} onChange={setK} />
  );

  const result = () => {
    if (part === "look") {
      return (
        <ResultCard wide headline={["Probabilité de défaut estimée", percent(share, 0)]} reading={neighbourReading({ share, k })}
          figures={[
            ["Voisins en défaut", `${defaults} sur ${k}`],
            ["Distance du plus éloigné", fr(close[close.length - 1].distance, 3)],
            ["Erreur sur de nouveaux clients", percent(testError)],
            ["Erreur sur l’entraînement", percent(trainError)],
          ]} />
      );
    }
    if (part === "choose") {
      const { train, validated, fresh, best } = errorCurves();
      const at = ODD.indexOf(k);
      return (
        <ResultCard wide headline={["Erreur sur de nouveaux clients", percent(fresh[at])]}
          reading={chooseReading({ k, best, error: fresh[at], reference: fresh[ODD.indexOf(best)] })}
          figures={[
            ["Sur l’entraînement", percent(train[at])],
            ["Par validation croisée", percent(validated[at])],
            ["Choisi par validation croisée", String(best)],
            ["Son erreur sur de nouveaux clients", percent(fresh[ODD.indexOf(best)])],
          ]} />
      );
    }
    const { error, near } = sweep();
    return (
      <ResultCard wide headline={["Erreur sur de nouveaux clients", percent(error[added])]}
        reading={dimensionReading({ extra: ADDED[added], near: near[added] })}
        figures={[
          ["Colonnes en tout", String(2 + ADDED[added])],
          ["Plus proche voisin, en part de la distance moyenne", percent(near[added], 0)],
          ["Toujours répondre « sans défaut »", percent(defaultShare)],
        ]} />
    );
  };

  const chart = () => {
    if (part === "look") {
      return (
        <>
          <NeighbourChart rows={BORROWERS.train} cells={cells} client={client} neighbours={close} onSelect={setClient} />
          <MapLegend />
          <p className="muted small-text">{BORROWERS.train.length} anciens clients simulés, décrits par deux caractéristiques entre 0 et 1. Le losange est le nouveau client ; le cercle va jusqu’à son voisin le plus éloigné.</p>
        </>
      );
    }
    if (part === "choose") {
      const { train, validated, fresh, best } = errorCurves();
      return (
        <>
          <ErrorByK ks={ODD} train={train} validated={validated} fresh={fresh} k={k} best={best} onSelect={setK} />
          <div className="legend">
            <span><i style={{ background: CORAL }} /><b>sur {BORROWERS.test.length} nouveaux clients</b></span>
            <span><i style={{ background: AMBER }} /><b>par validation croisée, et le k qu’elle choisit</b></span>
            <span><i style={{ background: SKY }} /><b>sur l’entraînement</b></span>
            <span><i style={{ background: TEXT }} /><b>votre k</b></span>
          </div>
          <p className="muted small-text">La validation croisée en 5 plis n’utilise que les {BORROWERS.train.length} clients d’entraînement. L’axe des k est logarithmique.</p>
        </>
      );
    }
    const { error, near } = sweep();
    return (
      <>
        <p className="muted small-text">La part des nouveaux clients mal classés, avec {SWEEP_K} voisins :</p>
        <ByColumns label="L’erreur selon le nombre de colonnes ajoutées" counts={ADDED} values={error} at={added} top={0.6}
          reference={defaultShare} referenceName="toujours « sans défaut »" />
        <p className="muted small-text">La distance au plus proche voisin, rapportée à la distance moyenne à un client :</p>
        <ByColumns label="La proximité du plus proche voisin selon le nombre de colonnes ajoutées" counts={ADDED} values={near} at={added} top={1}
          reference={1} referenceName="aussi loin qu’un client quelconque" />
      </>
    );
  };

  return (
    <ThreeMoments to="/k-plus-proches-voisins" title="k plus proches voisins"
      lead="Pour juger un cas nouveau, regardez les cas anciens qui lui ressemblent le plus. Aucune forme n’est imposée aux données : tout repose sur ce que « proche » veut dire."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()}
          controls={part === "look" ? (
            <>
              {askK}
              <Slider question="Première caractéristique du nouveau client (x₁)" value={client[0]} output={fr(client[0], 2)} min={0} max={1} step={0.01}
                onChange={(next) => setClient([next, client[1]])} />
              <Slider question="Seconde caractéristique (x₂)" value={client[1]} output={fr(client[1], 2)} min={0} max={1} step={0.01}
                onChange={(next) => setClient([client[0], next])} />
            </>
          ) : part === "choose" ? askK : (
            <Slider question="Combien de colonnes sans rapport ajouter ?" value={added} output={String(ADDED[added])} min={0} max={ADDED.length - 1}
              ends={["aucune", String(ADDED[ADDED.length - 1])]} onChange={setAdded} />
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
                <Choice question="Comment écrire les deux colonnes ?" value={knobs.standard} options={[[false, "telles qu’écrites"], [true, "standardisées"]]} onChange={(next) => set({ standard: next })} />
              )}
              {challenge.offers.includes("k") && (
                <Slider question="Combien de voisins consulter (k) ?" value={knobs.k} output={String(knobs.k)} min={1} max={MOST_K} step={2}
                  ends={["un seul", "presque tous"]} onChange={(next) => set({ k: next })} />
              )}
              {challenge.offers.includes("split") && (
                <Choice question="Comment choisir les mois de test ?" value={knobs.split} options={[["random", "au hasard"], ["time", "les derniers"]]} onChange={(next) => set({ split: next })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "Les k plus proches voisins n’estiment aucun paramètre : un cas nouveau reçoit ce qu’ont reçu les k cas passés les plus semblables.",
            "k règle la souplesse : petit, la frontière suit le bruit ; grand, elle s’aplatit vers la réponse majoritaire. Il se choisit par validation.",
            "La distance dépend des unités : standardisez les colonnes, avec les moyennes et écarts-types de l’entraînement.",
            "Avec beaucoup de variables, les « plus proches » voisins ne sont plus proches : c’est la malédiction de la dimension.",
          ]}
          source={<>Introduction to Machine Learning : la méthode sans paramètres (séance 1), la standardisation des méthodes à distance, la malédiction de la dimension et le test chronologique. Clients et historique simulés, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/validation-croisee">Voir aussi la validation croisée</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Un client demande un prêt. On cherche, parmi les anciens clients, les dix qui lui ressemblent le plus, et on regarde combien n’ont pas remboursé : c’est l’estimation de son risque.</p>
            <p>Aucune droite, aucune courbe n’est supposée. La seule hypothèse : des clients proches se comportent de façon proche.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>p̂(x) = (1/k) Σ yᵢ</>} name="la part de défauts parmi les k voisins" value={`${defaults} / ${k}`} color={CORAL} />
              <span>,</span>
              <Term expr={<>d = √((x₁ − x₁ᵢ)² + (x₂ − x₂ᵢ)²)</>} name="la distance au voisin le plus éloigné" value={fr(close[close.length - 1].distance, 3)} color={AMBER} />
            </div>
            <p>La somme porte sur les k anciens clients les plus proches de x, où yᵢ vaut 1 si le client a fait défaut. Pour prédire un nombre plutôt qu’une classe, on fait la moyenne de leurs valeurs.</p>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Le nouveau client est en ({fr(client[0], 2)} ; {fr(client[1], 2)}). Les cinq anciens clients les plus proches :</p>
            <div className="panel hand">
              <table className="fit" aria-label="Les cinq plus proches voisins à la main">
                <thead><tr><th scope="col">distance</th><th scope="col">défaut ?</th></tr></thead>
                <tbody>
                  {five.map((n) => <tr key={n.index}><td>{fr(n.distance, 3)}</td><td>{BORROWERS.train[n.index].y === 1 ? "oui" : "non"}</td></tr>)}
                </tbody>
              </table>
            </div>
            <p>Il y a {fiveDefaults} défaut{fiveDefaults > 1 ? "s" : ""} sur 5 : avec k = 5, la probabilité estimée est {percent(fiveDefaults / 5, 0)}, et le client est classé « {fiveDefaults > 2 ? "défaut" : "sans défaut"} ».</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>Un revenu en euros et un taux d’endettement entre 0 et 1 ne pèsent pas pareil dans une distance : sans standardisation, le revenu décide seul. Et il n’y a pas d’entraînement, mais il faut garder tous les anciens cas et les parcourir à chaque nouvelle question.</p>
            <p>Sur des données dans le temps, un test tiré au hasard trompe. L’exemple du cours prédit le niveau du S&amp;P 500 à partir de l’indice des prix et du taux à 10 ans : R² = 0,993 avec un test au hasard, −1,27 avec un test chronologique (2009–2023). Le challenge « Mélanger le temps » refait cette expérience sur un historique simulé.</p>
          </section>
        </CourseSheet>
      )} />
  );
}

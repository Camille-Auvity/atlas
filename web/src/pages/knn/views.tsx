import { useMemo, type JSX } from "react";
import { ByColumns, ErrorByK, NeighbourChart, TimeChart } from "../../components/lab/knnCharts";
import { AMBER, CORAL, MINT, SKY, TEXT } from "../../components/lab/view";
import { BORROWERS, HISTORY, knnRun, type KnnChallenge, type KnnKnobs } from "../../lib/challenges/knn";
import { nearest, voteMap } from "../../lib/demos/knn";
import { tr } from "../../lib/i18n";
import { ADDED, CELLS, defaultShare, errorCurves, ODD, SWEEP_K, sweep } from "./settings";

export function MapLegend(): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: CORAL }} /><b>{tr("défaut, ou zone où le vote dit « défaut »", "default, or area where the vote says “default”")}</b></span>
      <span><i style={{ background: SKY }} /><b>{tr("sans défaut", "no default")}</b></span>
    </div>
  );
}

/** The borrowers, what the vote answers everywhere, and the neighbours of a new client one can move. */
export function Neighbours({ client, k, onSelect }: { client: [number, number]; k: number; onSelect?: (client: [number, number]) => void }): JSX.Element {
  const close = useMemo(() => nearest(BORROWERS.train, client, k), [client, k]);
  const cells = useMemo(() => voteMap(BORROWERS.train, k, CELLS), [k]);
  return (
    <>
      <NeighbourChart rows={BORROWERS.train} cells={cells} client={client} neighbours={close} onSelect={onSelect} />
      <MapLegend />
      <p className="muted small-text">{tr(`${BORROWERS.train.length} anciens clients simulés, décrits par deux caractéristiques entre 0 et 1. Le losange est le nouveau client ; le cercle va jusqu’à son voisin le plus éloigné.`,
        `${BORROWERS.train.length} simulated past clients, described by two features between 0 and 1. The diamond is the new client; the circle reaches its farthest neighbor.`)}</p>
    </>
  );
}

/** The three errors of every number of neighbours, and the one the reader stands on. */
export function ErrorsByK({ k, onSelect }: { k: number; onSelect: (k: number) => void }): JSX.Element {
  const { train, validated, fresh, best } = errorCurves();
  return (
    <>
      <ErrorByK ks={ODD} train={train} validated={validated} fresh={fresh} k={k} best={best} onSelect={onSelect} />
      <div className="legend">
        <span><i style={{ background: CORAL }} /><b>{tr(`sur ${BORROWERS.test.length} nouveaux clients`, `on ${BORROWERS.test.length} new clients`)}</b></span>
        <span><i className="dashed" style={{ background: AMBER }} /><b>{tr("par validation croisée, et le k qu’elle choisit", "by cross-validation, and the k it chooses")}</b></span>
        <span><i className="dotted" style={{ background: SKY }} /><b>{tr("sur l’entraînement", "on the training set")}</b></span>
        <span><i style={{ background: TEXT }} /><b>{tr("votre k", "your k")}</b></span>
      </div>
      <p className="muted small-text">{tr(`La validation croisée en 5 plis n’utilise que les ${BORROWERS.train.length} clients d’entraînement. L’axe des k est logarithmique.`, `The 5-fold cross-validation uses only the ${BORROWERS.train.length} training clients. The k axis is logarithmic.`)}</p>
    </>
  );
}

/** The error and the closeness of the nearest neighbour, as columns of pure chance are added. */
export function ByAddedColumns({ added }: { added: number }): JSX.Element {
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
}

/** The chart of a challenge: the vote over the borrowers, or the history and its predictions. */
export function Challenged({ challenge, knobs }: { challenge: KnnChallenge; knobs: KnnKnobs }): JSX.Element {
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

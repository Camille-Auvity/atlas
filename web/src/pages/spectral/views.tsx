import type { JSX } from "react";
import { DensityPlane } from "../../components/lab/dbscanCharts";
import { EmbeddingPlane, GraphKey, GraphPlane, SpectrumChart } from "../../components/lab/spectralCharts";
import { cloudOf, cutRun, graphRun, groupsIn, knobsOf, type Shape, type SpectralChallenge, type SpectralKnobs } from "../../lib/challenges/spectral";
import { tr } from "../../lib/i18n";
import { groupColour } from "./maps";
import type { Method } from "./settings";

/** The graph of the neighbours; the points are coloured by the true groups, or by the `k` groups spectral clustering finds. */
export function GraphStage({ shape, neighbours, k }: { shape: Shape; neighbours: number; k?: number }): JSX.Element {
  const g = graphRun(shape, neighbours);
  const colours = groupColour(k === undefined ? g.truth : cutRun(shape, neighbours, k).labels);
  return (
    <>
      <GraphPlane points={g.points} links={g.links} truth={g.truth} colour={colours}
        label={tr("Les points, reliés à leurs plus proches voisins", "The points, linked to their nearest neighbours")} />
      <GraphKey />
    </>
  );
}

/** The smallest eigenvalues, and every point on the first two eigenvectors. */
export function SpectrumStage({ shape, neighbours }: { shape: Shape; neighbours: number }): JSX.Element {
  const g = graphRun(shape, neighbours);
  const c = cutRun(shape, neighbours, groupsIn(shape));
  return (
    <>
      <SpectrumChart values={g.values} label={tr("Les dix plus petites valeurs propres du Laplacien du graphe", "The ten smallest eigenvalues of the graph's Laplacian")} />
      <p className="muted small-text">{tr("Vert : presque nulle, un morceau du graphe. En dessous : chaque point sur les deux premiers vecteurs propres (couleur : le vrai groupe).", "Green: almost null, one piece of the graph. Below: each point on the first two eigenvectors (colour: the true group).")}</p>
      <EmbeddingPlane embedding={c.embedding} colour={groupColour(g.truth)}
        label={tr("Les points sur les deux premiers vecteurs propres", "The points on the first two eigenvectors")} />
    </>
  );
}

/** The groups found by k-means on the points, or on the eigenvectors. */
export function CutStage({ shape, neighbours, k, method }: { shape: Shape; neighbours: number; k?: number; method: Method }): JSX.Element {
  const c = cutRun(shape, neighbours, k ?? groupsIn(shape));
  const labels = method === "spectral" ? c.labels : c.plainLabels;
  return (
    <DensityPlane points={cloudOf(shape).points} mark={() => "core"} colour={groupColour(labels)}
      label={method === "spectral" ? tr("Les groupes trouvés par le clustering spectral", "The groups found by spectral clustering") : tr("Les groupes trouvés par k-means sur les points", "The groups found by k-means on the points")} />
  );
}

/** The graph of a broken setting, coloured by what spectral clustering finds in it. */
export function Challenged({ challenge, knobs }: { challenge: SpectralChallenge; knobs: SpectralKnobs }): JSX.Element {
  const k = knobsOf(challenge, knobs);
  return <GraphStage shape={challenge.shape} neighbours={k.neighbours} k={k.groups} />;
}

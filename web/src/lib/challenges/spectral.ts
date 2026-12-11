import { repaired, type Challenge } from "../challenge";
import { scored } from "../demos/dbscan";
import { analyse, crossShare, eigengap, embed, groupsOf, linkCount, normalisedCut, plainKMeans, sampleShape, SHAPES, type Cloud, type Shape } from "../demos/spectral";
import { num, percentOf } from "../format";
import { tr } from "../i18n";

// The clouds of the spectral clustering fiche, its runs, and the three settings it breaks.

export { SHAPES };
export type { Shape };
/** The numbers of neighbours the sliders walk. */
export const NEIGHBOURS = [3, 5, 8, 10, 15, 25, 40];
/** The groups it can look for. */
export const GROUPS = [2, 3, 4, 5];
export const FIRST_NEIGHBOURS = 10;
export const percent = (v: number, digits = 0) => percentOf(v, digits);

const clouds = new Map<Shape, Cloud>();
export function cloudOf(shape: Shape): Cloud {
  if (!clouds.has(shape)) clouds.set(shape, sampleShape(shape));
  return clouds.get(shape)!;
}
/** The number of groups there really are. */
export const groupsIn = (shape: Shape): number => Math.max(...cloudOf(shape).truth) + 1;

/** An eigenvalue below this counts as almost null: the graph is nearly in separate pieces. */
export const NEAR_ZERO = 0.005;
export const nearZero = (values: number[]): number => values.filter((v) => v < NEAR_ZERO).length;

export type Link = [from: number, to: number, weight: number];
export type Graph = {
  points: number[][];
  truth: number[];
  /** The links worth drawing, each point counted once, the heaviest last. */
  links: Link[];
  /** The number of links with a weight. */
  count: number;
  /** The share of the weight that joins two true groups. */
  cross: number;
  /** The pieces the graph falls into. */
  pieces: number;
  /** The first eigenvalues of the Laplacian. */
  values: number[];
  /** The number of groups the largest jump of the eigenvalues suggests. */
  suggested: number;
  vectors: number[][];
  weights: number[][];
};

const graphs = new Map<string, Graph>();

/** The graph of the nearest neighbours of a cloud, and the spectrum of its Laplacian. */
export function graphRun(shape: Shape, neighbours: number): Graph {
  const key = `${shape}-${neighbours}`;
  if (!graphs.has(key)) {
    const { points, truth } = cloudOf(shape);
    const a = analyse(points, neighbours);
    const links: Link[] = [];
    a.weights.forEach((row, i) => row.forEach((w, j) => { if (j > i && w > 0.05) links.push([i, j, w]); }));
    links.sort((p, q) => p[2] - q[2]);
    graphs.set(key, {
      points, truth, links, count: linkCount(a.weights), cross: crossShare(a.weights, truth), pieces: a.pieces,
      values: a.values.slice(0, 10), suggested: eigengap(a.values), vectors: a.vectors, weights: a.weights,
    });
  }
  return graphs.get(key)!;
}

export type Cut = {
  /** Spectral clustering. */
  labels: number[];
  /** Its first two coordinates on the eigenvectors. */
  embedding: number[][];
  /** The share of points rightly grouped by spectral clustering and by k-means. */
  right: number;
  plain: number;
  plainLabels: number[];
  /** The normalised cut of both. */
  cut: number;
  plainCut: number;
};

const cuts = new Map<string, Cut>();

/** Spectral clustering and k-means, side by side, in `k` groups. */
export function cutRun(shape: Shape, neighbours: number, k: number): Cut {
  const key = `${shape}-${neighbours}-${k}`;
  if (!cuts.has(key)) {
    const g = graphRun(shape, neighbours);
    const embedding = embed(g.vectors, k);
    const labels = groupsOf(embedding, k);
    const plainLabels = plainKMeans(g.points, k);
    cuts.set(key, {
      labels, embedding, plainLabels,
      right: scored(labels, g.truth), plain: scored(plainLabels, g.truth),
      cut: normalisedCut(g.weights, labels), plainCut: normalisedCut(g.weights, plainLabels),
    });
  }
  return cuts.get(key)!;
}

// The broken settings

export type SpectralKnobs = { neighbours: number; groups: number };
export type SpectralId = "few" | "many" | "count";
export type SpectralChallenge = Challenge<SpectralKnobs> & { id: SpectralId; shape: Shape; offers: (keyof SpectralKnobs)[] };
const GOAL = 0.95;

const judged = (shape: Shape, k: SpectralKnobs) => cutRun(shape, k.neighbours, k.groups);

export const SPECTRAL_CHALLENGES: SpectralChallenge[] = [
  {
    id: "few", shape: "rings", name: tr("Un graphe en miettes", "A graph in crumbs"), offers: ["neighbours"], broken: { neighbours: 3, groups: 2 },
    goal: tr(`Faites retrouver au moins ${percent(GOAL)} des points de la bonne façon, en changeant le nombre de voisins.`, `Get at least ${percent(GOAL)} of the points grouped rightly by changing the number of neighbours.`),
    story: () => {
      const g = graphRun("rings", 3);
      return tr(`Avec 3 voisins, chaque point n’est relié qu’aux plus proches : le graphe se défait en ${g.pieces} morceaux, sans lien entre eux, et les deux groupes ne sont plus que des îlots parmi d’autres.`,
        `With 3 neighbours, each point is linked only to its closest ones: the graph falls apart into ${g.pieces} pieces with no link between them, and the two groups are only islands among others.`);
    },
    judge: (k) => {
      const c = judged("rings", { ...k, groups: 2 });
      const g = graphRun("rings", k.neighbours);
      const met = c.right >= GOAL;
      return {
        measure: [tr("Points bien regroupés", "Points rightly grouped"), percent(c.right)],
        figures: [[tr("Voisins", "Neighbours"), String(k.neighbours)], [tr("Morceaux du graphe", "Pieces of the graph"), String(g.pieces)], [tr("Poids entre groupes", "Weight between groups"), percent(g.cross, 1)]],
        repaired: met,
        status: repaired(met, tr("assez de voisins pour que chaque groupe forme un seul morceau, sans que rien ne relie l’un à l’autre.", "enough neighbours for each group to form a single piece, with nothing linking one to the other."),
          tr("trop peu de voisins défait le graphe en îlots ; trop, il relie les groupes. Cherchez entre les deux.", "too few neighbours breaks the graph into islands; too many links the groups. Look in between.")),
      };
    },
  },
  {
    id: "many", shape: "rings", name: tr("Un graphe qui relie tout", "A graph that links everything"), offers: ["neighbours"], broken: { neighbours: 40, groups: 2 },
    goal: tr(`Faites retrouver au moins ${percent(GOAL)} des points de la bonne façon, en changeant le nombre de voisins.`, `Get at least ${percent(GOAL)} of the points grouped rightly by changing the number of neighbours.`),
    story: () => {
      const g = graphRun("rings", 40);
      const c = cutRun("rings", 40, 2);
      return tr(`Avec 40 voisins, un point de l’anneau est relié à des points du disque : ${percent(g.cross, 1)} du poids relie les deux groupes, et seuls ${percent(c.right)} des points sont bien regroupés.`,
        `With 40 neighbours, a point of the ring is linked to points of the disk: ${percent(g.cross, 1)} of the weight joins the two groups, and only ${percent(c.right)} of the points are rightly grouped.`);
    },
    judge: (k) => {
      const c = judged("rings", { ...k, groups: 2 });
      const g = graphRun("rings", k.neighbours);
      const met = c.right >= GOAL;
      return {
        measure: [tr("Points bien regroupés", "Points rightly grouped"), percent(c.right)],
        figures: [[tr("Voisins", "Neighbours"), String(k.neighbours)], [tr("Poids entre groupes", "Weight between groups"), percent(g.cross, 1)], [tr("Morceaux du graphe", "Pieces of the graph"), String(g.pieces)]],
        repaired: met,
        status: repaired(met, tr("les voisins restent dans le groupe de chacun : presque aucun poids ne passe d’un groupe à l’autre.", "the neighbours stay within each point's group: almost no weight passes from one group to the other."),
          tr("avec beaucoup de voisins, des liens traversent d’un groupe à l’autre ; réduisez-les.", "with many neighbours, links cross from one group to the other; reduce them.")),
      };
    },
  },
  {
    id: "count", shape: "blobs", name: tr("Deux groupes au lieu de trois", "Two groups instead of three"), offers: ["groups"], broken: { neighbours: FIRST_NEIGHBOURS, groups: 2 },
    goal: tr(`Faites retrouver au moins ${percent(GOAL)} des points de la bonne façon, en changeant le nombre de groupes demandé.`, `Get at least ${percent(GOAL)} of the points grouped rightly by changing the number of groups asked for.`),
    story: () => {
      const g = graphRun("blobs", FIRST_NEIGHBOURS);
      const c = cutRun("blobs", FIRST_NEIGHBOURS, 2);
      return tr(`Le graphe tombe en ${g.pieces} morceaux et les valeurs propres le disent : ${g.pieces} sont presque nulles. En demandant 2 groupes, on en fusionne deux, et ${percent(c.right)} des points seulement sont bien regroupés.`,
        `The graph falls into ${g.pieces} pieces and the eigenvalues say so: ${g.pieces} are almost null. Asking for 2 groups merges two of them, and only ${percent(c.right)} of the points are rightly grouped.`);
    },
    judge: (k) => {
      const c = judged("blobs", { neighbours: FIRST_NEIGHBOURS, groups: k.groups });
      const g = graphRun("blobs", FIRST_NEIGHBOURS);
      const met = c.right >= GOAL;
      return {
        measure: [tr("Points bien regroupés", "Points rightly grouped"), percent(c.right)],
        figures: [[tr("Groupes demandés", "Groups asked for"), String(k.groups)], [tr("Groupes suggérés par les valeurs propres", "Groups suggested by the eigenvalues"), String(g.suggested)], [tr("Coupe normalisée", "Normalised cut"), num(c.cut, 3)]],
        repaired: met,
        status: repaired(met, tr("autant de groupes que de morceaux presque séparés : le saut des valeurs propres les compte.", "as many groups as nearly separated pieces: the jump of the eigenvalues counts them."),
          tr("trop peu de groupes en fusionne, trop en coupe un en deux. Regardez où les valeurs propres sautent.", "too few groups merges some, too many splits one in two. Look where the eigenvalues jump.")),
      };
    },
  },
];

/** What a challenge draws. */
export const knobsOf = (c: SpectralChallenge, k: SpectralKnobs): SpectralKnobs =>
  c.id === "count" ? { neighbours: FIRST_NEIGHBOURS, groups: k.groups } : { neighbours: k.neighbours, groups: 2 };

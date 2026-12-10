import { repaired, type Challenge } from "../challenge";
import { neighboursKept, orderKept, spaceGroups, type Cloud } from "../demos/tsne";
import { components, fuzzyGraph, umap } from "../demos/umap";
import { num, percentOf } from "../format";
import { tr } from "../i18n";
import { mapPieces, NEAR, PLANE, SHAPES, UNFOLD, versusRun, type Shape } from "./tsne";
import { dmath } from "../dmath";

// The data of the three parts of the fiche, and the three ways it breaks a UMAP map.

export const EPOCHS = 300;
export const EVERY = 10;
/** t-SNE is drawn beside UMAP at its usual perplexity. */
export const PERPLEXITY = 30;
/** The settings the three parts open with. */
export const OPENING = { point: 0, graph: 5, neighbours: 15, minDist: 0.1, duel: 20 };

function memo<T>(build: (key: string) => T): (key: string) => T {
  const known = new Map<string, T>();
  return (key) => {
    let value = known.get(key);
    if (value === undefined) known.set(key, (value = build(key)));
    return value;
  };
}

export type PlaneGraph = ReturnType<typeof fuzzyGraph> & {
  /** The piece of every point, and their number. */
  piece: number[];
  pieces: number;
  links: [number, number, number][];
};
const graphs = memo((key): PlaneGraph => {
  const graph = fuzzyGraph(PLANE.points, Number(key));
  const piece = components(graph.weights);
  const links = graph.weights.flatMap((row, i) => row.flatMap((w, j): [number, number, number][] => (j > i && w > 0 ? [[i, j, w]] : [])));
  return { ...graph, piece, pieces: Math.max(...piece) + 1, links };
});
export const graphOf = (neighbours: number): PlaneGraph => graphs(String(neighbours));

export type Laid = { epoch: number; points: number[][]; kept: number };
const layouts = memo((key): { frames: Laid[]; pieces: number } => {
  const [neighbours, minDist] = key.split(" ").map(Number);
  const { frames, graph } = umap(UNFOLD.points, { neighbours, minDist, epochs: EPOCHS, every: EVERY });
  return { frames: frames.map((f) => ({ ...f, kept: neighboursKept(UNFOLD.points, f.points, NEAR) })), pieces: Math.max(...components(graph.weights)) + 1 };
});
export const layoutRun = (neighbours: number, minDist: number) => layouts(`${neighbours} ${minDist}`);

export type Duel = {
  cloud: Cloud;
  umap: number[][];
  tsne: number[][];
  kept: { umap: number; tsne: number };
  /** Null with two groups, which have only one distance between them. */
  order: { umap: number; tsne: number } | null;
};
const duels = memo((key): Duel => {
  const [shape, neighbours] = key.split(" ") as [Shape, string];
  const cloud = SHAPES[shape];
  const map = umap(cloud.points, { neighbours: Number(neighbours), minDist: OPENING.minDist, epochs: EPOCHS }).points;
  const other = versusRun(shape, PERPLEXITY);
  return {
    cloud, umap: map, tsne: other.tsne,
    kept: { umap: neighboursKept(cloud.points, map, NEAR), tsne: other.kept.tsne },
    order: other.order ? { umap: orderKept(cloud.points, map, cloud.truth), tsne: other.order.tsne } : null,
  };
});
export const duelRun = (shape: Shape, neighbours: number): Duel => duels(`${shape} ${neighbours}`);

const median = (v: number[]) => {
  const sorted = [...v].sort((a, b) => a - b);
  return (sorted[Math.floor((v.length - 1) / 2)] + sorted[Math.ceil((v.length - 1) / 2)]) / 2;
};

/**
 * The room a clump takes, in the units of the map, those of the minimal distance:
 * the typical distance of a group's points to its centre, for the typical group.
 */
export function clumpRadius(map: number[][], groups: number[]): number {
  return median([...new Set(groups)].map((g) => {
    const own = map.filter((_, i) => groups[i] === g);
    const centre = [0, 1].map((a) => own.reduce((t, p) => t + p[a], 0) / own.length);
    return median(own.map((p) => dmath.hypot(p[0] - centre[0], p[1] - centre[1])));
  }));
}

export type UmapKnobs = { neighbours: number; minDist: number };
export type UmapId = "crumbs" | "piled" | "order";
export type UmapChallenge = Challenge<UmapKnobs> & { id: UmapId; offers: (keyof UmapKnobs)[] };

const FIVE = spaceGroups(1, 5, 10, 30);
const CLOUDS: Record<UmapId, Cloud> = { crumbs: FIVE, piled: FIVE, order: SHAPES.chain };

/** The order of the groups varies much from one draw to another: it is judged on the median of three. */
const SEEDS: Record<UmapId, number[]> = { crumbs: [1], piled: [1], order: [1, 2, 3] };

export type Trial = {
  cloud: Cloud; map: number[][]; kept: number; graphPieces: number; pieces: number; apart: number; radius: number;
  /** The order of the groups on every draw; `map` and `order` are those of the median draw. */
  order: number; draws: number[];
};
const trials = memo((key): Trial => {
  const [id, neighbours, minDist] = key.split(" ") as [UmapId, string, string];
  const cloud = CLOUDS[id];
  const runs = SEEDS[id].map((seed) => {
    const { points, graph } = umap(cloud.points, { neighbours: Number(neighbours), minDist: Number(minDist), epochs: EPOCHS, seed });
    return { map: points, graph, order: orderKept(cloud.points, points, cloud.truth) };
  });
  const { map, graph, order } = [...runs].sort((a, b) => a.order - b.order)[(runs.length - 1) / 2];
  return {
    cloud, map, order,
    draws: runs.map((run) => run.order),
    kept: neighboursKept(cloud.points, map, NEAR),
    graphPieces: Math.max(...components(graph.weights)) + 1,
    radius: clumpRadius(map, cloud.truth),
    ...mapPieces(map),
  };
});
export const trialRun = (id: UmapId, k: UmapKnobs): Trial => trials(`${id} ${k.neighbours} ${k.minDist}`);

const GROUPS = 5;
const APART = 7;
const ROOMY = 0.75;
const ORDERED = 0.9;
const BROKEN: Record<UmapId, UmapKnobs> = {
  crumbs: { neighbours: 2, minDist: 0.1 },
  piled: { neighbours: 15, minDist: 0 },
  order: { neighbours: 20, minDist: 0.1 },
};

const percent = (v: number) => percentOf(v);

export const UMAP_CHALLENGES: UmapChallenge[] = [
  {
    id: "crumbs", name: tr("Un graphe en miettes", "A graph in crumbs"), offers: ["neighbours"], broken: BROKEN.crumbs,
    goal: tr("Demandez assez de voisins pour que la carte montre les cinq groupes, sans les émietter.", "Ask for enough neighbors that the map shows the five groups, without crumbling them."),
    story: () => {
      const { graphPieces, pieces } = trialRun("crumbs", BROKEN.crumbs);
      return tr(
        `Cinq groupes décrits par dix variables. Avec ${BROKEN.crumbs.neighbours} voisins, le graphe tombe en ${graphPieces} morceaux et la carte montre ${pieces} paquets.`,
        `Five groups described by ten features. With ${BROKEN.crumbs.neighbours} neighbors, the graph falls into ${graphPieces} pieces and the map shows ${pieces} clumps.`,
      );
    },
    judge: (k) => {
      const { graphPieces, pieces, apart } = trialRun("crumbs", k);
      const met = pieces === GROUPS && apart <= APART;
      return {
        measure: [tr("Paquets visibles sur la carte", "Clumps visible on the map"), String(pieces)],
        figures: [[tr("Groupes réels", "Real groups"), String(GROUPS)], [tr("Morceaux du graphe", "Pieces of the graph"), String(graphPieces)]],
        repaired: met,
        status: repaired(met,
          tr("chaque groupe tient ensemble, et la carte le montre d’un seul bloc.", "each group holds together, and the map shows it as a single block."),
          pieces > GROUPS
            ? tr("le graphe est trop pauvre pour relier les points d’un même groupe.", "the graph is too sparse to link the points of one group.")
            : tr("les groupes ne se lisent pas encore séparément.", "the groups cannot be read separately yet.")),
      };
    },
  },
  {
    id: "piled", name: tr("Des paquets tassés", "Clumps packed tight"), offers: ["minDist"], broken: BROKEN.piled,
    goal: tr(`Donnez de la place aux points : un paquet doit atteindre un rayon de ${num(ROOMY, 2)}, en unités de la carte.`, `Give the points room: a clump must reach a radius of ${num(ROOMY, 2)}, in map units.`),
    story: () => {
      const radius = num(trialRun("piled", BROKEN.piled).radius, 2);
      return tr(
        `Les mêmes cinq groupes, avec une distance minimale nulle : un paquet tient dans un rayon de ${radius}, et ses points se recouvrent.`,
        `The same five groups, with a minimum distance of zero: a clump fits in a radius of ${radius}, and its points overlap.`,
      );
    },
    judge: (k) => {
      const trial = trialRun("piled", k);
      const met = trial.radius >= ROOMY;
      return {
        measure: [tr("Rayon typique d’un paquet", "Typical radius of a clump"), num(trial.radius, 2)],
        figures: [[tr(`Voisins gardés (sur ${NEAR})`, `Neighbors kept (out of ${NEAR})`), percent(trial.kept)], [tr("Distance minimale", "Minimum distance"), num(k.minDist, 2)]],
        repaired: met,
        status: repaired(met,
          tr("les points d’un paquet ont de la place, sans que les voisinages en souffrent.", "the points of a clump have room, without the neighborhoods suffering."),
          tr("la carte laisse les points se serrer au cœur de chaque paquet.", "the map lets the points squeeze together at the heart of each clump.")),
      };
    },
  },
  {
    id: "order", name: tr("Des groupes mal rangés", "Groups out of order"), offers: ["neighbours"], broken: BROKEN.order,
    goal: tr(
      `Réglez le nombre de voisins pour que la carte respecte les distances entre les groupes : au moins ${num(ORDERED, 2)} sur le tirage médian de trois.`,
      `Set the number of neighbors so the map respects the distances between the groups: at least ${num(ORDERED, 2)} on the median of three draws.`,
    ),
    story: () => {
      const order = num(trialRun("order", BROKEN.order).order, 2);
      return tr(
        `Cinq groupes alignés, du premier au cinquième. Avec ${BROKEN.order.neighbours} voisins, l’ordre de leurs distances ne vaut que ${order}, où 1 serait parfait et 0 le hasard.`,
        `Five groups lined up, from the first to the fifth. With ${BROKEN.order.neighbours} neighbors, the order of their distances scores only ${order}, where 1 would be perfect and 0 chance.`,
      );
    },
    judge: (k) => {
      const { order, draws, graphPieces } = trialRun("order", k);
      const met = order >= ORDERED;
      return {
        measure: [tr("Ordre entre les groupes", "Order between the groups"), num(order, 2)],
        figures: [[tr("Tirage le plus bas", "Lowest draw"), num(Math.min(...draws), 2)], [tr("Tirage le plus haut", "Highest draw"), num(Math.max(...draws), 2)]],
        repaired: met,
        status: repaired(met,
          tr("chaque point voit assez loin pour que la chaîne se dessine.", "each point sees far enough that the chain takes shape."),
          graphPieces > 1
            ? tr("des morceaux du graphe ne sont reliés à rien, et leur place est arbitraire.", "pieces of the graph are linked to nothing, and their place is arbitrary.")
            : tr("le graphe ne voit pas encore assez loin pour ranger tous les groupes.", "the graph does not see far enough yet to put all the groups in order.")),
      };
    },
  },
];

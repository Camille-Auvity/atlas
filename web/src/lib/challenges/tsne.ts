import { repaired, type Challenge } from "../challenge";
import { dbscan } from "../demos/dbscan";
import { ballInShell, chainedGroups, neighboursKept, orderKept, pcaMap, spaceGroups, tsne, unevenPlane, type Cloud } from "../demos/tsne";
import { num, percentOf } from "../format";
import { tr } from "../i18n";

// The data of the three parts of the fiche, and the three ways it breaks a t-SNE map.

/** Every run lasts this long, unless the reader stops it earlier. */
export const ITERATIONS = 500;
export const EVERY = 10;
/** How many neighbours are looked at to say whether a map kept them. */
export const NEAR = 10;

/** The settings the three parts open with. */
export const OPENING = { point: 0, bell: 8, unfold: 30, versus: 30 };
export const PLANE = unevenPlane();
export const UNFOLD = spaceGroups(1, 5, 10, 30);
export const SHAPES = { ten: spaceGroups(1, 10, 10, 18), ball: ballInShell(), chain: chainedGroups() };
export type Shape = keyof typeof SHAPES;

function memo<T>(build: (key: string) => T): (key: string) => T {
  const known = new Map<string, T>();
  return (key) => {
    let value = known.get(key);
    if (value === undefined) known.set(key, (value = build(key)));
    return value;
  };
}

/** The same drawing, moved and shrunk to hold in the unit square, both axes at one scale. */
export function fitted(points: number[][]): number[][] {
  const low = [0, 1].map((a) => Math.min(...points.map((p) => p[a])));
  const wide = [0, 1].map((a) => Math.max(...points.map((p) => p[a])) - low[a]);
  const side = Math.max(...wide) || 1;
  return points.map((p) => p.map((v, a) => (v - low[a] + (side - wide[a]) / 2) / side));
}

/** What the eye sees as clumps on a map, counted by DBSCAN on the fitted drawing. */
const CLUMP = { eps: 0.06, minPts: 4 };
export function mapPieces(map: number[][]): { pieces: number; apart: number } {
  const { labels } = dbscan(fitted(map), CLUMP.eps, CLUMP.minPts);
  return { pieces: Math.max(-1, ...labels) + 1, apart: labels.filter((l) => l < 0).length };
}

export type Unfolded = { step: number; points: number[][]; kl: number; kept: number };
const unfolds = memo((key): { frames: Unfolded[] } => {
  const { frames } = tsne(UNFOLD.points, { perplexity: Number(key), iterations: ITERATIONS, every: EVERY });
  return { frames: frames.map((f) => ({ ...f, kept: neighboursKept(UNFOLD.points, f.points, NEAR) })) };
});
export const unfoldRun = (perplexity: number) => unfolds(String(perplexity));

export type Versus = {
  cloud: Cloud;
  tsne: number[][];
  pca: number[][];
  kept: { tsne: number; pca: number };
  /** Null with two groups, which have only one distance between them. */
  order: { tsne: number; pca: number } | null;
};
const flats = memo((shape) => pcaMap(SHAPES[shape as Shape].points));
const versus = memo((key): Versus => {
  const [shape, perplexity] = key.split(" ") as [Shape, string];
  const cloud = SHAPES[shape];
  const map = tsne(cloud.points, { perplexity: Number(perplexity), iterations: ITERATIONS }).points;
  const flat = flats(shape);
  const both = <T>(judge: (m: number[][]) => T) => ({ tsne: judge(map), pca: judge(flat) });
  return {
    cloud, tsne: map, pca: flat,
    kept: both((m) => neighboursKept(cloud.points, m, NEAR)),
    order: Math.max(...cloud.truth) < 2 ? null : both((m) => orderKept(cloud.points, m, cloud.truth)),
  };
});
export const versusRun = (shape: Shape, perplexity: number): Versus => versus(`${shape} ${perplexity}`);

export type TsneKnobs = { perplexity: number; iterations: number; seed: number };
export type TsneId = "pieces" | "early" | "order";
export type TsneChallenge = Challenge<TsneKnobs> & { id: TsneId; offers: (keyof TsneKnobs)[] };

const THREE = spaceGroups(1, 3, 10, 60);
const CHAIN = SHAPES.chain;
const CLOUDS: Record<TsneId, Cloud> = { pieces: THREE, early: UNFOLD, order: CHAIN };

export type Trial = { cloud: Cloud; map: number[][]; kl: number; kept: number; pieces: number; apart: number; order: number };
const trials = memo((key): Trial => {
  const [id, perplexity, iterations, seed] = key.split(" ") as [TsneId, string, string, string];
  const cloud = CLOUDS[id];
  // A run stopped early is the beginning of the full one: its frame is already known.
  const run = id === "early"
    ? unfoldRun(Number(perplexity)).frames[Number(iterations) / EVERY]
    : tsne(cloud.points, { perplexity: Number(perplexity), iterations: Number(iterations), seed: Number(seed) });
  const map = run.points;
  return {
    cloud, map, kl: run.kl,
    kept: neighboursKept(cloud.points, map, NEAR),
    order: orderKept(cloud.points, map, cloud.truth),
    ...mapPieces(map),
  };
});
export const trialRun = (id: TsneId, k: TsneKnobs): Trial => trials(`${id} ${k.perplexity} ${k.iterations} ${k.seed}`);

const KEPT = 0.6;
const ORDERED = 0.95;
const APART = 9;
const GROUPS = 3;
export const BROKEN: Record<TsneId, TsneKnobs> = {
  pieces: { perplexity: 2, iterations: ITERATIONS, seed: 1 },
  early: { perplexity: 30, iterations: 30, seed: 1 },
  order: { perplexity: 5, iterations: ITERATIONS, seed: 3 },
};

const percent = (v: number) => percentOf(v);

export const TSNE_CHALLENGES: TsneChallenge[] = [
  {
    id: "pieces", name: tr("Des morceaux qui n’existent pas", "Pieces that do not exist"), offers: ["perplexity"], broken: BROKEN.pieces,
    goal: tr("Réglez la perplexité pour que la carte montre les trois groupes, sans les briser.", "Set the perplexity so that the map shows the three groups, without breaking them up."),
    story: () => tr(`Trois groupes de points décrits par dix variables. Avec une perplexité de ${BROKEN.pieces.perplexity}, la carte en montre ${trialRun("pieces", BROKEN.pieces).pieces} paquets.`,
      `Three groups of points described by ten features. With a perplexity of ${BROKEN.pieces.perplexity}, the map shows ${trialRun("pieces", BROKEN.pieces).pieces} clumps.`),
    judge: (k) => {
      const { pieces, apart } = trialRun("pieces", k);
      const met = pieces === GROUPS && apart <= APART;
      return {
        measure: [tr("Paquets visibles sur la carte", "Clumps visible on the map"), String(pieces)],
        figures: [[tr("Groupes réels", "Real groups"), String(GROUPS)], [tr("Points à l’écart des paquets", "Points apart from the clumps"), String(apart)]],
        repaired: met,
        status: repaired(met, tr("les trois groupes se lisent d’un coup d’œil.", "the three groups can be read at a glance."),
          pieces > GROUPS ? tr("chaque point écoute trop peu de voisins, et les groupes se brisent en morceaux.", "each point listens to too few neighbors, and the groups break into pieces.") : tr("des points restent éparpillés entre les paquets.", "points are still scattered between the clumps.")),
      };
    },
  },
  {
    id: "early", name: tr("Arrêtée trop tôt", "Stopped too early"), offers: ["iterations"], broken: BROKEN.early,
    goal: tr(`Laissez la carte se déplier : au moins ${percent(KEPT)} des ${NEAR} plus proches voisins gardés.`, `Let the map unfold: at least ${percent(KEPT)} of the ${NEAR} nearest neighbors kept.`),
    story: () => tr(`Cinq groupes décrits par dix variables. Arrêtée après ${BROKEN.early.iterations} itérations, la carte ne garde que ${percent(trialRun("early", BROKEN.early).kept)} des ${NEAR} plus proches voisins de chaque point.`,
      `Five groups described by ten features. Stopped after ${BROKEN.early.iterations} iterations, the map keeps only ${percent(trialRun("early", BROKEN.early).kept)} of the ${NEAR} nearest neighbors of each point.`),
    judge: (k) => {
      const { kept, kl } = trialRun("early", k);
      const met = kept >= KEPT;
      return {
        measure: [tr(`Voisins gardés (sur ${NEAR})`, `Neighbors kept (out of ${NEAR})`), percent(kept)],
        figures: [[tr("Écart restant (KL)", "Remaining gap (KL)"), num(kl, 2)], [tr("Itérations", "Iterations"), String(k.iterations)]],
        repaired: met,
        status: repaired(met, tr("la carte s’est dépliée, et chaque point retrouve la plupart de ses voisins.", "the map has unfolded, and each point finds most of its neighbors again."),
          k.iterations <= 100 ? tr("la descente s’arrête pendant l’exagération, où les voisinages sont encore tassés.", "the descent stops during the exaggeration, when neighborhoods are still packed together.") : tr("l’exagération vient d’être levée, et la carte n’a pas fini de se déplier.", "the exaggeration has just been lifted, and the map has not finished unfolding.")),
      };
    },
  },
  {
    id: "order", name: tr("L’ordre perdu", "The lost order"), offers: ["perplexity", "seed"], broken: BROKEN.order,
    goal: tr(`Réglez la carte pour qu’elle respecte les distances entre les groupes : au moins ${num(ORDERED, 2)}.`, `Set the map so that it respects the distances between the groups: at least ${num(ORDERED, 2)}.`),
    story: () => tr(`Cinq groupes alignés, du premier au cinquième. Avec une perplexité de ${BROKEN.order.perplexity}, l’ordre de leurs distances tombe à ${num(trialRun("order", BROKEN.order).order, 2)}, où 1 serait parfait et 0 le hasard.`,
      `Five groups in a line, from the first to the fifth. With a perplexity of ${BROKEN.order.perplexity}, the order of their distances drops to ${num(trialRun("order", BROKEN.order).order, 2)}, where 1 would be perfect and 0 chance.`),
    judge: (k) => {
      const { order } = trialRun("order", k);
      const met = order >= ORDERED;
      return {
        measure: [tr("Ordre entre les groupes", "Order between the groups"), num(order, 2)],
        figures: [[tr("Perplexité", "Perplexity"), String(k.perplexity)], [tr("Tirage", "Draw"), String(k.seed)]],
        repaired: met,
        status: repaired(met, tr("les groupes les plus éloignés au départ sont les plus éloignés sur la carte.", "the groups farthest apart at the start are the farthest apart on the map."),
          order < 0.5 ? tr("la carte range les groupes presque au hasard.", "the map arranges the groups almost at random.") : tr("certains groupes ne sont pas encore à leur place.", "some groups are not in their place yet.")),
      };
    },
  },
];

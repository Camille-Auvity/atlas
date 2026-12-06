import { repaired, type Challenge } from "../challenge";
import { anomalies, crescents, dbscan, handful, kDistances, rings, scored, threeDensities, twoInNoise, type Cloud, type Dbscan } from "../demos/dbscan";
import { best, manyStarts } from "../demos/kmeans";
import { num, percentOf } from "../format";
import { tr } from "../i18n";

// The data of the three parts of the fiche, and the three ways it breaks a run of DBSCAN.

/** The settings the first two parts open with, and the point they look at. */
export const OPENING = { eps: 0.08, minPts: 8 };
export const LOOKED = 0;
const SAMPLE = handful();
export const HANDFUL = { cloud: SAMPLE, run: dbscan(SAMPLE.points, OPENING.eps, OPENING.minPts) };

export const SHAPES = { crescents: crescents(), rings: rings(), densities: threeDensities() };
export type Shape = keyof typeof SHAPES;
/** Fixed while the radius of a shape is looked for. */
export const SHAPE_MIN = 5;

function memo<T>(build: (key: string) => T): (key: string) => T {
  const known = new Map<string, T>();
  return (key) => {
    let value = known.get(key);
    if (value === undefined) known.set(key, (value = build(key)));
    return value;
  };
}

export const groupCount = (labels: number[]) => Math.max(-1, ...labels) + 1;
export const noiseCount = (labels: number[]) => labels.filter((l) => l < 0).length;

const kmeansFound = memo((shape) => {
  const cloud = SHAPES[shape as Shape];
  return scored(best(manyStarts(cloud.points, Math.max(...cloud.truth) + 1, 10)).labels, cloud.truth);
});
const kdistances = memo((shape) => kDistances(SHAPES[shape as Shape].points, SHAPE_MIN));

export type ShapeRun = { cloud: Cloud; run: Dbscan; found: number; kmeans: number; reach: number[] };
const shapes = memo((key): ShapeRun => {
  const [shape, eps] = key.split(" ") as [Shape, string];
  const cloud = SHAPES[shape];
  const run = dbscan(cloud.points, Number(eps), SHAPE_MIN);
  return { cloud, run, found: scored(run.labels, cloud.truth), kmeans: kmeansFound(shape), reach: kdistances(shape) };
});
export const shapeRun = (shape: Shape, eps: number): ShapeRun => shapes(`${shape} ${eps}`);

export type DbscanKnobs = { eps: number; minPts: number };
export type DbscanId = "short" | "bridge" | "odd";
export type DbscanChallenge = Challenge<DbscanKnobs> & { id: DbscanId; offers: (keyof DbscanKnobs)[]; radius: { min: number; max: number } };

const CLOUDS: Record<DbscanId, Cloud> = { short: SHAPES.crescents, bridge: twoInNoise(), odd: anomalies() };

export type Trial = {
  cloud: Cloud; run: Dbscan; found: number;
  /** Observations of no group that are left as noise, and ordinary ones taken for noise. */
  caught: number; alarms: number;
};
const trials = memo((key): Trial => {
  const [id, eps, minPts] = key.split(" ") as [DbscanId, string, string];
  const cloud = CLOUDS[id];
  const run = dbscan(cloud.points, Number(eps), Number(minPts));
  const left = (odd: boolean) => run.labels.filter((l, i) => l < 0 && cloud.truth[i] < 0 === odd).length;
  return { cloud, run, found: scored(run.labels, cloud.truth), caught: left(true), alarms: left(false) };
});
export const trialRun = (id: DbscanId, k: DbscanKnobs): Trial => trials(`${id} ${k.eps} ${k.minPts}`);

const ENOUGH = 0.95;
const ALARMS = 2;
const ODD = CLOUDS.odd.truth.filter((t) => t < 0).length;
const BROKEN: Record<DbscanId, DbscanKnobs> = { short: { eps: 0.02, minPts: 5 }, bridge: { eps: 0.1, minPts: 2 }, odd: { eps: 0.3, minPts: 5 } };

const percent = (v: number) => percentOf(v);

export const DBSCAN_CHALLENGES: DbscanChallenge[] = [
  {
    id: "short", name: tr("Un rayon trop court", "A radius that is too short"), offers: ["eps"], broken: BROKEN.short, radius: { min: 0.01, max: 0.15 },
    goal: tr(`Réglez le rayon pour retrouver les deux croissants : au moins ${percent(ENOUGH)} des points bien groupés.`,
      `Set the radius to find the two crescents again: at least ${percent(ENOUGH)} of the points grouped correctly.`),
    story: () => {
      const { run, cloud } = trialRun("short", BROKEN.short);
      return tr(`Avec un rayon de ${num(BROKEN.short.eps, 3)}, DBSCAN voit ${groupCount(run.labels)} groupes et laisse ${noiseCount(run.labels)} points sur ${cloud.points.length} comme du bruit.`,
        `With a radius of ${num(BROKEN.short.eps, 3)}, DBSCAN sees ${groupCount(run.labels)} ${groupCount(run.labels) === 1 ? "group" : "groups"} and leaves ${noiseCount(run.labels)} of ${cloud.points.length} points as noise.`);
    },
    judge: (k) => {
      const { run, found } = trialRun("short", k);
      const met = found >= ENOUGH;
      return {
        measure: [tr("Points dans le bon groupe", "Points in the right group"), percent(found)],
        figures: [[tr("Groupes trouvés", "Groups found"), String(groupCount(run.labels))], [tr("Points de bruit", "Noise points"), String(noiseCount(run.labels))]],
        repaired: met,
        status: repaired(met, tr("chaque croissant est suivi de proche en proche, sur toute sa longueur.", "each crescent is followed from neighbor to neighbor, along its whole length."),
          groupCount(run.labels) === 1 ? tr("le rayon est trop long : les deux croissants n’en font plus qu’un.", "the radius is too long: the two crescents have merged into one.") : tr("le rayon est trop court : les croissants se brisent en morceaux.", "the radius is too short: the crescents break into pieces.")),
      };
    },
  },
  {
    id: "bridge", name: tr("Le bruit qui fait pont", "Noise that bridges the gap"), offers: ["minPts"], broken: BROKEN.bridge, radius: { min: 0.01, max: 0.2 },
    goal: tr(`Demandez assez de voisins pour que les deux nuages restent séparés : au moins ${percent(ENOUGH)} de leurs points bien groupés.`,
      `Ask for enough neighbors to keep the two clouds apart: at least ${percent(ENOUGH)} of their points grouped correctly.`),
    story: () => {
      const { found } = trialRun("bridge", BROKEN.bridge);
      return tr(`Deux nuages dans un brouillard de points perdus. Quand ${BROKEN.bridge.minPts} voisins suffisent pour être au cœur, ${percent(found)} seulement de leurs points sont bien groupés.`,
        `Two clouds in a haze of stray points. When ${BROKEN.bridge.minPts} neighbors are enough to be at the core, only ${percent(found)} of their points are grouped correctly.`);
    },
    judge: (k) => {
      const { run, found } = trialRun("bridge", k);
      const met = found >= ENOUGH;
      return {
        measure: [tr("Points des deux nuages bien groupés", "Points of the two clouds grouped correctly"), percent(found)],
        figures: [[tr("Groupes trouvés", "Groups found"), String(groupCount(run.labels))], [tr("Points laissés en bruit", "Points left as noise"), String(noiseCount(run.labels))]],
        repaired: met,
        status: repaired(met, tr("les points perdus ne sont plus assez entourés pour servir de relais.", "the stray points are no longer surrounded enough to act as relays."),
          k.minPts < 20 ? tr("des points perdus servent de relais : les deux nuages sont soudés.", "stray points act as relays: the two clouds are fused.") : tr("trop exigeant : les nuages eux-mêmes ne forment plus deux groupes.", "too demanding: the clouds themselves no longer form two groups.")),
      };
    },
  },
  {
    id: "odd", name: tr("Des anomalies qui passent", "Anomalies that slip through"), offers: ["eps"], broken: BROKEN.odd, radius: { min: 0.02, max: 0.35 },
    goal: tr(`Faites des journées anormales du bruit : les ${ODD} repérées, avec au plus ${ALARMS} fausses alertes.`,
      `Turn the abnormal days into noise: all ${ODD} spotted, with at most ${ALARMS} false alarms.`),
    story: () => {
      const { caught } = trialRun("odd", BROKEN.odd);
      return tr(`Des journées de marché sur deux mesures, dont ${ODD} anormales. Avec un rayon de ${num(BROKEN.odd.eps, 2)}, presque toutes ont des voisins : ${caught} sur ${ODD} seulement est repérée.`,
        `Market days on two measures, ${ODD} of them abnormal. With a radius of ${num(BROKEN.odd.eps, 2)}, almost all have neighbors: only ${caught} of ${ODD} ${caught === 1 ? "is" : "are"} spotted.`);
    },
    judge: (k) => {
      const { caught, alarms } = trialRun("odd", k);
      const met = caught === ODD && alarms <= ALARMS;
      return {
        measure: [tr("Journées anormales repérées", "Abnormal days spotted"), tr(`${caught} sur ${ODD}`, `${caught} of ${ODD}`)],
        figures: [[tr("Fausses alertes", "False alarms"), String(alarms)], [tr("Rayon", "Radius"), num(k.eps, 3)]],
        repaired: met,
        status: repaired(met, tr("les journées isolées restent du bruit, et les journées ordinaires forment un groupe.", "the isolated days stay noise, and the ordinary days form a group."),
          caught < ODD ? tr("le rayon est si large que des journées anormales passent pour ordinaires.", "the radius is so wide that abnormal days pass for ordinary ones.") : tr("le rayon est si court que des journées ordinaires donnent de fausses alertes.", "the radius is so short that ordinary days raise false alarms.")),
      };
    },
  },
];

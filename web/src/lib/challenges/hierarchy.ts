import { repaired, type Challenge } from "../challenge";
import {
  agglomerate, bridgedGroups, correlationDistance, cutInto, distances, found, sectorReturns, strayGroups,
  type Linkage, type Merge, type Returns, type Scatter,
} from "../demos/hierarchy";
import { longGroups, roundGroups, unequalGroups } from "../demos/kmeans";
import { fr } from "../format";

// The data of the three parts of the fiche, and the three ways it breaks a tree.

export const LINKAGE_NAMES: Record<Linkage, string> = { single: "simple", complete: "complet", average: "moyen", ward: "Ward" };

// Fourteen clients on two measures, merged one pair at a time.
const FOURTEEN = [
  [0.14, 0.24], [0.19, 0.31], [0.27, 0.21], [0.22, 0.17], [0.31, 0.33],
  [0.68, 0.28], [0.74, 0.21], [0.77, 0.34], [0.85, 0.26],
  [0.44, 0.75], [0.52, 0.81], [0.57, 0.69], [0.47, 0.66], [0.64, 0.79],
];
export const MERGING = {
  points: FOURTEEN,
  names: FOURTEEN.map((_, i) => String.fromCharCode(65 + i)),
  merges: agglomerate(distances(FOURTEEN), "average"),
};

export const SHAPES = { round: roundGroups(1), long: longGroups(1), unequal: unequalGroups(1) };
export type Shape = keyof typeof SHAPES;
export const groupsOf = (cloud: Scatter) => Math.max(...cloud.truth) + 1;

/** Two years of daily returns of the twelve stocks, and their tree. */
const RETURNS = sectorReturns(3, 500);
export const SECTORS: { returns: Returns; merges: Merge[] } = { returns: RETURNS, merges: agglomerate(correlationDistance(RETURNS.series), "average") };

function memo<T>(build: (key: string) => T): (key: string) => T {
  const known = new Map<string, T>();
  return (key) => {
    let value = known.get(key);
    if (value === undefined) known.set(key, (value = build(key)));
    return value;
  };
}

export type Grouping = { cloud: Scatter; merges: Merge[]; labels: number[]; found: number };

function grouping(cloud: Scatter, linkage: Linkage, groups: number): Grouping {
  const merges = agglomerate(distances(cloud.points), linkage);
  const labels = cutInto(merges, groups);
  return { cloud, merges, labels, found: found(labels, cloud.truth) };
}

const shapes = memo((key) => {
  const [shape, linkage] = key.split(" ") as [Shape, Linkage];
  return grouping(SHAPES[shape], linkage, groupsOf(SHAPES[shape]));
});
export const shapeRun = (shape: Shape, linkage: Linkage): Grouping => shapes(`${shape} ${linkage}`);

const BRIDGE = bridgedGroups();
const bridges = memo((linkage) => grouping(BRIDGE, linkage as Linkage, 2));
export const chainRun = (linkage: Linkage): Grouping => bridges(linkage);

const STRAYS = strayGroups();
const strays = memo((groups) => grouping(STRAYS, "average", Number(groups)));
export const strayRun = (groups: number): Grouping => strays(String(groups));

export const DAYS = [20, 40, 60, 125, 250, 500, 1000];
export const GROUPS = { min: 2, max: 10 };

export type Period = { returns: Returns; merges: Merge[]; labels: number[] };
export type ShortRun = {
  first: Period; second: Period;
  /** Stocks grouped alike over the two periods, and stocks of the first period put with their sector. */
  same: number; right: number;
};

function period(seed: number, days: number): Period {
  const returns = sectorReturns(seed, days, 0.55, 0.4);
  const merges = agglomerate(correlationDistance(returns.series), "average");
  return { returns, merges, labels: cutInto(merges, returns.sectors.length) };
}

const periods = memo((key): ShortRun => {
  const [first, second] = [period(11, Number(key)), period(111, Number(key))];
  const count = (a: number[], b: number[]) => Math.round(found(a, b) * a.length);
  return { first, second, same: count(first.labels, second.labels), right: count(first.labels, first.returns.sector) };
});
export const shortRun = (days: number): ShortRun => periods(String(days));

const ENOUGH = 0.95;
const SAME = 11;

const percent = (v: number) => `${fr(v * 100, 0)} %`;
const sizes = (labels: number[]) => {
  const counts = Array<number>(Math.max(...labels) + 1).fill(0);
  for (const l of labels) counts[l]++;
  return counts;
};

export type HierarchyKnobs = { linkage: Linkage; days: number; groups: number };
export type HierarchyId = "chain" | "short" | "stray";
export type HierarchyChallenge = Challenge<HierarchyKnobs> & { id: HierarchyId; offers: (keyof HierarchyKnobs)[] };
const BASE: HierarchyKnobs = { linkage: "single", days: 60, groups: GROUPS.min };

export const HIERARCHY_CHALLENGES: HierarchyChallenge[] = [
  {
    id: "chain", name: "Le pont qui relie tout", offers: ["linkage"], broken: BASE,
    goal: `Séparez les deux nuages : au moins ${percent(ENOUGH)} de leurs points dans le bon groupe.`,
    story: () => {
      const [a, b] = sizes(chainRun(BASE.linkage).labels).sort((x, y) => x - y);
      return `Quelques points s’égrènent d’un nuage à l’autre. Coupé en deux, l’arbre du lien simple donne un groupe de ${b} points et un de ${a}.`;
    },
    judge: (k) => {
      const run = chainRun(k.linkage);
      const met = run.found >= ENOUGH;
      return {
        measure: ["Points dans le bon groupe", percent(run.found)],
        figures: [["Taille des deux groupes", sizes(run.labels).join(" et ")], ["Lien utilisé", LINKAGE_NAMES[k.linkage]]],
        repaired: met,
        status: repaired(met, "ce lien juge les groupes dans leur ensemble : quelques points entre eux ne suffisent plus à les souder.",
          "le lien suit le chemin de points et soude les deux nuages."),
      };
    },
  },
  {
    id: "short", name: "Des secteurs sur trois mois", offers: ["days"], broken: BASE,
    goal: `Observez assez de jours pour qu’au moins ${SAME} titres sur 12 soient rangés pareil sur une seconde période.`,
    story: () => {
      const run = shortRun(BASE.days);
      return `Quatre groupes tirés de ${BASE.days} jours de rendements, puis des ${BASE.days} jours d’une autre période : seuls ${run.same} titres sur 12 restent rangés pareil.`;
    },
    judge: (k) => {
      const run = shortRun(k.days);
      const met = run.same >= SAME;
      return {
        measure: ["Titres rangés pareil sur les deux périodes", `${run.same} sur 12`],
        figures: [["Jours observés par période", String(k.days)], ["Titres rangés avec leur secteur, 1re période", `${run.right} sur 12`]],
        repaired: met,
        status: repaired(met, "avec assez de jours, les corrélations se mesurent bien et les groupes tiennent d’une période à l’autre.",
          "sur si peu de jours, les corrélations sont surtout du bruit, et l’arbre le range comme le reste."),
      };
    },
  },
  {
    id: "stray", name: "Les points isolés", offers: ["groups"], broken: BASE,
    goal: `Coupez l’arbre pour que les deux nuages forment chacun un groupe : au moins ${percent(ENOUGH)} de leurs points bien rangés.`,
    story: () => `Trois observations loin de tout, et l’arbre coupé en deux : ${percent(strayRun(BASE.groups).found)} seulement des points des deux nuages sont bien rangés, car les nuages restent confondus.`,
    judge: (k) => {
      const run = strayRun(k.groups);
      const met = run.found >= ENOUGH;
      return {
        measure: ["Points des deux nuages bien rangés", percent(run.found)],
        figures: [["Groupes demandés", String(k.groups)], ["Groupes d’un seul point", String(sizes(run.labels).filter((n) => n === 1).length)]],
        repaired: met,
        status: repaired(met, "les points isolés ont leurs propres groupes, et les deux nuages apparaissent enfin.",
          k.groups < 5 ? "les points isolés prennent des groupes à eux seuls, et les deux nuages restent confondus." : "coupé trop bas : les nuages se fragmentent à leur tour."),
      };
    },
  },
];

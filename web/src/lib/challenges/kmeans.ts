import { repaired, type Challenge } from "../challenge";
import {
  agreement, best, compact, industries, lloyd, longGroups, manyStarts, randomStart, roundGroups, strayPoint, unequalGroups,
  type Cloud, type Pt, type Run,
} from "../demos/kmeans";
import { num, percentOf } from "../format";
import { LOCALE, tr } from "../i18n";

// The k-means fiche: what the page computes, and the broken groupings of its second moment.

export type Shape = "round" | "long" | "unequal" | "stray";
export const RUNS = 40;
export const KS = Array.from({ length: 11 }, (_, i) => i + 2);
export const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
export const SHAPES: Record<Shape, { name: string; make: (seed: number) => Cloud; k: number }> = {
  round: { name: tr("ronds", "round"), make: roundGroups, k: 3 },
  long: { name: tr("allongés", "elongated"), make: longGroups, k: 2 },
  unequal: { name: tr("inégaux", "unequal"), make: unequalGroups, k: 2 },
  stray: { name: tr("point isolé", "stray point"), make: strayPoint, k: 2 },
};
/** All three centres in the same corner, far from two of the groups. */
export const CORNER: Pt[] = [[0.08, 0.9], [0.15, 0.82], [0.1, 0.75]];
/** Two centres share one group and the third is left with the two others. */
export const TRAP: Pt[] = [[0.2, 0.25], [0.28, 0.35], [0.62, 0.5]];

export const percent = (v: number, digits = 0) => percentOf(v, digits);
/** The industry criteria run into the thousands: written in full, where `num` would switch to powers of ten. */
export const whole = (v: number) => Math.round(v).toLocaleString(LOCALE);
/** The cloud as the algorithm sees it: the second variable possibly in a unit ten times finer. */
export const scaled = (p: Pt, stretched: boolean): Pt => (stretched ? [p[0], p[1] * 10] : p);
export const shown = (p: Pt, stretched: boolean): Pt => (stretched ? [p[0], p[1] / 10] : p);
export const bestStart = (points: Pt[], k: number): { start: Pt[]; run: Run } => {
  const runs = manyStarts(points, k, RUNS);
  const top = best(runs);
  return { start: randomStart(points, k, runs.indexOf(top) + 1), run: top };
};
/** Groups numbered in the order their first member appears, so colours stay put. */
export function renumbered(labels: number[]): number[] {
  const names = new Map<number, number>();
  return labels.map((l) => {
    if (!names.has(l)) names.set(l, names.size);
    return names.get(l)!;
  });
}

// ---- The broken groupings ----

export type KMeansKnobs = { start: "trap" | "best"; stretched: boolean; k: number; starts: "single" | "best" };
export type KMeansId = "trap" | "scale" | "most" | "once";
export type KMeansChallenge = Challenge<KMeansKnobs> & { id: KMeansId; offers: (keyof KMeansKnobs)[] };

const BASE: KMeansKnobs = { start: "best", stretched: false, k: 6, starts: "best" };
const WELL = 0.95; // share of points in their true group that counts as repaired
const FAMILY = 0.99; // share of the industries in their own family that counts as the families found

const round = roundGroups(3);
const memory = new Map<string, unknown>();
const remembered = <T>(key: string, make: () => T): T => {
  if (!memory.has(key)) memory.set(key, make());
  return memory.get(key) as T;
};

/** The round groups, run from the trapped start or from the best of 40, with the stretched unit or not. */
export function groupRun(k: KMeansKnobs) {
  return remembered(`group:${k.start}:${k.stretched}`, () => {
    const points = round.points.map((p) => scaled(p, k.stretched));
    const top = best(manyStarts(round.points, 3, RUNS));
    const found = bestStart(points, 3);
    const start = k.stretched ? found.start.map((c) => shown(c, true)) : k.start === "trap" ? TRAP : bestStart(round.points, 3).start;
    const run = k.start === "trap" && !k.stretched ? lloyd(points, TRAP) : k.stretched ? found.run : lloyd(points, start);
    return { cloud: round, points, start, run, top, agreed: agreement(run.labels, round.truth) };
  });
}

/** The industries, grouped at every k from 2 to 12 by the best of 100 starts, and by 20 single starts. */
export function industryRun() {
  return remembered("industries", () => {
    const data = industries();
    const coords = compact(data.series);
    const grid = KS.map((n) => manyStarts(coords, n, 100));
    return { data, coords, grid };
  });
}

/** Share of the industries grouped with their own family, at a given k, by the best of 100 starts. */
export function recovered(k: number): number {
  const { data, grid } = industryRun();
  return agreement(best(grid[k - 2]).labels, data.truth);
}

export const KMEANS_CHALLENGES: KMeansChallenge[] = [
  {
    id: "trap", name: tr("Un mauvais départ", "A bad start"), offers: ["start"], broken: { ...BASE, start: "trap" },
    goal: tr("Atteignez le critère du meilleur de 40 départs.", "Reach the criterion of the best of 40 starts."),
    story: () => {
      const { run, top } = groupRun({ ...BASE, start: "trap" });
      return tr(
        `Deux centres partent dans le même groupe : l’algorithme s’arrête avec un critère de ${num(run.wcss, 2)}, contre ${num(top.wcss, 2)} pour le meilleur de ${RUNS} départs. Il n’a trouvé qu’un minimum local.`,
        `Two centers start in the same group: the algorithm stops with a criterion of ${num(run.wcss, 2)}, against ${num(top.wcss, 2)} for the best of ${RUNS} starts. It has found only a local minimum.`,
      );
    },
    judge: (k) => {
      const { run, top } = groupRun(k);
      const met = run.wcss <= top.wcss * (1 + 1e-6);
      return {
        measure: [tr("Critère WCSS", "WCSS criterion"), num(run.wcss, 2)],
        figures: [
          [tr(`Meilleur de ${RUNS} départs`, `Best of ${RUNS} starts`), num(top.wcss, 2)],
          [tr("Départ", "Start"), k.start === "trap" ? tr("ce départ-là", "this start") : tr("le meilleur de 40", "the best of 40")],
        ],
        repaired: met,
        status: repaired(met,
          tr("l’algorithme termine aussi bas que le meilleur de 40 départs.", "the algorithm ends as low as the best of 40 starts."),
          tr(`le critère s’arrête à ${num(run.wcss, 2)}, au-dessus du meilleur de ${RUNS} départs.`, `the criterion stops at ${num(run.wcss, 2)}, above the best of ${RUNS} starts.`)),
      };
    },
  },
  {
    id: "scale", name: tr("Oublier de standardiser", "Forgetting to standardize"), offers: ["stretched"], broken: { ...BASE, stretched: true },
    goal: tr(`Classez bien au moins ${percent(WELL)} des points, même avec le meilleur de ${RUNS} départs.`, `Classify at least ${percent(WELL)} of the points correctly, even with the best of ${RUNS} starts.`),
    story: () => {
      const stretched = groupRun({ ...BASE, stretched: true });
      const fair = groupRun(BASE);
      return tr(
        `x₂ exprimée dans une unité dix fois plus fine : les distances ne voient presque plus x₁. Même le meilleur de ${RUNS} départs ne classe bien que ${percent(stretched.agreed)} des points, contre ${percent(fair.agreed)} à la même échelle.`,
        `x₂ is expressed in a unit ten times finer: distances hardly see x₁ any more. Even the best of ${RUNS} starts classifies only ${percent(stretched.agreed)} of the points correctly, against ${percent(fair.agreed)} on the same scale.`,
      );
    },
    judge: (k) => {
      const { run, agreed } = groupRun(k);
      const met = agreed >= WELL;
      return {
        measure: [tr("Bien classés (vrais groupes)", "Correctly classified (true groups)"), percent(agreed)],
        figures: [
          [tr("Critère WCSS", "WCSS criterion"), num(run.wcss, 2)],
          [tr("Unité de x₂", "Unit of x₂"), k.stretched ? tr("10 fois plus fine", "10 times finer") : tr("comme x₁", "same as x₁")],
        ],
        repaired: met,
        status: repaired(met,
          tr("les deux variables pèsent autant dans la distance.", "both variables weigh the same in the distance."),
          tr(`seuls ${percent(agreed)} des points sont bien classés : l’unité de x₂ décide des groupes.`, `only ${percent(agreed)} of the points are correctly classified: the unit of x₂ decides the groups.`)),
      };
    },
  },
  {
    id: "most", name: tr("Minimiser le critère pour choisir k", "Minimizing the criterion to choose k"), offers: ["k"], broken: { ...BASE, k: 12 },
    goal: tr(`Retrouvez les 6 familles d’industries : ${percent(FAMILY)} des industries dans leur famille.`, `Recover the 6 industry families: ${percent(FAMILY)} of the industries in their own family.`),
    story: () => {
      const { grid } = industryRun();
      const values = grid.map((r) => best(r).wcss);
      return tr(
        `Le critère baisse toujours : ${whole(values[0])} avec 2 groupes, ${whole(values[10])} avec 12, et 0 avec 49, un groupe par industrie. Pourtant les industries ont 6 vraies familles : avec k = 12, ${percent(recovered(12))} seulement sont dans la leur.`,
        `The criterion always goes down: ${whole(values[0])} with 2 groups, ${whole(values[10])} with 12, and 0 with 49, one group per industry. Yet the industries have 6 true families: with k = 12, only ${percent(recovered(12))} are in their own.`,
      );
    },
    judge: (k) => {
      const { grid } = industryRun();
      const found = recovered(k.k);
      const met = found >= FAMILY;
      return {
        measure: [tr("Industries dans leur famille", "Industries in their family"), percent(found)],
        figures: [[tr("Critère, meilleur de 100", "Criterion, best of 100"), whole(best(grid[k.k - 2]).wcss)], [tr("Nombre de groupes", "Number of groups"), String(k.k)]],
        repaired: met,
        status: repaired(met,
          tr(`avec k = ${k.k}, les groupes retrouvent les familles : le critère seul n’aurait pas désigné ce k.`, `with k = ${k.k}, the groups recover the families: the criterion alone would not have pointed to this k.`),
          tr(`avec k = ${k.k}, ${percent(found)} des industries seulement sont dans leur famille : minimiser le critère ne désigne pas le bon k.`, `with k = ${k.k}, only ${percent(found)} of the industries are in their family: minimizing the criterion does not point to the right k.`)),
      };
    },
  },
  {
    id: "once", name: tr("Se contenter d’un départ", "Settling for one start"), offers: ["starts"], broken: { ...BASE, starts: "single" },
    goal: tr("Atteignez le critère du meilleur de 100 départs, avec k = 6.", "Reach the criterion of the best of 100 starts, with k = 6."),
    story: () => {
      const { grid } = industryRun();
      const six = grid[4];
      const target = best(six).wcss;
      const ends = six.slice(0, SEEDS.length).map((r) => r.wcss);
      const hits = ends.filter((v) => v < target + 1e-6).length;
      return tr(
        `Sur ${SEEDS.length} lancements à un seul départ, ${hits === 0 ? "aucun n’atteint" : `${hits} atteignent`} le meilleur des 100 (${whole(target)}) : ils finissent entre ${whole(Math.min(...ends))} et ${whole(Math.max(...ends))}. Le pire est affiché.`,
        `Out of ${SEEDS.length} runs with a single start, ${hits === 0 ? "none reaches" : `${hits} reach`} the best of 100 (${whole(target)}): they end between ${whole(Math.min(...ends))} and ${whole(Math.max(...ends))}. The worst is shown.`,
      );
    },
    judge: (k) => {
      const { grid } = industryRun();
      const six = grid[4];
      const target = best(six).wcss;
      const ends = six.slice(0, SEEDS.length).map((r) => r.wcss);
      const shownWcss = k.starts === "best" ? target : Math.max(...ends);
      const met = shownWcss < target + 1e-6;
      return {
        measure: [tr("Critère affiché", "Criterion shown"), whole(shownWcss)],
        figures: [
          [tr("Meilleur de 100 départs", "Best of 100 starts"), whole(target)],
          [tr("Départs", "Starts"), k.starts === "best" ? tr("le meilleur de 100", "the best of 100") : tr("un seul", "a single one")],
        ],
        repaired: met,
        status: repaired(met,
          tr("le meilleur de 100 départs atteint le minimum trouvé.", "the best of 100 starts reaches the minimum found."),
          tr(`un seul départ finit à ${whole(shownWcss)}, au-dessus du meilleur de 100 (${whole(target)}).`, `a single start ends at ${whole(shownWcss)}, above the best of 100 (${whole(target)}).`)),
      };
    },
  },
];

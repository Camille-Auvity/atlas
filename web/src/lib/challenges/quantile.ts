import { repaired, type Challenge } from "../challenge";
import { fitLine, lineAt, type Line } from "../demos/linear";
import type { Point } from "../demos/penalized";
import { bandShare, fitQuantile, fresh, olsBand, quantileBand, sample, type Band } from "../demos/quantile";
import { num, percentOf } from "../format";
import { tr } from "../i18n";

// The broken quantile fits, each on the data its fiche opens with.

export const QUANTILE = { seed: 3, n: 60 };
/** The training set of the band: large enough for the lines of the tails to hold still. */
export const BAND = { seed: 3, n: 120, tail: 0.1 };
/** The sample on which the lines of the tails cross. */
export const CROSS = { seed: 5, n: 20, tail: 0.1 };
/** Three points very low at the right end, where the noise is largest, still inside the chart. */
export const OUTLIERS: Point[] = [{ x: 0.9, y: -1.7 }, { x: 0.95, y: -1.9 }, { x: 0.85, y: -1.6 }];
const SLOPE_TOLERANCE = 0.1;
const BAND_TOLERANCE = 0.08;
export const PART_SIZES = [20, 40, 120];
export const CROSS_SIZES = [20, 30, 40, 60];
const percent = (v: number) => percentOf(v, 0);

export type Method = "mean" | "quantile";
export type QuantileKnobs = { method: Method; tau: number; n: number };
export type QuantileId = "outlier" | "band" | "cross";
export type QuantileChallenge = Challenge<QuantileKnobs> & { id: QuantileId; offers: (keyof QuantileKnobs)[] };

const pointsCache = new Map<string, Point[]>();
/** A training sample, drawn once. */
export const pointsOf = (seed: number, n: number): Point[] => {
  const key = `${seed}/${n}`;
  if (!pointsCache.has(key)) pointsCache.set(key, sample(seed, n));
  return pointsCache.get(key)!;
};
const freshCache = new Map<number, Point[]>();
export const freshOf = (seed: number): Point[] => {
  if (!freshCache.has(seed)) freshCache.set(seed, fresh(seed));
  return freshCache.get(seed)!;
};

/** The slope of the chosen line, on the points with the outliers or without them. */
export function slopeOf(k: QuantileKnobs, withOutliers: boolean): { fit: Line; points: Point[] } {
  const clean = pointsOf(QUANTILE.seed, QUANTILE.n);
  const points = withOutliers ? [...clean, ...OUTLIERS] : clean;
  return { points, fit: k.method === "mean" ? fitLine(points) : fitQuantile(points, k.tau) };
}

/** The share of fresh points inside a band, in each third of the range. */
export const thirds = (band: Band, seed: number): [number, number, number] => {
  const points = freshOf(seed);
  return [bandShare(band, points, 0), bandShare(band, points, 1), bandShare(band, points, 2)];
};

/** The band of a method: two quantile lines, or the least squares line with a constant half-width. */
export const bandOf = (method: Method, points: Point[], tail: number): Band => (method === "quantile" ? quantileBand(points, tail) : olsBand(points, tail));

/** The gap between the upper and the lower line at the two ends of the chart: negative where they cross. */
export const ends = (band: Band): [number, number] => [lineAt(band.high, -1.08) - lineAt(band.low, -1.08), lineAt(band.high, 1.08) - lineAt(band.low, 1.08)];

const BASE: QuantileKnobs = { method: "mean", tau: 0.5, n: CROSS.n };
const name = (m: Method) => (m === "mean" ? tr("des moindres carrés", "least squares") : tr("quantile", "quantile"));

export const QUANTILE_CHALLENGES: QuantileChallenge[] = [
  {
    id: "outlier", name: tr("Trois points aberrants", "Three outliers"), offers: ["method", "tau"], broken: BASE,
    goal: tr(`Gardez la pente à moins de ${num(SLOPE_TOLERANCE)} de ce qu’elle vaut sans ces trois points.`, `Keep the slope within ${num(SLOPE_TOLERANCE)} of what it is without these three points.`),
    story: () => {
      const [without, withThem] = [slopeOf(BASE, false).fit.b, slopeOf(BASE, true).fit.b];
      return tr(`Trois points très bas s’ajoutent aux ${QUANTILE.n} autres, à droite. Pour les moindres carrés, la pente passe de ${num(without)} à ${num(withThem)} : leurs erreurs, élevées au carré, pèsent plus que tout le reste.`,
        `Three very low points join the other ${QUANTILE.n}, on the right. For least squares, the slope goes from ${num(without)} to ${num(withThem)}: their squared errors weigh more than all the rest.`);
    },
    judge: (k) => {
      const [without, withThem] = [slopeOf(k, false).fit.b, slopeOf(k, true).fit.b];
      const gap = Math.abs(withThem - without);
      const met = gap < SLOPE_TOLERANCE;
      return {
        measure: [tr("Pente avec les trois points", "Slope with the three points"), num(withThem)],
        figures: [[tr("Pente sans eux", "Slope without them"), num(without)], [tr("Écart", "Gap"), num(gap)]],
        repaired: met,
        status: repaired(met, tr(`la pente ne bouge que de ${num(gap)} : la droite ${name(k.method)} ne se laisse pas tirer.`, `the slope moves by only ${num(gap)}: the ${name(k.method)} line does not let itself be pulled.`),
          tr(`la pente bouge encore de ${num(gap)} quand les trois points arrivent.`, `the slope still moves by ${num(gap)} when the three points arrive.`)),
      };
    },
  },
  {
    id: "band", name: tr("Une bande qui rate", "A band that misses"), offers: ["method"], broken: { ...BASE, n: BAND.n },
    goal: tr(`Faites tenir 80 % des points neufs dans la bande, à ${percent(BAND_TOLERANCE)} près, dans chaque tiers du graphique.`, `Make 80% of the fresh points fall inside the band, within ${percent(BAND_TOLERANCE)}, in each third of the chart.`),
    story: () => {
      const [left, , right] = thirds(bandOf("mean", pointsOf(BAND.seed, BAND.n), BAND.tail), BAND.seed);
      return tr(`La bande est réglée pour contenir 80 % des points, mais elle a la même largeur partout. À gauche, où le bruit est faible, elle en contient ${percent(left)} ; à droite, où il est fort, ${percent(right)}.`,
        `The band is set to hold 80% of the points, but it has the same width everywhere. On the left, where the noise is weak, it holds ${percent(left)}; on the right, where it is strong, ${percent(right)}.`);
    },
    judge: (k) => {
      const shares = thirds(bandOf(k.method, pointsOf(BAND.seed, BAND.n), BAND.tail), BAND.seed);
      const worst = Math.max(...shares.map((s) => Math.abs(s - 0.8)));
      const met = worst <= BAND_TOLERANCE;
      return {
        measure: [tr("Écart à 80 %, tiers le plus loin", "Gap to 80%, furthest third"), percent(worst)],
        figures: [[tr("Tiers de gauche", "Left third"), percent(shares[0])], [tr("Tiers de droite", "Right third"), percent(shares[2])]],
        repaired: met,
        status: repaired(met, tr(`la bande tient ${percent(shares[0])}, ${percent(shares[1])} et ${percent(shares[2])} des points neufs, de gauche à droite.`, `the band holds ${percent(shares[0])}, ${percent(shares[1])} and ${percent(shares[2])} of the fresh points, from left to right.`),
          tr(`un tiers du graphique s’écarte encore de ${percent(worst)} des 80 % visés.`, `one third of the chart is still ${percent(worst)} away from the 80% aimed at.`)),
      };
    },
  },
  {
    id: "cross", name: tr("Des droites qui se croisent", "Lines that cross"), offers: ["n", "tau"], broken: { ...BASE, tau: CROSS.tail },
    goal: tr("Faites que la droite à 90 % reste au-dessus de celle à 10 % sur tout le graphique.", "Keep the 90% line above the 10% line across the whole chart."),
    story: () => {
      const [left, right] = ends(quantileBand(pointsOf(CROSS.seed, CROSS.n), CROSS.tail));
      const where = left < right ? tr("à gauche", "on the left") : tr("à droite", "on the right");
      return tr(`Avec ${CROSS.n} points, chaque droite est calculée à part. Elles se croisent ${where} du graphique : l’écart entre celle à 90 % et celle à 10 % y vaut ${num(Math.min(left, right))}, alors qu’il ne peut pas être négatif.`,
        `With ${CROSS.n} points, each line is computed on its own. They cross ${where} of the chart: the gap between the 90% line and the 10% line there is ${num(Math.min(left, right))}, when it cannot be negative.`);
    },
    judge: (k) => {
      const [left, right] = ends(quantileBand(pointsOf(CROSS.seed, k.n), k.tau));
      const smallest = Math.min(left, right);
      const met = smallest > 0;
      return {
        measure: [tr("Écart, au bord le plus étroit", "Gap, at the narrowest edge"), num(smallest)],
        figures: [[tr("Écart à gauche", "Gap on the left"), num(left)], [tr("Écart à droite", "Gap on the right"), num(right)]],
        repaired: met,
        status: repaired(met, tr(`avec ${k.n} points, la droite à ${percent(1 - k.tau)} reste au-dessus de celle à ${percent(k.tau)}.`, `with ${k.n} points, the ${percent(1 - k.tau)} line stays above the ${percent(k.tau)} line.`),
          tr(`les droites à ${percent(k.tau)} et ${percent(1 - k.tau)} se croisent encore.`, `the ${percent(k.tau)} and ${percent(1 - k.tau)} lines still cross.`)),
      };
    },
  },
];

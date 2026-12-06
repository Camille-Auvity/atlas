import { repaired, type Challenge } from "../challenge";
import { bellSample, fitLine, funnelSample, lineSample, missRates, rejectionRate, walkSample, type Line, type Ols } from "../demos/linear";
import type { Point } from "../demos/penalized";
import { num, percentOf } from "../format";
import { tr } from "../i18n";

// The broken models of the linear regression fiche, each on the data its fiche opens with.

export const LINE = { seed: 3, n: 24 };
export const OUTLIER_X = 0.97;
const OUTLIER_AT = -1.9;
const SLOPE_TOLERANCE = 0.1;
const FUNNEL_LIMIT = 0.1;
const percent = (v: number) => percentOf(v, 1);

export type LineKnobs = { drop: boolean; height: number; square: boolean; changes: boolean; robust: boolean };
export type LineId = "outlier" | "bell" | "walk" | "funnel";
export type LineChallenge = Challenge<LineKnobs> & { id: LineId; offers: (keyof LineKnobs)[] };
const BASE: LineKnobs = { drop: false, height: OUTLIER_AT, square: false, changes: false, robust: false };

const clean = lineSample(LINE.seed, LINE.n);
const bell = bellSample(3, 30);
const walk = walkSample(7, 60);
const funnel = funnelSample(2, 60);

let rates: { classic: number; white: number } | undefined;
const missed = () => (rates ??= missRates(1000, 60));

/** The points a challenge draws and the line fitted on them; `axis` names a transformed x, `clean` the line before the fault. */
export function lineRun(id: LineId, k: LineKnobs): { points: Point[]; fit: Ols; axis?: string; clean?: Line } {
  if (id === "outlier") {
    const points = k.drop ? clean : [...clean, { x: OUTLIER_X, y: k.height }];
    return { points, fit: fitLine(points), clean: fitLine(clean) };
  }
  if (id === "bell") {
    // 2x² − 1 spans the same range as x; a rescaling changes neither the fit nor R².
    const points = k.square ? bell.map((p) => ({ x: 2 * p.x * p.x - 1, y: p.y })) : bell;
    return { points, fit: fitLine(points), axis: k.square ? tr("x² (étiré)", "x² (stretched)") : undefined };
  }
  if (id === "walk") {
    if (!k.changes) return { points: walk, fit: fitLine(walk), axis: tr("niveau", "level") };
    const steps = walk.slice(1).map((p, i) => ({ x: p.x - walk[i].x, y: p.y - walk[i].y }));
    const reach = Math.max(...steps.map((p) => Math.abs(p.x))) / 0.95; // fits the chart; t does not change
    const points = steps.map((p) => ({ x: p.x / reach, y: p.y / reach }));
    return { points, fit: fitLine(points), axis: tr("variation", "change") };
  }
  return { points: funnel, fit: fitLine(funnel) };
}

const slope = (id: LineId, k: LineKnobs) => lineRun(id, k).fit;

export const LINE_CHALLENGES: LineChallenge[] = [
  {
    id: "outlier", name: tr("Un point aberrant", "An outlier"), offers: ["drop", "height"], broken: BASE,
    goal: tr(`Ramenez la pente à moins de ${num(SLOPE_TOLERANCE)} de ce qu’elle vaut sans ce point.`,
      `Bring the slope to within ${num(SLOPE_TOLERANCE)} of what it is without this point.`),
    story: () => {
      const [without, withIt] = [slope("outlier", { ...BASE, drop: true }), slope("outlier", BASE)];
      return tr(`Un seul point ajouté sur ${clean.length + 1} fait passer la pente de ${num(without.b)} à ${num(withIt.b)}. Son erreur est élevée au carré : la droite préfère se pencher vers lui.`,
        `A single point out of ${clean.length + 1} moves the slope from ${num(without.b)} to ${num(withIt.b)}. Its error is squared, so the line prefers to lean toward it.`);
    },
    judge: (k) => {
      const [fit, without] = [slope("outlier", k), slope("outlier", { ...k, drop: true })];
      const gap = Math.abs(fit.b - without.b);
      const met = gap < SLOPE_TOLERANCE;
      return {
        measure: [tr("Pente estimée β̂", "Estimated slope β̂"), num(fit.b)],
        figures: [[tr("Pente sans le point", "Slope without the point"), num(without.b)], [tr("Écart", "Gap"), num(gap)]],
        repaired: met,
        status: repaired(met, k.drop ? tr("sans le point, la droite revient à sa pente.", "without the point, the line goes back to its slope.") : tr("le point suit presque la droite, il ne la tire plus.", "the point nearly follows the line, so it no longer pulls it."),
          tr(`la pente s’écarte encore de ${num(gap)} de celle des autres points.`, `the slope is still ${num(gap)} away from that of the other points.`)),
      };
    },
  },
  {
    id: "bell", name: tr("Une relation en cloche", "A bell-shaped relationship"), offers: ["square"], broken: BASE,
    goal: tr(`Faites reproduire à la droite au moins ${percentOf(0.8)} des variations de y.`, `Make the line reproduce at least ${percentOf(0.8)} of the variation in y.`),
    story: () => {
      const fit = slope("bell", BASE);
      return tr(`Ici x détermine presque entièrement y, et pourtant la pente vaut ${num(fit.b)} et R² = ${num(fit.r2 < 0.005 ? 0 : fit.r2, 2)}. La relation n’est pas une droite : l’hypothèse de linéarité (A1) ne tient plus.`,
        `Here x almost entirely determines y, and yet the slope is ${num(fit.b)} and R² = ${num(fit.r2 < 0.005 ? 0 : fit.r2, 2)}. The relationship is not a line: the linearity assumption (A1) no longer holds.`);
    },
    judge: (k) => {
      const fit = slope("bell", k);
      const met = fit.r2 >= 0.8;
      return {
        measure: [tr("R² de la droite", "R² of the line"), num(fit.r2 < 0.005 ? 0 : fit.r2, 2)],
        figures: [[tr("Pente estimée β̂", "Estimated slope β̂"), num(fit.b)], [tr("Variable explicative", "Explanatory variable"), k.square ? "x²" : "x"]],
        repaired: met,
        status: repaired(met, tr(`en régressant sur x², la droite reproduit ${percentOf(fit.r2)} des variations de y.`, `regressing on x², the line reproduces ${percentOf(fit.r2)} of the variation in y.`),
          tr("la droite ne reproduit presque rien : la relation est courbe, pas linéaire.", "the line reproduces almost nothing: the relationship is curved, not linear.")),
      };
    },
  },
  {
    id: "walk", name: tr("Deux marches aléatoires", "Two random walks"), offers: ["changes"], broken: BASE,
    goal: tr(`Faites tomber |t| sous ${num(1.96, 2)} : deux séries indépendantes ne doivent pas paraître liées.`, `Bring |t| under ${num(1.96, 2)}: two independent series should not look related.`),
    story: () => {
      const fit = slope("walk", BASE);
      return tr(`Ces deux séries sont deux marches aléatoires indépendantes, et la régression annonce t = ${num(fit.b / fit.se, 1)} et R² = ${num(fit.r2, 2)}. Sur 1 000 paires simulées de 60 dates, |t| dépasse 1,96 dans ${percent(rejectionRate(true, 1000, 60))} des cas, contre ${percent(rejectionRate(false, 1000, 60))} pour des bruits indépendants.`,
        `These two series are independent random walks, and the regression reports t = ${num(fit.b / fit.se, 1)} and R² = ${num(fit.r2, 2)}. Across 1,000 simulated pairs of 60 dates, |t| exceeds 1.96 in ${percent(rejectionRate(true, 1000, 60))} of cases, against ${percent(rejectionRate(false, 1000, 60))} for independent noise.`);
    },
    judge: (k) => {
      const fit = slope("walk", k);
      const t = fit.b / fit.se;
      const met = Math.abs(t) < 1.96;
      return {
        measure: [tr("Statistique t de la pente", "t statistic of the slope"), num(t, 1)],
        figures: [["R²", num(fit.r2, 2)], [tr("Observations", "Observations"), String(fit.n)]],
        repaired: met,
        status: repaired(met, tr("sur les variations, plus aucun lien apparent, comme il se doit pour deux séries indépendantes.", "on the changes, no apparent link anymore, as it should be for two independent series."),
          tr("sur les niveaux, la régression voit un lien là où il n’y en a pas.", "on the levels, the regression sees a link where there is none.")),
      };
    },
  },
  {
    id: "funnel", name: tr("Un bruit qui grandit avec x", "Noise that grows with x"), offers: ["robust"], broken: BASE,
    goal: tr(`Gardez sous ${percent(FUNNEL_LIMIT)} la part des intervalles à 95 % qui ratent la vraie pente.`,
      `Keep the share of 95% intervals that miss the true slope under ${percent(FUNNEL_LIMIT)}.`),
    story: () => {
      const fit = slope("funnel", BASE);
      return tr(`Le bruit grandit loin du centre. La pente reste ${num(fit.b)}, mais son erreur type vaut ${num(fit.se)} en classique et ${num(fit.seWhite)} avec White. Sur 1 000 tirages, l’intervalle à 95 % manque la vraie pente dans ${percent(missed().classic)} des cas en classique.`,
        `The noise grows away from the center. The slope stays ${num(fit.b)}, but its standard error is ${num(fit.se)} the classical way and ${num(fit.seWhite)} with White. Across 1,000 draws, the 95% interval misses the true slope in ${percent(missed().classic)} of cases with the classical error.`);
    },
    judge: (k) => {
      const fit = slope("funnel", k);
      const share = k.robust ? missed().white : missed().classic;
      const met = share < FUNNEL_LIMIT;
      return {
        measure: [tr("Intervalles qui ratent la vraie pente", "Intervals that miss the true slope"), percent(share)],
        figures: [[tr("Erreur type utilisée", "Standard error used"), num(k.robust ? fit.seWhite : fit.se)], [tr("Part visée", "Target share"), percentOf(0.05)]],
        repaired: met,
        status: repaired(met, tr(`avec les erreurs types de White, l’intervalle ne rate la vraie pente que dans ${percent(share)} des cas.`, `with White standard errors, the interval misses the true slope in only ${percent(share)} of cases.`),
          tr(`l’intervalle rate la vraie pente dans ${percent(share)} des cas, au lieu de 5 %.`, `the interval misses the true slope in ${percent(share)} of cases, instead of 5%.`)),
      };
    },
  },
];

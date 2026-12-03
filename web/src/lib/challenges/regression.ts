import { repaired, type Challenge } from "../challenge";
import { bellSample, fitLine, funnelSample, lineSample, missRates, rejectionRate, walkSample, type Line, type Ols } from "../demos/linear";
import type { Point } from "../demos/penalized";
import { fr } from "../format";

// The broken models of the linear regression fiche, each on the data its fiche opens with.

export const LINE = { seed: 3, n: 24 };
export const OUTLIER_X = 0.97;
const OUTLIER_AT = -1.9;
const SLOPE_TOLERANCE = 0.1;
const FUNNEL_LIMIT = 0.1;
const percent = (v: number) => `${fr(v * 100, 1)} %`;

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
    return { points, fit: fitLine(points), axis: k.square ? "x² (étiré)" : undefined };
  }
  if (id === "walk") {
    if (!k.changes) return { points: walk, fit: fitLine(walk), axis: "niveau" };
    const steps = walk.slice(1).map((p, i) => ({ x: p.x - walk[i].x, y: p.y - walk[i].y }));
    const reach = Math.max(...steps.map((p) => Math.abs(p.x))) / 0.95; // fits the chart; t does not change
    const points = steps.map((p) => ({ x: p.x / reach, y: p.y / reach }));
    return { points, fit: fitLine(points), axis: "variation" };
  }
  return { points: funnel, fit: fitLine(funnel) };
}

const slope = (id: LineId, k: LineKnobs) => lineRun(id, k).fit;

export const LINE_CHALLENGES: LineChallenge[] = [
  {
    id: "outlier", name: "Un point aberrant", offers: ["drop", "height"], broken: BASE,
    goal: `Ramenez la pente à moins de ${fr(SLOPE_TOLERANCE)} de ce qu’elle vaut sans ce point.`,
    story: () => {
      const [without, withIt] = [slope("outlier", { ...BASE, drop: true }), slope("outlier", BASE)];
      return `Un seul point ajouté sur ${clean.length + 1} fait passer la pente de ${fr(without.b)} à ${fr(withIt.b)}. Son erreur est élevée au carré : la droite préfère se pencher vers lui.`;
    },
    judge: (k) => {
      const [fit, without] = [slope("outlier", k), slope("outlier", { ...k, drop: true })];
      const gap = Math.abs(fit.b - without.b);
      const met = gap < SLOPE_TOLERANCE;
      return {
        measure: ["Pente estimée β̂", fr(fit.b)],
        figures: [["Pente sans le point", fr(without.b)], ["Écart", fr(gap)]],
        repaired: met,
        status: repaired(met, k.drop ? "sans le point, la droite revient à sa pente." : "le point suit presque la droite, il ne la tire plus.",
          `la pente s’écarte encore de ${fr(gap)} de celle des autres points.`),
      };
    },
  },
  {
    id: "bell", name: "Une relation en cloche", offers: ["square"], broken: BASE,
    goal: "Faites reproduire à la droite au moins 80 % des variations de y.",
    story: () => {
      const fit = slope("bell", BASE);
      return `Ici x détermine presque entièrement y, et pourtant la pente vaut ${fr(fit.b)} et R² = ${fr(fit.r2 < 0.005 ? 0 : fit.r2, 2)}. La relation n’est pas une droite : l’hypothèse de linéarité (A1) ne tient plus.`;
    },
    judge: (k) => {
      const fit = slope("bell", k);
      const met = fit.r2 >= 0.8;
      return {
        measure: ["R² de la droite", fr(fit.r2 < 0.005 ? 0 : fit.r2, 2)],
        figures: [["Pente estimée β̂", fr(fit.b)], ["Variable explicative", k.square ? "x²" : "x"]],
        repaired: met,
        status: repaired(met, `en régressant sur x², la droite reproduit ${fr(fit.r2 * 100, 0)} % des variations de y.`,
          "la droite ne reproduit presque rien : la relation est courbe, pas linéaire."),
      };
    },
  },
  {
    id: "walk", name: "Deux marches aléatoires", offers: ["changes"], broken: BASE,
    goal: "Faites tomber |t| sous 1,96 : deux séries indépendantes ne doivent pas paraître liées.",
    story: () => {
      const fit = slope("walk", BASE);
      return `Ces deux séries sont deux marches aléatoires indépendantes, et la régression annonce t = ${fr(fit.b / fit.se, 1)} et R² = ${fr(fit.r2, 2)}. Sur 1 000 paires simulées de 60 dates, |t| dépasse 1,96 dans ${percent(rejectionRate(true, 1000, 60))} des cas, contre ${percent(rejectionRate(false, 1000, 60))} pour des bruits indépendants.`;
    },
    judge: (k) => {
      const fit = slope("walk", k);
      const t = fit.b / fit.se;
      const met = Math.abs(t) < 1.96;
      return {
        measure: ["Statistique t de la pente", fr(t, 1)],
        figures: [["R²", fr(fit.r2, 2)], ["Observations", String(fit.n)]],
        repaired: met,
        status: repaired(met, "sur les variations, plus aucun lien apparent, comme il se doit pour deux séries indépendantes.",
          "sur les niveaux, la régression voit un lien là où il n’y en a pas."),
      };
    },
  },
  {
    id: "funnel", name: "Un bruit qui grandit avec x", offers: ["robust"], broken: BASE,
    goal: `Gardez sous ${percent(FUNNEL_LIMIT)} la part des intervalles à 95 % qui ratent la vraie pente.`,
    story: () => {
      const fit = slope("funnel", BASE);
      return `Le bruit grandit loin du centre. La pente reste ${fr(fit.b)}, mais son erreur type vaut ${fr(fit.se)} en classique et ${fr(fit.seWhite)} avec White. Sur 1 000 tirages, l’intervalle à 95 % manque la vraie pente dans ${percent(missed().classic)} des cas en classique.`;
    },
    judge: (k) => {
      const fit = slope("funnel", k);
      const share = k.robust ? missed().white : missed().classic;
      const met = share < FUNNEL_LIMIT;
      return {
        measure: ["Intervalles qui ratent la vraie pente", percent(share)],
        figures: [["Erreur type utilisée", fr(k.robust ? fit.seWhite : fit.se)], ["Part visée", "5 %"]],
        repaired: met,
        status: repaired(met, `avec les erreurs types de White, l’intervalle ne rate la vraie pente que dans ${percent(share)} des cas.`,
          `l’intervalle rate la vraie pente dans ${percent(share)} des cas, au lieu de 5 %.`),
      };
    },
  },
];

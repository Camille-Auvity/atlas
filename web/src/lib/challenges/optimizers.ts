import { repaired, type Challenge } from "../challenge";
import { courseStep, HORIZON, LATE, latest, noisy, settled, valley, walk, type Optimizer, type Surface } from "../demos/optimizers";
import type { Beta } from "../demos/descent";
import { fr } from "../format";

// The three broken optimisers. Each starts in a state that fails its goal;
// whether the reader has repaired it is computed, never declared.

export type OptimKnobs = { eta: number; mu: number };

export const NOISY_ETAS = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05];

export const MUCH: OptimKnobs = { eta: courseStep(0.9), mu: 0.99 };
const SLOW: OptimKnobs = { eta: 0.001, mu: 0.9 };
const NOISE: OptimKnobs = { eta: 0.05, mu: 0.9 };

const SOON = 30; // steps allowed on the valley
const IN_TIME = 200; // steps allowed to Adam
const QUIET = 0.1; // loss above the minimum allowed over the last epochs

export type Run = { surface: Surface; path: Beta[]; steps: number };

const run = (surface: Surface, kind: Optimizer, eta: number, mu?: number): Run =>
  ({ surface, path: walk(surface, kind, eta, mu), steps: settled(surface, kind, eta, mu) });
const onValley = (eta: number, mu: number) => run(valley(0.9), "momentum", eta, mu);

/** The momentum on the valley of the course, ρ = 0,9. */
export const valleyRun = ({ eta, mu }: OptimKnobs): Run => onValley(eta, mu);
/** Adam on a milder valley, ρ = 0,5. */
export const slowRun = (eta: number): Run => run(valley(0.5), "adam", eta);
/** The loss above its minimum after each epoch, one example per step. */
export const noiseRun = ({ eta, mu }: OptimKnobs): number[] => noisy("momentum", { batch: 1, eta, mu });

export const stepsText = (steps: number) => (Number.isFinite(steps) ? `${steps} pas` : `jamais en ${HORIZON} pas`);
/** A loss above its minimum, or the word for a walk that has run away. */
export function gapText(v: number): string {
  if (!Number.isFinite(v) || v >= 100) return "explose";
  if (v >= 0.01) return fr(v);
  return v < 0.00001 ? "moins de 0,00001" : plain(Number(v.toPrecision(2)));
}
export const QUIET_GAP = QUIET;

/** A setting without needless zeros. */
const plain = (v: number) => String(v).replace(".", ",");

export type OptimChallenge = Challenge<OptimKnobs> & { id: "much" | "slow" | "noise" };

export const OPTIM_CHALLENGES: OptimChallenge[] = [
  {
    id: "much",
    name: "Trop de momentum",
    goal: `Amenez les deux coefficients à moins de 0,01 de la solution en ${SOON} pas au plus.`,
    broken: MUCH,
    story: () =>
      `Sur la vallée étroite du cours (ρ = 0,9), avec μ = ${plain(MUCH.mu)}, le point garde presque toute sa vitesse : il dépasse le minimum et revient sans cesse. Après ${HORIZON} pas, il n’y est toujours pas ; sans aucun momentum, ${onValley(MUCH.eta, 0).steps} pas suffisaient.`,
    judge: (k) => {
      const { steps } = valleyRun(k);
      const met = steps <= SOON;
      const short = k.mu < 0.5 ? "pas assez de momentum, le point zigzague encore" : "trop de momentum, le point dépasse le minimum et revient";
      return {
        measure: ["Pas pour arriver", stepsText(steps)],
        figures: [["Vitesse gardée μ", plain(k.mu)], ["Sans aucun momentum", stepsText(onValley(k.eta, 0).steps)]],
        repaired: met,
        status: repaired(met, `${steps} pas suffisent pour arriver.`,
          Number.isFinite(steps) ? `${short} (${steps} pas).` : `${short}, sans arriver en ${HORIZON} pas.`),
      };
    },
  },
  {
    id: "slow",
    name: "Adam à pas comptés",
    goal: `Amenez les deux coefficients à moins de 0,01 de la solution en ${IN_TIME} pas au plus.`,
    broken: SLOW,
    story: () => {
      const { surface, path } = slowRun(SLOW.eta);
      return `Adam avec η = 0,001, le réglage par défaut de beaucoup de bibliothèques : chaque coefficient avance d’environ 0,001 au plus par pas, que la pente soit forte ou faible. Après ${HORIZON} pas, β₁ n’a fait que ${fr(path[HORIZON][0] - surface.start[0], 2)} des ${fr(surface.best[0] - surface.start[0], 1)} qui le séparent de sa solution.`;
    },
    judge: ({ eta }) => {
      const { surface, path, steps } = slowRun(eta);
      const met = steps <= IN_TIME;
      // A step that never settles is either too short to get there, or so long that it overshoots.
      const passed = path.some((p) => p[0] >= surface.best[0]);
      const notYet = Number.isFinite(steps)
        ? `il faut ${steps} pas.`
        : passed
          ? `le pas est trop grand : après ${HORIZON} pas, Adam tourne encore autour de la solution.`
          : `en ${HORIZON} pas, β₁ n’a parcouru que ${fr(path[HORIZON][0] - surface.start[0], 2)}.`;
      return {
        measure: ["Pas pour arriver", stepsText(steps)],
        figures: [["Longueur du premier pas", plain(eta)], ["Chemin à faire sur β₁", fr(surface.best[0] - surface.start[0], 1)]],
        repaired: met,
        status: repaired(met, `${steps} pas suffisent pour arriver.`, notYet),
      };
    },
  },
  {
    id: "noise",
    name: "Le momentum dans le bruit",
    goal: `Gardez l’écart au minimum sous ${fr(QUIET, 2)} pendant les ${LATE} dernières époques.`,
    broken: NOISE,
    story: () =>
      `Un seul exemple par pas, η = ${plain(NOISE.eta)}. Sans momentum, l’écart au minimum atteint au plus ${fr(latest(noiseRun({ ...NOISE, mu: 0 })), 2)} sur les ${LATE} dernières époques. Avec μ = ${plain(NOISE.mu)} au même pas, la descente ${gapText(latest(noiseRun(NOISE)))} : le momentum a multiplié le pas, et le bruit avec.`,
    judge: (k) => {
      const gaps = noiseRun(k);
      const late = latest(gaps);
      const met = late < QUIET;
      const notYet = gapText(late) === "explose" ? "la descente explose." : `l’écart atteint encore ${gapText(late)} sur les ${LATE} dernières époques.`;
      return {
        measure: [`Plus grand écart, ${LATE} dernières époques`, gapText(late)],
        figures: [["Pas effectif η / (1 − μ)", plain(Number((k.eta / (1 - k.mu)).toPrecision(2)))], ["Écart à la dernière époque", gapText(gaps[gaps.length - 1])]],
        repaired: met,
        status: repaired(met, `sur les ${LATE} dernières époques, l’écart reste sous ${fr(QUIET, 2)}.`, notYet),
      };
    },
  },
];

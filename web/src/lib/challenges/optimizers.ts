import { repaired, type Challenge } from "../challenge";
import { courseStep, HORIZON, LATE, latest, noisy, settled, valley, walk, type Optimizer, type Surface } from "../demos/optimizers";
import type { Beta } from "../demos/descent";
import { num } from "../format";
import { LANG, tr } from "../i18n";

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

/** A count of steps, in words. */
const stepsOf = (n: number) => tr(`${n} pas`, `${n} ${n === 1 ? "step" : "steps"}`);
export const stepsText = (steps: number) => (Number.isFinite(steps) ? stepsOf(steps) : tr(`jamais en ${HORIZON} pas`, `never within ${HORIZON} steps`));
/** A walk that has run away: its loss is not a number worth writing. */
const ranAway = (v: number) => !Number.isFinite(v) || v >= 100;
/** A loss above its minimum, or the word for a walk that has run away. */
export function gapText(v: number): string {
  if (ranAway(v)) return tr("explose", "blows up");
  if (v >= 0.01) return num(v);
  return v < 0.00001 ? tr("moins de 0,00001", "under 0.00001") : plain(Number(v.toPrecision(2)));
}
export const QUIET_GAP = QUIET;

/** A setting without needless zeros. */
const plain = (v: number) => (LANG === "en" ? String(v) : String(v).replace(".", ","));

export type OptimChallenge = Challenge<OptimKnobs> & { id: "much" | "slow" | "noise" };

export const OPTIM_CHALLENGES: OptimChallenge[] = [
  {
    id: "much",
    name: tr("Trop de momentum", "Too much momentum"),
    goal: tr(`Amenez les deux coefficients à moins de 0,01 de la solution en ${SOON} pas au plus.`, `Bring both coefficients within 0.01 of the solution in ${SOON} steps at most.`),
    broken: MUCH,
    story: () =>
      tr(`Sur la vallée étroite du cours (ρ = 0,9), avec μ = ${plain(MUCH.mu)}, le point garde presque toute sa vitesse : il dépasse le minimum et revient sans cesse. Après ${HORIZON} pas, il n’y est toujours pas ; sans aucun momentum, ${onValley(MUCH.eta, 0).steps} pas suffisaient.`,
        `On the course’s narrow valley (ρ = 0.9), with μ = ${plain(MUCH.mu)}, the point keeps almost all its speed: it overshoots the minimum and comes back again and again. After ${HORIZON} steps, it is still not there; with no momentum at all, ${onValley(MUCH.eta, 0).steps} steps were enough.`),
    judge: (k) => {
      const { steps } = valleyRun(k);
      const met = steps <= SOON;
      const short = k.mu < 0.5 ? tr("pas assez de momentum, le point zigzague encore", "not enough momentum, the point still zigzags") : tr("trop de momentum, le point dépasse le minimum et revient", "too much momentum, the point overshoots the minimum and comes back");
      return {
        measure: [tr("Pas pour arriver", "Steps to get there"), stepsText(steps)],
        figures: [[tr("Vitesse gardée μ", "Speed kept μ"), plain(k.mu)], [tr("Sans aucun momentum", "With no momentum at all"), stepsText(onValley(k.eta, 0).steps)]],
        repaired: met,
        status: repaired(met, tr(`${steps} pas suffisent pour arriver.`, `${stepsOf(steps)} ${steps === 1 ? "is" : "are"} enough to get there.`),
          Number.isFinite(steps) ? tr(`${short} (${steps} pas).`, `${short} (${stepsOf(steps)}).`) : tr(`${short}, sans arriver en ${HORIZON} pas.`, `${short}, without getting there in ${HORIZON} steps.`)),
      };
    },
  },
  {
    id: "slow",
    name: tr("Adam à pas comptés", "Adam on a tight step"),
    goal: tr(`Amenez les deux coefficients à moins de 0,01 de la solution en ${IN_TIME} pas au plus.`, `Bring both coefficients within 0.01 of the solution in ${IN_TIME} steps at most.`),
    broken: SLOW,
    story: () => {
      const { surface, path } = slowRun(SLOW.eta);
      return tr(`Adam avec η = 0,001, le réglage par défaut de beaucoup de bibliothèques : chaque coefficient avance d’environ 0,001 au plus par pas, que la pente soit forte ou faible. Après ${HORIZON} pas, β₁ n’a fait que ${num(path[HORIZON][0] - surface.start[0], 2)} des ${num(surface.best[0] - surface.start[0], 1)} qui le séparent de sa solution.`,
        `Adam with η = 0.001, the default setting of many libraries: each coefficient moves by about 0.001 at most per step, whether the slope is steep or gentle. After ${HORIZON} steps, β₁ has covered only ${num(path[HORIZON][0] - surface.start[0], 2)} of the ${num(surface.best[0] - surface.start[0], 1)} that separate it from its solution.`);
    },
    judge: ({ eta }) => {
      const { surface, path, steps } = slowRun(eta);
      const met = steps <= IN_TIME;
      // A step that never settles is either too short to get there, or so long that it overshoots.
      const passed = path.some((p) => p[0] >= surface.best[0]);
      const notYet = Number.isFinite(steps)
        ? tr(`il faut ${steps} pas.`, `it takes ${stepsOf(steps)}.`)
        : passed
          ? tr(`le pas est trop grand : après ${HORIZON} pas, Adam tourne encore autour de la solution.`, `the step is too big: after ${HORIZON} steps, Adam is still circling the solution.`)
          : tr(`en ${HORIZON} pas, β₁ n’a parcouru que ${num(path[HORIZON][0] - surface.start[0], 2)}.`, `in ${HORIZON} steps, β₁ has covered only ${num(path[HORIZON][0] - surface.start[0], 2)}.`);
      return {
        measure: [tr("Pas pour arriver", "Steps to get there"), stepsText(steps)],
        figures: [[tr("Longueur du premier pas", "Length of the first step"), plain(eta)], [tr("Chemin à faire sur β₁", "Distance to cover on β₁"), num(surface.best[0] - surface.start[0], 1)]],
        repaired: met,
        status: repaired(met, tr(`${steps} pas suffisent pour arriver.`, `${stepsOf(steps)} ${steps === 1 ? "is" : "are"} enough to get there.`), notYet),
      };
    },
  },
  {
    id: "noise",
    name: tr("Le momentum dans le bruit", "Momentum in the noise"),
    goal: tr(`Gardez l’écart au minimum sous ${num(QUIET, 2)} pendant les ${LATE} dernières époques.`, `Keep the gap to the minimum below ${num(QUIET, 2)} over the last ${LATE} epochs.`),
    broken: NOISE,
    story: () =>
      tr(`Un seul exemple par pas, η = ${plain(NOISE.eta)}. Sans momentum, l’écart au minimum atteint au plus ${num(latest(noiseRun({ ...NOISE, mu: 0 })), 2)} sur les ${LATE} dernières époques. Avec μ = ${plain(NOISE.mu)} au même pas, la descente ${gapText(latest(noiseRun(NOISE)))} : le momentum a multiplié le pas, et le bruit avec.`,
        `One example per step, η = ${plain(NOISE.eta)}. With no momentum, the gap to the minimum reaches at most ${num(latest(noiseRun({ ...NOISE, mu: 0 })), 2)} over the last ${LATE} epochs. With μ = ${plain(NOISE.mu)} at the same step, the descent ${ranAway(latest(noiseRun(NOISE))) ? "" : "reaches a gap of "}${gapText(latest(noiseRun(NOISE)))}: momentum multiplied the step, and the noise with it.`),
    judge: (k) => {
      const gaps = noiseRun(k);
      const late = latest(gaps);
      const met = late < QUIET;
      const notYet = ranAway(late) ? tr("la descente explose.", "the descent blows up.") : tr(`l’écart atteint encore ${gapText(late)} sur les ${LATE} dernières époques.`, `the gap still reaches ${gapText(late)} over the last ${LATE} epochs.`);
      return {
        measure: [tr(`Plus grand écart, ${LATE} dernières époques`, `Largest gap, last ${LATE} epochs`), gapText(late)],
        figures: [[tr("Pas effectif η / (1 − μ)", "Effective step η / (1 − μ)"), plain(Number((k.eta / (1 - k.mu)).toPrecision(2)))], [tr("Écart à la dernière époque", "Gap at the last epoch"), gapText(gaps[gaps.length - 1])]],
        repaired: met,
        status: repaired(met, tr(`sur les ${LATE} dernières époques, l’écart reste sous ${num(QUIET, 2)}.`, `over the last ${LATE} epochs, the gap stays below ${num(QUIET, 2)}.`), notYet),
      };
    },
  },
];

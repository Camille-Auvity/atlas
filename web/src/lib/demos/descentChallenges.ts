import { repaired as repairedStatus, type Challenge as Shared, type Judgement } from "../challenge";
import { num } from "../format";
import { tr } from "../i18n";
import { distance, descend, eigen, makeDesign, parabolaPath, regime, stepsToShrink, stochastic, TARGET, type Beta, type Eigen } from "./descent";

// The broken models of the gradient descent fiche. Each starts in a state that
// fails a goal; the reader repairs it with one or two settings, and whether it
// is repaired is computed, never declared.

export type Knobs = { eta: number; rho: number; scale: number; batch: number; decay: boolean; sorted: boolean };
export type ChallengeId = "big" | "small" | "valley" | "scale" | "constant" | "sorted";
type Definition = {
  id: ChallengeId;
  name: string;
  view: "parabola" | "bowl" | "gaps";
  goal: string;
  /** The settings offered to repair it. */
  offers: (keyof Knobs)[];
  broken: Knobs;
};
export type Challenge = Shared<Knobs> & Definition;

export const STEPS = { parabola: 30, bowl: 80 };
export const EPOCHS = 10;
export const START_B = 0;
export const START_BETA: Beta = [-1.5, 2];
export const ETA_RANGE = { min: 0.005, max: 1.2, step: 0.001 };

const NEAR = 0.01; // how close b must get to the minimum
const FAST = 30; // steps allowed to get 1 000 times closer to the solution
const QUIET = 0.2; // loss above the minimum allowed over the last epochs
const LATE = 5;

/** The largest step that stays stable, taken at 85 %, as in the course. */
const comfortable = (big: number) => Math.round((0.85 / big) * 1000) / 1000;
const shape = (rho: number, scale = 1) => eigen(makeDesign(rho, scale).A);
const kappa = (e: Eigen) => e.big / e.small;
const steps = (n: number) => (Number.isFinite(n) ? tr(`${n} pas`, `${n} ${n === 1 ? "step" : "steps"}`) : tr("jamais", "never"));
/** A loss or a distance, or the word for a path that has run away. */
const size = (v: number) => (!Number.isFinite(v) || v >= 1e6 ? tr("explose", "explodes") : v < 0.001 ? tr("moins de 0,001", "under 0.001") : num(v));

const BASE: Knobs = { eta: 0.1, rho: 0.9, scale: 1, batch: 1, decay: false, sorted: false };

const DEFINITIONS: Definition[] = [
  {
    id: "big", name: tr("Un pas trop grand", "A step too big"), view: "parabola", offers: ["eta"],
    goal: tr("Ramenez b à moins de 0,01 du minimum en 30 pas.", "Bring b to within 0.01 of the minimum in 30 steps."),
    broken: { ...BASE, eta: 1.1 },
  },
  {
    id: "small", name: tr("Un pas trop petit", "A step too small"), view: "parabola", offers: ["eta"],
    goal: tr("Ramenez b à moins de 0,01 du minimum en 30 pas.", "Bring b to within 0.01 of the minimum in 30 steps."),
    broken: { ...BASE, eta: 0.01 },
  },
  {
    id: "valley", name: tr("Une vallée étroite", "A narrow valley"), view: "bowl", offers: ["eta", "rho"],
    goal: tr("Soyez 1 000 fois plus près de la solution en 30 pas au plus.", "Get 1,000 times closer to the solution in 30 steps at most."),
    broken: { ...BASE, rho: 0.95, eta: comfortable(shape(0.95).big) },
  },
  {
    id: "scale", name: tr("Oublier de standardiser", "Forgetting to standardize"), view: "bowl", offers: ["eta", "scale"],
    goal: tr("Soyez 1 000 fois plus près de la solution en 30 pas au plus.", "Get 1,000 times closer to the solution in 30 steps at most."),
    broken: { ...BASE, rho: 0.3, scale: 5, eta: comfortable(shape(0.3, 5).big) },
  },
  {
    id: "constant", name: tr("Garder un pas constant", "Keeping a constant step"), view: "gaps", offers: ["decay", "batch"],
    goal: tr("Gardez l’écart au minimum sous 0,20 pendant les 5 dernières époques.", "Keep the gap to the minimum under 0.20 over the last 5 epochs."),
    broken: BASE,
  },
  {
    id: "sorted", name: tr("Ne pas mélanger les données", "Not shuffling the data"), view: "gaps", offers: ["sorted", "batch"],
    goal: tr("Gardez l’écart au minimum sous 0,20 pendant les 5 dernières époques.", "Keep the gap to the minimum under 0.20 over the last 5 epochs."),
    broken: { ...BASE, batch: 32, sorted: true },
  },
];

const batches = (k: Knobs) =>
  stochastic(makeDesign(k.rho, k.scale), START_BETA, { batch: k.batch, eta: k.eta, epochs: EPOCHS, decay: k.decay, sorted: k.sorted });

/** The fewest steps any step size of the slider can reach on this valley. */
function fewest(e: Eigen): number {
  let best = Infinity;
  for (let eta = ETA_RANGE.min; eta <= ETA_RANGE.max; eta += ETA_RANGE.step) best = Math.min(best, stepsToShrink(eta, e));
  return best;
}

/** What goes wrong in the starting state, in figures computed from it. */
export function story(id: ChallengeId): string {
  const { broken } = DEFINITIONS.find((c) => c.id === id)!;
  if (id === "big") {
    const path = parabolaPath(START_B, broken.eta, STEPS.parabola);
    return tr(`Avec η = 1,1, chaque pas saute par-dessus le minimum et retombe 1,2 fois plus loin. Après ${STEPS.parabola} pas : b = ${num(path[STEPS.parabola], 1)}, au lieu de 3.`,
      `With η = 1.1, each step jumps over the minimum and lands 1.2 times farther away. After ${STEPS.parabola} steps: b = ${num(path[STEPS.parabola], 1)}, instead of 3.`);
  }
  if (id === "small") {
    const path = parabolaPath(START_B, broken.eta, STEPS.parabola);
    return tr(`Avec η = 0,01, après ${STEPS.parabola} pas b n’est qu’à ${num(path[STEPS.parabola], 2)}. Il faudrait ${steps(stepsToShrink(broken.eta, { big: 1, small: 1 }))} pour être 1 000 fois plus près du minimum.`,
      `With η = 0.01, after ${STEPS.parabola} steps b is only at ${num(path[STEPS.parabola], 2)}. It would take ${steps(stepsToShrink(broken.eta, { big: 1, small: 1 }))} to get 1,000 times closer to the minimum.`);
  }
  if (id === "valley") {
    const [round, narrow] = [shape(0), shape(broken.rho)];
    return tr(`À ρ = 0,95, la vallée est étroite : κ = ${num(kappa(narrow), 1)}. Même au plus grand pas raisonnable, il faut ${steps(stepsToShrink(broken.eta, narrow))} pour être 1 000 fois plus près, contre ${steps(stepsToShrink(comfortable(round.big), round))} sans corrélation.`,
      `At ρ = 0.95, the valley is narrow: κ = ${num(kappa(narrow), 1)}. Even at the largest reasonable step, it takes ${steps(stepsToShrink(broken.eta, narrow))} to get 1,000 times closer, against ${steps(stepsToShrink(comfortable(round.big), round))} with no correlation.`);
  }
  if (id === "scale") {
    const [fair, raw] = [shape(broken.rho), shape(broken.rho, broken.scale)];
    return tr(`La même relation, x₂ multiplié par 5 : κ passe de ${num(kappa(fair), 1)} à ${num(kappa(raw), 1)}, et le plus grand pas raisonnable de ${num(comfortable(fair.big))} à ${num(broken.eta)}. Il faut ${steps(stepsToShrink(broken.eta, raw))} au lieu de ${steps(stepsToShrink(comfortable(fair.big), fair))}.`,
      `The same relationship, x₂ multiplied by 5: κ goes from ${num(kappa(fair), 1)} to ${num(kappa(raw), 1)}, and the largest reasonable step from ${num(comfortable(fair.big))} to ${num(broken.eta)}. It takes ${steps(stepsToShrink(broken.eta, raw))} instead of ${steps(stepsToShrink(comfortable(fair.big), fair))}.`);
  }
  if (id === "constant") {
    const late = batches(broken).gaps.slice(-LATE);
    return tr(`Une observation par pas et η constant : sur les ${LATE} dernières époques, l’écart au minimum saute entre ${num(Math.min(...late))} et ${num(Math.max(...late))}. Le bruit ne s’éteint jamais.`,
      `One observation per step and a constant η: over the last ${LATE} epochs, the gap to the minimum jumps between ${num(Math.min(...late))} and ${num(Math.max(...late))}. The noise never dies out.`);
  }
  const [ordered, shuffled] = [batches(broken), batches({ ...broken, sorted: false })];
  return tr(`Observations triées selon y et jamais mélangées : après ${EPOCHS} époques, l’écart au minimum vaut ${num(ordered.gaps[EPOCHS])}, contre ${num(shuffled.gaps[EPOCHS])} avec des paquets tirés au hasard. Un paquet trié n’est pas représentatif.`,
    `Observations sorted by y and never shuffled: after ${EPOCHS} epochs, the gap to the minimum is ${num(ordered.gaps[EPOCHS])}, against ${num(shuffled.gaps[EPOCHS])} with batches drawn at random. A sorted batch is not representative.`);
}

/** Where the current settings stand against the goal of a challenge. */
export function judge(id: ChallengeId, k: Knobs): Judgement {
  if (id === "big" || id === "small") {
    const away = Math.abs(parabolaPath(START_B, k.eta, STEPS.parabola)[STEPS.parabola] - TARGET);
    const factor = 1 - 2 * k.eta;
    const stuck = Math.abs(factor) >= 1 - 1e-9;
    const repaired = !stuck && away < NEAR;
    return {
      measure: [tr("Distance de b au minimum, après 30 pas", "Distance from b to the minimum, after 30 steps"), size(away)],
      figures: [[tr("Facteur 1 − 2η", "Factor 1 − 2η"), num(factor)], [tr("Descente", "Descent"), regime(factor)]],
      repaired,
      status: repairedStatus(repaired, tr("après 30 pas, b est à moins de 0,01 de 3.", "after 30 steps, b is within 0.01 of 3."),
        stuck ? tr("à ce pas, le point ne se rapproche jamais du minimum.", "at this step, the point never gets closer to the minimum.")
        : tr(`ça se rapproche, mais après 30 pas b est encore à ${num(away, away < 0.1 ? 3 : 2)} du minimum.`, `it is getting closer, but after 30 steps b is still ${num(away, away < 0.1 ? 3 : 2)} from the minimum.`)),
    };
  }
  if (id === "valley" || id === "scale") {
    const e = shape(k.rho, k.scale);
    const needed = stepsToShrink(k.eta, e);
    const repaired = needed <= FAST;
    let status: string;
    if (repaired) status = repairedStatus(true, tr(`${needed} pas suffisent pour être 1 000 fois plus près.`, `${needed} steps are enough to get 1,000 times closer.`), "");
    else if (!Number.isFinite(needed)) status = repairedStatus(false, "", tr("à ce pas, la descente diverge.", "at this step, the descent diverges."));
    else {
      const best = fewest(e);
      status = repairedStatus(false, "", best > FAST
        ? tr(`il faut ${needed} pas. Sur cette vallée, aucun pas ne descend sous ${best}.`, `it takes ${needed} steps. On this valley, no step size gets below ${best}.`)
        : tr(`la vallée est ronde à présent, c’est le pas qui est trop ${k.eta < 1 / (e.big + e.small) ? "petit" : "grand"} (${needed} pas).`, `the valley is round now, it is the step that is too ${k.eta < 1 / (e.big + e.small) ? "small" : "big"} (${needed} steps).`));
    }
    return {
      measure: [tr("Pas pour être 1 000 fois plus près", "Steps to get 1,000 times closer"), steps(needed)],
      figures: [[tr("Conditionnement κ", "Condition number κ"), num(kappa(e), 1)], [tr("Pas maximal 1/λmax", "Largest step 1/λmax"), num(1 / e.big)]],
      repaired,
      status,
    };
  }
  const { gaps } = batches(k);
  const late = Math.max(...gaps.slice(-LATE));
  const repaired = late < QUIET;
  return {
    measure: [tr("Plus grand écart, 5 dernières époques", "Largest gap, last 5 epochs"), size(late)],
    figures: [[tr("Écart à la dernière époque", "Gap at the last epoch"), size(gaps[EPOCHS])], [tr("Objectif", "Goal"), tr("sous 0,20", "under 0.20")]],
    repaired,
    status: repairedStatus(repaired, tr("sur les 5 dernières époques, l’écart reste sous 0,20.", "over the last 5 epochs, the gap stays under 0.20."),
      !Number.isFinite(late) || late >= 1e6 ? tr("la descente explose.", "the descent explodes.")
      : tr(`l’écart atteint encore ${num(late, 2)} sur les 5 dernières époques.`, `the gap still reaches ${num(late, 2)} over the last 5 epochs.`)),
  };
}

/** The paths drawn for a challenge: where the settings lead, and where the broken state led. */
export const parabolaRun = (k: Knobs): number[] => parabolaPath(START_B, k.eta, STEPS.parabola);
export const bowlRun = (k: Knobs) => {
  const design = makeDesign(k.rho, k.scale);
  const path = descend(design, START_BETA, k.eta, STEPS.bowl);
  return { design, axes: eigen(design.A), path, left: path.map((p) => distance(p, design.best)) };
};
export const gapRun = (k: Knobs): number[] => batches(k).gaps;
export const QUIET_GAP = QUIET;

export const CHALLENGES: Challenge[] = DEFINITIONS.map((c) => ({ ...c, story: () => story(c.id), judge: (k: Knobs) => judge(c.id, k) }));

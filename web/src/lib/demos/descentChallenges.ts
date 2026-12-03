import type { Challenge as Shared, Judgement } from "../challenge";
import { fr } from "../format";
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
const steps = (n: number) => (Number.isFinite(n) ? `${n} pas` : "jamais");
/** A loss or a distance, or the word for a path that has run away. */
const size = (v: number) => (!Number.isFinite(v) || v >= 1e6 ? "explose" : v < 0.001 ? "moins de 0,001" : fr(v));

const BASE: Knobs = { eta: 0.1, rho: 0.9, scale: 1, batch: 1, decay: false, sorted: false };

const DEFINITIONS: Definition[] = [
  {
    id: "big", name: "Un pas trop grand", view: "parabola", offers: ["eta"],
    goal: "Ramenez b à moins de 0,01 du minimum en 30 pas.",
    broken: { ...BASE, eta: 1.1 },
  },
  {
    id: "small", name: "Un pas trop petit", view: "parabola", offers: ["eta"],
    goal: "Ramenez b à moins de 0,01 du minimum en 30 pas.",
    broken: { ...BASE, eta: 0.01 },
  },
  {
    id: "valley", name: "Une vallée étroite", view: "bowl", offers: ["eta", "rho"],
    goal: "Soyez 1 000 fois plus près de la solution en 30 pas au plus.",
    broken: { ...BASE, rho: 0.95, eta: comfortable(shape(0.95).big) },
  },
  {
    id: "scale", name: "Oublier de standardiser", view: "bowl", offers: ["eta", "scale"],
    goal: "Soyez 1 000 fois plus près de la solution en 30 pas au plus.",
    broken: { ...BASE, rho: 0.3, scale: 5, eta: comfortable(shape(0.3, 5).big) },
  },
  {
    id: "constant", name: "Garder un pas constant", view: "gaps", offers: ["decay", "batch"],
    goal: "Gardez l’écart au minimum sous 0,20 pendant les 5 dernières époques.",
    broken: BASE,
  },
  {
    id: "sorted", name: "Ne pas mélanger les données", view: "gaps", offers: ["sorted", "batch"],
    goal: "Gardez l’écart au minimum sous 0,20 pendant les 5 dernières époques.",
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
    return `Avec η = 1,1, chaque pas saute par-dessus le minimum et retombe 1,2 fois plus loin. Après ${STEPS.parabola} pas : b = ${fr(path[STEPS.parabola], 1)}, au lieu de 3.`;
  }
  if (id === "small") {
    const path = parabolaPath(START_B, broken.eta, STEPS.parabola);
    return `Avec η = 0,01, après ${STEPS.parabola} pas b n’est qu’à ${fr(path[STEPS.parabola], 2)}. Il faudrait ${steps(stepsToShrink(broken.eta, { big: 1, small: 1 }))} pour être 1 000 fois plus près du minimum.`;
  }
  if (id === "valley") {
    const [round, narrow] = [shape(0), shape(broken.rho)];
    return `À ρ = 0,95, la vallée est étroite : κ = ${fr(kappa(narrow), 1)}. Même au plus grand pas raisonnable, il faut ${steps(stepsToShrink(broken.eta, narrow))} pour être 1 000 fois plus près, contre ${steps(stepsToShrink(comfortable(round.big), round))} sans corrélation.`;
  }
  if (id === "scale") {
    const [fair, raw] = [shape(broken.rho), shape(broken.rho, broken.scale)];
    return `La même relation, x₂ multiplié par 5 : κ passe de ${fr(kappa(fair), 1)} à ${fr(kappa(raw), 1)}, et le plus grand pas raisonnable de ${fr(comfortable(fair.big))} à ${fr(broken.eta)}. Il faut ${steps(stepsToShrink(broken.eta, raw))} au lieu de ${steps(stepsToShrink(comfortable(fair.big), fair))}.`;
  }
  if (id === "constant") {
    const late = batches(broken).gaps.slice(-LATE);
    return `Une observation par pas et η constant : sur les ${LATE} dernières époques, l’écart au minimum saute entre ${fr(Math.min(...late))} et ${fr(Math.max(...late))}. Le bruit ne s’éteint jamais.`;
  }
  const [ordered, shuffled] = [batches(broken), batches({ ...broken, sorted: false })];
  return `Observations triées selon y et jamais mélangées : après ${EPOCHS} époques, l’écart au minimum vaut ${fr(ordered.gaps[EPOCHS])}, contre ${fr(shuffled.gaps[EPOCHS])} avec des paquets tirés au hasard. Un paquet trié n’est pas représentatif.`;
}

/** Where the current settings stand against the goal of a challenge. */
export function judge(id: ChallengeId, k: Knobs): Judgement {
  if (id === "big" || id === "small") {
    const away = Math.abs(parabolaPath(START_B, k.eta, STEPS.parabola)[STEPS.parabola] - TARGET);
    const factor = 1 - 2 * k.eta;
    const stuck = Math.abs(factor) >= 1 - 1e-9;
    const repaired = !stuck && away < NEAR;
    return {
      measure: ["Distance de b au minimum, après 30 pas", size(away)],
      figures: [["Facteur 1 − 2η", fr(factor)], ["Descente", regime(factor)]],
      repaired,
      status: repaired ? "Réparé : après 30 pas, b est à moins de 0,01 de 3."
        : stuck ? "Pas encore : à ce pas, le point ne se rapproche jamais du minimum."
        : `Pas encore : ça se rapproche, mais après 30 pas b est encore à ${fr(away, away < 0.1 ? 3 : 2)} du minimum.`,
    };
  }
  if (id === "valley" || id === "scale") {
    const e = shape(k.rho, k.scale);
    const needed = stepsToShrink(k.eta, e);
    const repaired = needed <= FAST;
    let status: string;
    if (repaired) status = `Réparé : ${needed} pas suffisent pour être 1 000 fois plus près.`;
    else if (!Number.isFinite(needed)) status = "Pas encore : à ce pas, la descente diverge.";
    else {
      const best = fewest(e);
      status = best > FAST
        ? `Pas encore : il faut ${needed} pas. Sur cette vallée, aucun pas ne descend sous ${best}.`
        : `Pas encore : la vallée est ronde à présent, c’est le pas qui est trop ${k.eta < 1 / (e.big + e.small) ? "petit" : "grand"} (${needed} pas).`;
    }
    return {
      measure: ["Pas pour être 1 000 fois plus près", steps(needed)],
      figures: [["Conditionnement κ", fr(kappa(e), 1)], ["Pas maximal 1/λmax", fr(1 / e.big)]],
      repaired,
      status,
    };
  }
  const { gaps } = batches(k);
  const late = Math.max(...gaps.slice(-LATE));
  const repaired = late < QUIET;
  return {
    measure: ["Plus grand écart, 5 dernières époques", size(late)],
    figures: [["Écart à la dernière époque", size(gaps[EPOCHS])], ["Objectif", "sous 0,20"]],
    repaired,
    status: repaired ? "Réparé : sur les 5 dernières époques, l’écart reste sous 0,20."
      : !Number.isFinite(late) || late >= 1e6 ? "Pas encore : la descente explose."
      : `Pas encore : l’écart atteint encore ${fr(late, 2)} sur les 5 dernières époques.`,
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

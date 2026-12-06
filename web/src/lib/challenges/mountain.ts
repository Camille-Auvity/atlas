import { repaired, type Challenge } from "../challenge";
import { fr } from "../format";
import { FLAT as STILL, lowest, NEAR, run, type Point, type Relief } from "../demos/mountain";

// Three ways a descent fails on a map: it starts on the wrong side of a ridge, its
// step is too large for a narrow valley, its step is too small for a wide one. Each
// starts broken; the reader repairs it with the starting point or the step, and
// whether it is repaired is computed from the walk, never declared.

export type MountainKnobs = { start: Point; eta: number };
export type MountainId = "valley" | "big" | "small";
export type MountainChallenge = Challenge<MountainKnobs> & {
  id: MountainId;
  /** The ground this challenge is played on. */
  relief: Relief;
  steps: number;
  /** The settings offered to repair it, and the range of the step. */
  offers: ("start" | "eta")[];
  etaRange: { min: number; max: number; step: number };
};

const TWO_VALLEYS: Relief = [
  { x: 0.27, y: 0.68, height: -0.7, width: 0.14 },
  { x: 0.74, y: 0.3, height: -1, width: 0.14 },
  { x: 0.5, y: 0.5, height: 0.6, width: 0.16 },
];
const NARROW: Relief = [
  { x: 0.6, y: 0.4, height: -1, width: 0.06 },
  { x: 0.3, y: 0.7, height: 0.5, width: 0.2 },
];
const WIDE: Relief = [{ x: 0.6, y: 0.5, height: -0.6, width: 0.28 }];

const where = ([x, y]: Point) => `(${fr(x, 2)} ; ${fr(y, 2)})`;

type Plan = Omit<MountainChallenge, "story" | "judge" | "goal"> & { floor: number };
const plan = (p: Omit<Plan, "floor">): Plan => ({ ...p, floor: lowest(p.relief).altitude });

const PLANS: Record<MountainId, Plan> = {
  valley: plan({
    id: "valley", name: "Le mauvais creux", relief: TWO_VALLEYS, steps: 120, offers: ["start"],
    etaRange: { min: 0.005, max: 0.05, step: 0.001 }, broken: { start: [0.35, 0.5], eta: 0.03 },
  }),
  big: plan({
    id: "big", name: "Un pas trop grand", relief: NARROW, steps: 60, offers: ["eta"],
    etaRange: { min: 0.001, max: 0.03, step: 0.001 }, broken: { start: [0.66, 0.44], eta: 0.02 },
  }),
  small: plan({
    id: "small", name: "Un pas trop petit", relief: WIDE, steps: 60, offers: ["eta"],
    etaRange: { min: 0.001, max: 0.3, step: 0.001 }, broken: { start: [0.2, 0.3], eta: 0.002 },
  }),
};

const walk = (p: Plan, k: MountainKnobs) => run(p.relief, k.start, k.eta, p.steps);
const arrived = (p: Plan, k: MountainKnobs) => {
  const w = walk(p, k);
  return { w, met: w.altitude < p.floor + NEAR && w.slope < STILL };
};

const goal = (steps: number) => `Arrivez au fond du creux le plus profond, et immobile (pente sous ${fr(STILL, 2)}), en ${steps} pas au plus.`;

function make(p: Plan, story: (w: ReturnType<typeof walk>, p: Plan) => string, notYet: (w: ReturnType<typeof walk>, k: MountainKnobs, p: Plan) => string, done: string): MountainChallenge {
  const { floor, ...challenge } = p;
  return {
    ...challenge,
    goal: goal(p.steps),
    story: () => story(walk(p, p.broken), p),
    judge: (k) => {
      const { w, met } = arrived(p, k);
      return {
        measure: ["Altitude à l’arrivée", fr(w.altitude, 2)],
        figures: [["Le fond du creux le plus profond", fr(floor, 2)], ["Pente à l’arrivée", fr(w.slope, 2)], ["Pas de descente η", fr(k.eta, 3)]],
        repaired: met,
        status: repaired(met, done, notYet(w, k, p)),
      };
    },
  };
}

const valley = make(
  PLANS.valley,
  (w, p) => `Partie de ${where(p.broken.start)}, la descente s’arrête dans le creux de gauche, à l’altitude ${fr(w.altitude, 2)}, alors que le creux le plus profond du relief est à ${fr(p.floor, 2)}. À l’arrivée la pente est nulle : rien ne dit à la descente qu’il existe mieux ailleurs.`,
  (w) => w.slope < STILL
    ? "elle s’est posée dans l’autre creux. Un point où la pente est nulle n’est pas forcément le plus bas : le départ a décidé de la vallée."
    : "elle n’a pas fini de descendre. Gardez un pas modéré, et partez d’un endroit d’où le sol descend vers le creux profond.",
  "d’ici, la pente descend jusqu’au creux le plus profond. Sur un relief à plusieurs creux, le point de départ décide de celui où l’on arrive.",
);

const big = make(
  PLANS.big,
  (w, p) => `Le creux est étroit : sa courbure est grande, et un pas de ${fr(p.broken.eta, 3)} dépasse son fond à chaque fois. Les pas s’éloignent jusqu’à l’altitude ${fr(w.altitude, 2)}, quand le fond est à ${fr(p.floor, 2)} : la descente a quitté le creux.`,
  (w, k, p) => w.altitude > p.floor + 0.3
    ? `avec η = ${fr(k.eta, 3)}, chaque pas dépasse le fond d’un creux si étroit : elle est repartie sur le plat, à l’altitude ${fr(w.altitude, 2)}. Un creux étroit demande un petit pas.`
    : `elle est au fond, mais saute encore d’un bord à l’autre (pente ${fr(w.slope, 2)}) : le pas est juste à la limite de ce que ce creux supporte.`,
  "le pas est assez petit pour que chaque pas reste dans le creux étroit. La limite se lit sur la courbure : η doit rester sous 2 divisé par elle.",
);

const small = make(
  PLANS.small,
  (w, p) => `Le creux est large et sa pente douce, et un pas de ${fr(p.broken.eta, 3)} est minuscule : en ${p.steps} pas la descente n’a rejoint que l’altitude ${fr(w.altitude, 2)}, quand le fond est à ${fr(p.floor, 2)}. Elle va dans le bon sens, mais trop lentement pour arriver.`,
  (w, k, p) => k.eta > 0.2
    ? `avec η = ${fr(k.eta, 3)}, elle dépasse le fond et repart : sur un creux large, la limite est plus haute, mais elle existe.`
    : `en ${p.steps} pas, elle est à l’altitude ${fr(w.altitude, 2)} et la pente est encore de ${fr(w.slope, 2)} : le pas est trop petit pour la pente de ce creux.`,
  "avec un pas plus grand, les mêmes pas couvrent plus de chemin : elle arrive au fond et s’y arrête.",
);

export const MOUNTAIN_CHALLENGES: MountainChallenge[] = [valley, big, small];

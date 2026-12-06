import { repaired, type Challenge } from "../challenge";
import { num } from "../format";
import { tr } from "../i18n";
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

const where = ([x, y]: Point) => `(${num(x, 2)} ; ${num(y, 2)})`;

type Plan = Omit<MountainChallenge, "story" | "judge" | "goal"> & { floor: number };
const plan = (p: Omit<Plan, "floor">): Plan => ({ ...p, floor: lowest(p.relief).altitude });

const PLANS: Record<MountainId, Plan> = {
  valley: plan({
    id: "valley", name: tr("Le mauvais creux", "The wrong hollow"), relief: TWO_VALLEYS, steps: 120, offers: ["start"],
    etaRange: { min: 0.005, max: 0.05, step: 0.001 }, broken: { start: [0.35, 0.5], eta: 0.03 },
  }),
  big: plan({
    id: "big", name: tr("Un pas trop grand", "A step too large"), relief: NARROW, steps: 60, offers: ["eta"],
    etaRange: { min: 0.001, max: 0.03, step: 0.001 }, broken: { start: [0.66, 0.44], eta: 0.02 },
  }),
  small: plan({
    id: "small", name: tr("Un pas trop petit", "A step too small"), relief: WIDE, steps: 60, offers: ["eta"],
    etaRange: { min: 0.001, max: 0.3, step: 0.001 }, broken: { start: [0.2, 0.3], eta: 0.002 },
  }),
};

const walk = (p: Plan, k: MountainKnobs) => run(p.relief, k.start, k.eta, p.steps);
const arrived = (p: Plan, k: MountainKnobs) => {
  const w = walk(p, k);
  return { w, met: w.altitude < p.floor + NEAR && w.slope < STILL };
};

const goal = (steps: number) => tr(`Arrivez au fond du creux le plus profond, et immobile (pente sous ${num(STILL, 2)}), en ${steps} pas au plus.`,
  `Reach the bottom of the deepest hollow, and stand still there (slope under ${num(STILL, 2)}), in ${steps} steps at most.`);

function make(p: Plan, story: (w: ReturnType<typeof walk>, p: Plan) => string, notYet: (w: ReturnType<typeof walk>, k: MountainKnobs, p: Plan) => string, done: string): MountainChallenge {
  const { floor, ...challenge } = p;
  return {
    ...challenge,
    goal: goal(p.steps),
    story: () => story(walk(p, p.broken), p),
    judge: (k) => {
      const { w, met } = arrived(p, k);
      return {
        measure: [tr("Altitude à l’arrivée", "Altitude at arrival"), num(w.altitude, 2)],
        figures: [[tr("Le fond du creux le plus profond", "Bottom of the deepest hollow"), num(floor, 2)], [tr("Pente à l’arrivée", "Slope at arrival"), num(w.slope, 2)], [tr("Pas de descente η", "Descent step η"), num(k.eta, 3)]],
        repaired: met,
        status: repaired(met, done, notYet(w, k, p)),
      };
    },
  };
}

const valley = make(
  PLANS.valley,
  (w, p) => tr(`Partie de ${where(p.broken.start)}, la descente s’arrête dans le creux de gauche, à l’altitude ${num(w.altitude, 2)}, alors que le creux le plus profond du relief est à ${num(p.floor, 2)}. À l’arrivée la pente est nulle : rien ne dit à la descente qu’il existe mieux ailleurs.`,
    `Starting from ${where(p.broken.start)}, the descent stops in the left hollow, at altitude ${num(w.altitude, 2)}, while the deepest hollow of the terrain is at ${num(p.floor, 2)}. At the end the slope is zero: nothing tells the descent that there is something better elsewhere.`),
  (w) => w.slope < STILL
    ? tr("elle s’est posée dans l’autre creux. Un point où la pente est nulle n’est pas forcément le plus bas : le départ a décidé de la vallée.",
      "it settled in the other hollow. A point where the slope is zero is not necessarily the lowest: the start decided the valley.")
    : tr("elle n’a pas fini de descendre. Gardez un pas modéré, et partez d’un endroit d’où le sol descend vers le creux profond.",
      "it has not finished going down. Keep a moderate step, and start from a place where the ground slopes down to the deep hollow."),
  tr("d’ici, la pente descend jusqu’au creux le plus profond. Sur un relief à plusieurs creux, le point de départ décide de celui où l’on arrive.",
    "from here, the slope leads down to the deepest hollow. On terrain with several hollows, the starting point decides which one you end up in."),
);

const big = make(
  PLANS.big,
  (w, p) => tr(`Le creux est étroit : sa courbure est grande, et un pas de ${num(p.broken.eta, 3)} dépasse son fond à chaque fois. Les pas s’éloignent jusqu’à l’altitude ${num(w.altitude, 2)}, quand le fond est à ${num(p.floor, 2)} : la descente a quitté le creux.`,
    `The hollow is narrow: its curvature is large, and a step of ${num(p.broken.eta, 3)} overshoots its bottom every time. The steps drift away up to altitude ${num(w.altitude, 2)}, when the bottom is at ${num(p.floor, 2)}: the descent has left the hollow.`),
  (w, k, p) => w.altitude > p.floor + 0.3
    ? tr(`avec η = ${num(k.eta, 3)}, chaque pas dépasse le fond d’un creux si étroit : elle est repartie sur le plat, à l’altitude ${num(w.altitude, 2)}. Un creux étroit demande un petit pas.`,
      `with η = ${num(k.eta, 3)}, every step overshoots the bottom of so narrow a hollow: it ended up back on the flat ground, at altitude ${num(w.altitude, 2)}. A narrow hollow needs a small step.`)
    : tr(`elle est au fond, mais saute encore d’un bord à l’autre (pente ${num(w.slope, 2)}) : le pas est juste à la limite de ce que ce creux supporte.`,
      `it is at the bottom, but still jumps from one side to the other (slope ${num(w.slope, 2)}): the step is right at the limit of what this hollow can take.`),
  tr("le pas est assez petit pour que chaque pas reste dans le creux étroit. La limite se lit sur la courbure : η doit rester sous 2 divisé par elle.",
    "the step is small enough for every step to stay in the narrow hollow. The limit can be read from the curvature: η must stay under 2 divided by it."),
);

const small = make(
  PLANS.small,
  (w, p) => tr(`Le creux est large et sa pente douce, et un pas de ${num(p.broken.eta, 3)} est minuscule : en ${p.steps} pas la descente n’a rejoint que l’altitude ${num(w.altitude, 2)}, quand le fond est à ${num(p.floor, 2)}. Elle va dans le bon sens, mais trop lentement pour arriver.`,
    `The hollow is wide and its slope gentle, and a step of ${num(p.broken.eta, 3)} is tiny: in ${p.steps} steps the descent has only reached altitude ${num(w.altitude, 2)}, when the bottom is at ${num(p.floor, 2)}. It goes the right way, but too slowly to get there.`),
  (w, k, p) => k.eta > 0.2
    ? tr(`avec η = ${num(k.eta, 3)}, elle dépasse le fond et repart : sur un creux large, la limite est plus haute, mais elle existe.`,
      `with η = ${num(k.eta, 3)}, it overshoots the bottom and leaves again: on a wide hollow the limit is higher, but it exists.`)
    : tr(`en ${p.steps} pas, elle est à l’altitude ${num(w.altitude, 2)} et la pente est encore de ${num(w.slope, 2)} : le pas est trop petit pour la pente de ce creux.`,
      `in ${p.steps} steps, it is at altitude ${num(w.altitude, 2)} and the slope is still ${num(w.slope, 2)}: the step is too small for the slope of this hollow.`),
  tr("avec un pas plus grand, les mêmes pas couvrent plus de chemin : elle arrive au fond et s’y arrête.",
    "with a larger step, the same number of steps covers more ground: it reaches the bottom and stops there."),
);

export const MOUNTAIN_CHALLENGES: MountainChallenge[] = [valley, big, small];

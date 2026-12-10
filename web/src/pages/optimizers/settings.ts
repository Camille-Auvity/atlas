import { SKY, CORAL, AMBER } from "../../components/lab/view";
import { legendKeys } from "../../components/lab/patterns";
import type { PatternName } from "../../components/lab/patterns";
import { stepper, type Optimizer } from "../../lib/demos/optimizers";
import { LANG, tr } from "../../lib/i18n";

export const PARTS = [
  { id: "keep", name: tr("Prendre du momentum", "Picking up momentum") },
  { id: "uneven", name: tr("Des pentes inégales", "Uneven slopes") },
  { id: "batch", name: tr("Dans le bruit", "In the noise") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  keep: tr("La vallée du cours : deux variables dont vous réglez la corrélation. Gardez une part de la vitesse d’un pas à l’autre, et comparez avec la descente sans momentum.", "The course’s valley: two variables whose correlation you set. Keep a share of the speed from one step to the next, and compare with the descent without momentum."),
  uneven: tr("Un réglage reçoit des pentes bien plus fortes que l’autre. Creusez l’écart, et voyez qui arrive encore.", "One parameter gets much steeper slopes than the other. Widen the gap, and see who still gets there."),
  batch: tr("La pente n’est plus calculée sur les 400 points, mais sur quelques-uns à la fois. Comparez les trois optimiseurs dans ce bruit, chacun à son meilleur pas.", "The slope is no longer computed on all 400 points, but on a few at a time. Compare the three optimizers in this noise, each at its best step."),
};

export const VALLEY = tr("Les variables sont-elles corrélées ?", "Are the variables correlated?");
export const KEEP = tr("Quelle part de vitesse garder ?", "How much speed to keep?");
export const RATIO = tr("Quel écart entre les deux pentes ?", "What gap between the two slopes?");
export const BATCH = tr("Combien d’exemples par pas ?", "How many examples per step?");
export const DECAY = tr("Le pas décroît-il au fil des époques ?", "Does the step shrink over the epochs?");
export const SIZE = tr("Quelle taille de pas ?", "What step size?");

export const RHOS = [0, 0.5, 0.9, 0.95, 0.99];
export const RATIOS = [1, 3, 10, 30, 100, 300, 1000];
export const OPENING = { rho: 0.95, mu: 0.5, ratio: 100, batch: 1, decay: false };
export const MU = 0.9;
/** The lesson starts the momentum from nothing, to let the answer show the difference. */
export const TOO_MUCH = 0.99;

export const KINDS: Optimizer[] = ["sgd", "momentum", "adam"];
export const NAMES: Record<Optimizer, string> = { sgd: tr("descente simple", "plain descent"), momentum: tr("momentum 0,9", "momentum 0.9"), adam: "Adam" };
export const LABELS: Record<Optimizer, string> = { sgd: tr("Descente simple", "Plain descent"), momentum: tr("Momentum 0,9", "Momentum 0.9"), adam: "Adam" };
export const COLORS: Record<Optimizer, string> = { sgd: SKY, momentum: CORAL, adam: AMBER };
/** The key of the three optimizers on a line chart, each with the pattern its line is drawn in. */
export const LEGEND = KINDS.map((kind, k): [string, string, PatternName | undefined] => [COLORS[kind], NAMES[kind], legendKeys(KINDS.map(() => ({})))[k]]);

/** A setting without needless zeros. */
export const point = (text: string) => (LANG === "en" ? text : text.replace(".", ","));
export const plain = (v: number) => point(String(Number(v.toPrecision(3))));

/** L(θ) = (θ − 3)², two steps from nothing with each optimiser. */
export const byHand = (kind: Optimizer) => {
  const next = stepper(kind, 0.1, MU);
  const first = next([0], [-6])[0];
  return [first, next([first], [2 * (first - 3)])[0]];
};

export const WHICH: [situation: string, choice: string, why: string][] = [
  [tr("Un bol bien rond", "A nicely round bowl"), tr("la descente simple", "plain descent"), tr("un seul réglage à choisir, et elle va droit au but", "a single setting to choose, and it goes straight to the goal")],
  [tr("Une vallée longue et étroite", "A long, narrow valley"), tr("le momentum, μ réglé", "momentum, with μ tuned"), tr("les allers-retours se compensent, la direction plate avance", "the back-and-forth cancels out, the flat direction moves forward")],
  [tr("Des pentes très inégales d’un réglage à l’autre", "Very uneven slopes from one parameter to the other"), "Adam", tr("chaque réglage avance à sa foulée ; moins net si la vallée est en biais", "each parameter moves at its own stride; less clear-cut if the valley is slanted")],
  [tr("Un réseau de neurones, pour commencer", "A neural network, to start with"), "Adam", tr("l’usage, avec peu d’essais à faire sur le pas", "the usual choice, with few trials to run on the step")],
  [tr("Des mini-lots, et un résultat précis", "Mini-batches, and a precise result"), tr("l’un des trois, avec un pas qui décroît", "any of the three, with a shrinking step"), tr("à pas constant, le bruit ne s’éteint pas ; il faut alors partir de plus haut", "with a constant step, the noise does not die out; you then have to start from higher up")],
  [tr("Des variables d’échelles très différentes", "Features on very different scales"), tr("d’abord les standardiser", "standardize them first"), tr("corriger la vallée vaut mieux que la subir", "fixing the valley beats putting up with it")],
];

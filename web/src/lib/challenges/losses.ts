import { repaired, type Challenge } from "../challenge";
import { fitLine, lineAt, type Line } from "../demos/linear";
import { fitBoundary, fitRobust, follow, probabilitySlope, wrongSide, type BoundaryLoss, type ProbabilityLoss, type RegressionLoss } from "../demos/losses";
import { activate } from "../demos/neuron";
import type { Point } from "../demos/penalized";
import { num, percentOf } from "../format";
import { tr } from "../i18n";

// The points of the three parts of the fiche, set by hand, and the three ways a loss goes wrong.

/** Eleven observations close to a rising line. */
export const OTHERS: Point[] = [-0.56, -0.58, -0.38, -0.17, -0.21, -0.04, 0.18, 0.13, 0.34, 0.53, 0.53]
  .map((y, i) => ({ x: Math.round((-0.9 + 0.15 * i) * 100) / 100, y }));
/** The line they follow without the one set apart, by least squares. */
const OTHERS_LINE = (() => {
  const { a, b } = fitLine(OTHERS);
  return { a, b };
})();

/** The values offered for the threshold of Huber. */
export const THRESHOLDS = [0.05, 0.1, 0.2, 0.4, 0.7, 1];

/** The settings the three parts open with. */
export const OPENING = { point: { x: 0.85, y: -0.6 } as Point, delta: 0.2, margin: -0.5, z: -4 };

export type LineRun = {
  points: Point[];
  lines: Record<RegressionLoss, Line>;
  /** The line of the other points alone. */
  others: Line;
  /** How far the slope of each line is from theirs. */
  shift: Record<RegressionLoss, number>;
};

export function lineRun(point: Point, delta: number): LineRun {
  const points = [...OTHERS, point];
  const lines = { squared: fitRobust(points, "squared", delta), absolute: fitRobust(points, "absolute", delta), huber: fitRobust(points, "huber", delta) };
  const gap = (line: Line) => Math.abs(line.b - OTHERS_LINE.b);
  return { points, lines, others: OTHERS_LINE, shift: { squared: gap(lines.squared), absolute: gap(lines.absolute), huber: gap(lines.huber) } };
}

/** The miss of the point set apart, measured from the line of the others. */
export const missOf = (point: Point): number => point.y - lineAt(OTHERS_LINE, point.x);

const labelled = (xs: number[], y: 1 | -1): Point[] => xs.map((x) => ({ x, y }));
/** Two classes on one variable, which overlap a little around zero. */
const NEAR = [
  ...labelled([-1.25, -1.1, -0.95, -0.8, -0.66, -0.54, -0.42, -0.3, -0.2, 0.02], -1),
  ...labelled([-0.12, -0.01, 0.08, 0.17, 0.46, 0.6, 0.75, 0.9, 1.05, 1.2], 1),
];
/** Ten more of the class +1, very far on their own side. */
const FAR = labelled([3.2, 3.4, 3.6, 3.8, 4, 4.2, 4.4, 4.6, 4.8, 5], 1);

export type BoundaryRun = {
  data: Point[];
  line: Line;
  /** Where the score is nothing: the class said changes there. */
  threshold: number;
  wrong: number[];
};

const known = new Map<string, BoundaryRun>();
export function boundaryRun(loss: BoundaryLoss, far: boolean): BoundaryRun {
  const key = `${loss} ${far}`;
  let run = known.get(key);
  if (!run) {
    const data = far ? [...NEAR, ...FAR] : NEAR;
    const line = fitBoundary(data, loss);
    known.set(key, (run = { data, line, threshold: -line.a / line.b, wrong: wrongSide(data, line) }));
  }
  return run;
}

/** The score a model starts from when it is sure of no, the answer being yes. */
export const SURE = -7;
export const STEPS = 20;
export const RATES = [0.25, 0.5, 1, 2, 5, 10];

export type StepsRun = {
  path: number[];
  /** The probability given to yes before the first step and after each one. */
  probabilities: number[];
  /** The first step after which yes is the more likely, or nothing within the steps allowed. */
  crossed: number | null;
  /** How steep the loss is at the start. */
  push: number;
};

export function stepsRun(loss: ProbabilityLoss, rate: number): StepsRun {
  const path = follow(loss, SURE, rate, STEPS);
  const at = path.findIndex((z) => z > 0);
  return { path, probabilities: path.map((z) => activate("sigmoid", z)), crossed: at < 0 ? null : at, push: Math.abs(probabilitySlope(loss, SURE)) };
}

export type LossKnobs = { line: RegressionLoss; delta: number; boundary: BoundaryLoss; learn: ProbabilityLoss; rate: number };
export type LossId = "lone" | "far" | "stuck";
export type LossChallenge = Challenge<LossKnobs> & { id: LossId };

const BROKEN: LossKnobs = { line: "squared", delta: 1, boundary: "squared", learn: "squared", rate: 1 };
/** The point of the first challenge: a wrong answer at the right end of the cloud. */
export const LONE: Point = { x: 0.85, y: -1.8 };
const CLOSE = 0.1;
const percent = (p: number) => percentOf(p, p < 0.01 ? 3 : 1);

export const LOSS_CHALLENGES: LossChallenge[] = [
  {
    id: "lone", name: tr("Un seul point emporte la droite", "One point drags the line away"), broken: BROKEN,
    goal: tr(`Retrouvez à ${num(CLOSE, 1)} près la pente que suivent les ${OTHERS.length} autres points (${num(OTHERS_LINE.b, 2)}), sans retirer le point.`,
      `Get the slope that the other ${OTHERS.length} points follow (${num(OTHERS_LINE.b, 2)}) to within ${num(CLOSE, 1)}, without removing the point.`),
    story: () => {
      const { lines, others } = lineRun(LONE, BROKEN.delta);
      return tr(`Une seule réponse est fausse parmi ${OTHERS.length + 1}. La droite des moindres carrés prend une pente de ${num(lines.squared.b, 2)} au lieu de ${num(others.b, 2)}.`,
        `Just one answer in ${OTHERS.length + 1} is wrong. The least-squares line takes a slope of ${num(lines.squared.b, 2)} instead of ${num(others.b, 2)}.`);
    },
    judge: (k) => {
      const { lines, others, shift } = lineRun(LONE, k.delta);
      const met = shift[k.line] <= CLOSE;
      return {
        measure: [tr("Pente de la droite", "Slope of the line"), num(lines[k.line].b, 2)],
        figures: [[tr("Pente des autres points", "Slope of the other points"), num(others.b, 2)], [tr("Écart de pente", "Slope gap"), num(shift[k.line], 2)]],
        repaired: met,
        status: repaired(met, tr("le point à l’écart ne tire plus qu’avec une force limitée.", "the stray point now pulls with limited force only."),
          k.line === "huber"
            ? tr("le seuil de Huber est si haut que le point tire encore fort.", "the Huber threshold is so high that the point still pulls hard.")
            : tr("l’écart étant élevé au carré, plus ce point est loin, plus il tire, sans limite.", "since the gap is squared, the farther this point is, the harder it pulls, without limit.")),
      };
    },
  },
  {
    id: "far", name: tr("Trop bien classés", "Too well classified"), broken: BROKEN,
    goal: tr(`Revenez à ${boundaryRun("squared", false).wrong.length} erreurs au plus, en gardant le groupe de droite.`, `Get back to ${boundaryRun("squared", false).wrong.length} errors at most, keeping the group on the right.`),
    story: () => {
      const before = boundaryRun("squared", false);
      const after = boundaryRun("squared", true);
      return tr(`Dix points de la classe bleue rejoignent les données, bien classés et très loin de la frontière. La frontière au carré glisse de ${num(before.threshold, 2)} à ${num(after.threshold, 2)}, et les erreurs passent de ${before.wrong.length} sur ${before.data.length} à ${after.wrong.length} sur ${after.data.length}.`,
        `Ten points of the blue class join the data, well classified and very far from the boundary. The squared-loss boundary slides from ${num(before.threshold, 2)} to ${num(after.threshold, 2)}, and the errors go from ${before.wrong.length} out of ${before.data.length} to ${after.wrong.length} out of ${after.data.length}.`);
    },
    judge: (k) => {
      const { wrong, data, threshold } = boundaryRun(k.boundary, true);
      const allowed = boundaryRun("squared", false).wrong.length;
      const met = wrong.length <= allowed;
      return {
        measure: [tr("Points mal classés", "Points misclassified"), tr(`${wrong.length} sur ${data.length}`, `${wrong.length} of ${data.length}`)],
        figures: [[tr("Frontière en x =", "Boundary at x ="), num(threshold, 2)], [tr("Sans le groupe, au carré", "Without the group, squared"), num(boundaryRun("squared", false).threshold, 2)]],
        repaired: met,
        status: repaired(met, tr("cette perte ne demande presque rien aux points bien classés et loin de la frontière.", "this loss asks almost nothing of points that are well classified and far from the boundary."),
          k.boundary === "absolute"
            ? tr("la valeur absolue punit elle aussi un score trop grand, et résister aux valeurs aberrantes ne suffit pas.", "the absolute value also punishes a score that is too large, and resisting outliers is not enough.")
            : tr("au carré, un score de 3 pour la classe +1 coûte autant qu’un score de −1, et la droite se couche pour l’éviter.", "squared, a score of 3 for class +1 costs as much as a score of −1, and the line tilts to avoid it.")),
      };
    },
  },
  {
    id: "stuck", name: tr("Faux, et presque immobile", "Wrong, and barely moving"), broken: BROKEN,
    goal: tr(`Faites passer la probabilité de la bonne réponse au-dessus de 50 % en ${STEPS} pas au plus.`, `Get the probability of the right answer above 50% in ${STEPS} steps at most.`),
    story: () => {
      const { probabilities } = stepsRun(BROKEN.learn, BROKEN.rate);
      return tr(`La bonne réponse est oui, et le modèle ne lui donne presque aucune chance. Après ${STEPS} pas de descente sur l’erreur au carré, sa probabilité est passée de ${percent(probabilities[0])} à ${percent(probabilities[STEPS])}.`,
        `The right answer is yes, and the model gives it almost no chance. After ${STEPS} descent steps on the squared error, its probability went from ${percent(probabilities[0])} to ${percent(probabilities[STEPS])}.`);
    },
    judge: (k) => {
      const { probabilities, crossed, push } = stepsRun(k.learn, k.rate);
      const met = crossed !== null;
      return {
        measure: [tr(`Probabilité après ${STEPS} pas`, `Probability after ${STEPS} steps`), percent(probabilities[STEPS])],
        figures: [[tr("Dépasse 50 % au pas", "Passes 50% at step"), crossed === null ? tr("jamais", "never") : String(crossed)], [tr("Pente au départ", "Slope at the start"), num(push, 4)]],
        repaired: met,
        status: repaired(met, tr(`avec l’entropie croisée, la pente reste d’au moins ${num(0.5, 1)} tant que le modèle se trompe.`, `with cross-entropy, the slope stays at ${num(0.5, 1)} or more as long as the model is wrong.`),
          k.learn === "cross"
            ? tr("la pente est là, mais le pas est trop petit pour y arriver à temps.", "the slope is there, but the step is too small to get there in time.")
            : tr("à cet endroit la sigmoïde est plate et l’erreur au carré en hérite, si bien que chaque pas ne déplace presque rien.", "here the sigmoid is flat and the squared error inherits that, so each step hardly moves anything.")),
      };
    },
  },
];

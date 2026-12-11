import { repaired, type Challenge } from "../challenge";
import type { Row } from "../demos/cart";
import { CELLS } from "../../components/lab/featureView";
import { decision, fitShape, KERNEL_DATA, kernelValue, sampleShape, standardise, type Fit, type Kernel, type Shape } from "../demos/kernels";
import { svmError } from "../demos/svm";
import { num, percentOf } from "../format";
import { tr } from "../i18n";

// The kernels of the fiche on shapes no straight line separates, and the three machines it breaks.

export const C_SHOWN = 10;
export const GAMMA_SHOWN = 3;
const percent = (v: number, digits = 0) => percentOf(v, digits);

export type KernelChoice = "linear" | "poly2" | "poly5" | "rbf";
export const CHOICES: KernelChoice[] = ["linear", "poly2", "poly5", "rbf"];
export const kernelOf = (choice: KernelChoice, gamma = GAMMA_SHOWN): Kernel =>
  choice === "linear" ? { kind: "linear" } : choice === "rbf" ? { kind: "rbf", gamma } : { kind: "poly", degree: choice === "poly2" ? 2 : 5 };
export const choiceName = (choice: KernelChoice): string => ({
  linear: tr("linéaire", "linear"), poly2: tr("polynomial, degré 2", "polynomial, degree 2"), poly5: tr("polynomial, degré 5", "polynomial, degree 5"), rbf: tr("gaussien", "Gaussian"),
})[choice];

const once = <T>(store: Map<string, T>, key: string, build: () => T): T => {
  let found = store.get(key);
  if (found === undefined) store.set(key, (found = build()));
  return found;
};

// ——— The shapes ———

const shapes = new Map<string, { train: Row[]; test: Row[]; valid: Row[] }>();
export function shapeData(shape: Shape) {
  return once(shapes, shape, () => ({
    train: sampleShape(shape, KERNEL_DATA.seed, KERNEL_DATA.n),
    valid: sampleShape(shape, 77, 100),
    test: sampleShape(shape, 900, KERNEL_DATA.test),
  }));
}

export type ShapeRun = Fit & { field: (x: number[]) => number; rows: Row[] };
const fits = new Map<string, ShapeRun>();
/** A kernel machine on one shape, fitted once. */
export function shapeRun(shape: Shape, kernel: Kernel, C = C_SHOWN): ShapeRun {
  return once(fits, `${shape} ${JSON.stringify(kernel)} ${C}`, () => {
    const { train, test } = shapeData(shape);
    const fit = fitShape(train, test, kernel, C);
    return { ...fit, rows: train, field: (x) => decision(fit.model, x) };
  });
}

// ——— The similarity of a point to the others ———

export type Anchor = "corner" | "middle" | "far";
export const ANCHORS: Record<Anchor, [number, number]> = { corner: [0.15, 0.15], middle: [0.5, 0.5], far: [0.85, 0.85] };
/** The similarity to an anchor, as a share of the largest one on the unit square, in every cell. */
export function similarityField(kernel: Kernel, anchor: Anchor): number[] {
  const values = CELLS.map((c) => kernelValue(kernel, ANCHORS[anchor], c));
  const top = Math.max(...values.map(Math.abs)) || 1;
  return values.map((v) => v / top);
}
/** The similarity of two points, scaled so that a point is at 1 from itself. */
export const normalised = (kernel: Kernel, a: number[], b: number[]): number => kernelValue(kernel, a, b) / Math.sqrt(kernelValue(kernel, a, a) * kernelValue(kernel, b, b));

// ——— The choice of C and gamma ———

export const GRID_C = [0.1, 1, 10, 100];
export const GRID_GAMMA = [0.1, 0.3, 1, 3, 10, 30, 100];
export type Cell = { C: number; gamma: number; valid: number; test: number };
let grid: { cells: Cell[]; chosen: Cell; best: Cell } | null = null;
/** The error on validation and on new points of every pair; the pair kept is the first lowest on validation, the simplest on a tie. */
export function gridRun() {
  if (!grid) {
    const { valid, test } = shapeData("moons");
    const cells: Cell[] = [];
    for (const C of GRID_C) {
      for (const gamma of GRID_GAMMA) {
        const model = shapeRun("moons", { kind: "rbf", gamma }, C).model;
        cells.push({ C, gamma, valid: svmError(model, valid), test: svmError(model, test) });
      }
    }
    const chosen = cells.reduce((a, b) => (b.valid < a.valid - 1e-12 ? b : a));
    const best = cells.reduce((a, b) => (b.test < a.test - 1e-12 ? b : a));
    grid = { cells, chosen, best };
  }
  return grid;
}

// ——— A column that is written too big ———

/** The second column of the moons written 100 times larger, as an amount in a bigger unit would be. */
export const UNIT = 100;
const stretch = (rows: Row[]): Row[] => rows.map((r) => ({ ...r, x: [r.x[0], r.x[1] * UNIT] }));
export type ScaleRun = Fit & { field: (x: number[]) => number; rows: Row[] };
const scales = new Map<string, ScaleRun>();
export function scaleRun(scaled: boolean, gamma = 1): ScaleRun {
  return once(scales, `${scaled} ${gamma}`, () => {
    const { train, test } = shapeData("moons");
    const raw = { train: stretch(train), test: stretch(test) };
    const to = scaled ? standardise(raw.train) : (x: number[]) => x;
    const fit = fitShape(raw.train.map((r) => ({ ...r, x: to(r.x) })), raw.test.map((r) => ({ ...r, x: to(r.x) })), { kind: "rbf", gamma }, C_SHOWN);
    // The chart is drawn on the unit square: its points are written in the units of the file before the model sees them.
    return { ...fit, rows: train, field: (x) => decision(fit.model, to([x[0], x[1] * UNIT])) };
  });
}

// ——— The broken machines ———

export type KernelKnobs = { kernel: KernelChoice; gamma: number; scaled: boolean };
export type KernelId = "xor" | "wide" | "units";
export type KernelChallenge = Challenge<KernelKnobs> & { id: KernelId; offers: (keyof KernelKnobs)[] };
export const WIDE_GAMMAS = [0.1, 0.3, 1, 3, 10];
const BASE: KernelKnobs = { kernel: "linear", gamma: 0.1, scaled: false };
const XOR_ERROR = 0.1;
const WIDE_ERROR = 0.05;
const UNITS_ERROR = 0.08;

export const challengeRun = (id: KernelId, k: KernelKnobs): ShapeRun | ScaleRun =>
  id === "xor" ? shapeRun("xor", kernelOf(k.kernel)) : id === "wide" ? shapeRun("ring", { kind: "rbf", gamma: k.gamma }) : scaleRun(k.scaled);

export const KERNEL_CHALLENGES: KernelChallenge[] = [
  {
    id: "xor", name: tr("Un noyau linéaire sur des quartiers croisés", "A linear kernel on crossed quarters"), offers: ["kernel"], broken: BASE,
    goal: tr(`Ramenez l’erreur sur de nouveaux points sous ${percent(XOR_ERROR)}, en changeant de noyau.`, `Bring the error on new points under ${percent(XOR_ERROR)} by changing the kernel.`),
    story: () => {
      const run = shapeRun("xor", kernelOf("linear"));
      return tr(`Les deux classes occupent les coins opposés du carré. Avec le noyau linéaire, aucune droite ne les sépare : ${percent(run.test)} d’erreur sur de nouveaux points, plus de la moitié des points en vecteurs de support.`,
        `The two classes occupy opposite corners of the square. With the linear kernel, no straight line separates them: ${percent(run.test)} error on new points, more than half of the points are support vectors.`);
    },
    judge: (k) => {
      const run = shapeRun("xor", kernelOf(k.kernel));
      const met = run.test <= XOR_ERROR;
      return {
        measure: [tr("Erreur sur de nouveaux points", "Error on new points"), percent(run.test, 1)],
        figures: [[tr("Noyau", "Kernel"), choiceName(k.kernel)], [tr("Sur l’entraînement", "On training"), percent(run.train, 1)], [tr("Vecteurs de support", "Support vectors"), String(run.support)]],
        repaired: met,
        status: repaired(met, tr("le noyau mesure la ressemblance d’une façon qui sépare les coins croisés : le produit x₁x₂ y est déjà un des termes.", "the kernel measures similarity in a way that separates the crossed corners: the product x₁x₂ is already one of its terms."),
          tr("ce noyau ne sait tracer qu’une droite : les coins croisés demandent un terme x₁x₂, ou une ressemblance locale.", "this kernel only draws a straight line: crossed corners need an x₁x₂ term, or a local similarity.")),
      };
    },
  },
  {
    id: "wide", name: tr("Un noyau trop large", "A kernel too wide"), offers: ["gamma"], broken: BASE,
    goal: tr(`Ramenez l’erreur sur de nouveaux points sous ${percent(WIDE_ERROR)}, en changeant la portée γ du noyau gaussien.`, `Bring the error on new points under ${percent(WIDE_ERROR)} by changing the reach γ of the Gaussian kernel.`),
    story: () => {
      const run = shapeRun("ring", { kind: "rbf", gamma: BASE.gamma });
      return tr(`Un disque entouré d’un anneau. Avec γ = ${num(BASE.gamma, 1)}, la ressemblance porte si loin que tous les points se ressemblent : la frontière reste presque droite, et ${percent(run.test)} des nouveaux points sont mal classés.`,
        `A disk surrounded by a ring. With γ = ${num(BASE.gamma, 1)}, the similarity reaches so far that all points look alike: the boundary stays almost straight, and ${percent(run.test)} of new points are misclassified.`);
    },
    judge: (k) => {
      const run = shapeRun("ring", { kind: "rbf", gamma: k.gamma });
      const met = run.test <= WIDE_ERROR;
      return {
        measure: [tr("Erreur sur de nouveaux points", "Error on new points"), percent(run.test, 1)],
        figures: [["γ", num(k.gamma, 1)], [tr("Sur l’entraînement", "On training"), percent(run.train, 1)], [tr("Vecteurs de support", "Support vectors"), String(run.support)]],
        repaired: met,
        status: repaired(met, tr("la ressemblance ne porte plus que sur le voisinage : la frontière peut faire le tour du disque.", "similarity now reaches only the neighbourhood: the boundary can go around the disk."),
          tr("encore trop large : les points de part et d’autre de l’anneau se ressemblent encore trop.", "still too wide: the points on either side of the ring still look too much alike.")),
      };
    },
  },
  {
    id: "units", name: tr("Une colonne en grandes unités", "A column in big units"), offers: ["scaled"], broken: BASE,
    goal: tr(`Ramenez l’erreur sur de nouveaux points sous ${percent(UNITS_ERROR)}, sans changer le noyau.`, `Bring the error on new points under ${percent(UNITS_ERROR)} without changing the kernel.`),
    story: () => {
      const run = scaleRun(false);
      return tr(`La seconde colonne est écrite ${UNIT} fois plus grande, comme un montant en centimes à côté d’un taux. Le noyau gaussien ne mesure que des distances : la première colonne ne compte presque plus, et ${percent(run.test)} des nouveaux points sont mal classés.`,
        `The second column is written ${UNIT} times larger, like an amount in cents next to a rate. The Gaussian kernel only measures distances: the first column hardly counts any more, and ${percent(run.test)} of new points are misclassified.`);
    },
    judge: (k) => {
      const run = scaleRun(k.scaled);
      const met = run.test <= UNITS_ERROR;
      return {
        measure: [tr("Erreur sur de nouveaux points", "Error on new points"), percent(run.test, 1)],
        figures: [[tr("Colonnes", "Columns"), k.scaled ? tr("à la même échelle", "on the same scale") : tr("telles quelles", "as they are")], [tr("Sur l’entraînement", "On training"), percent(run.train, 1)], [tr("Vecteurs de support", "Support vectors"), String(run.support)]],
        repaired: met,
        status: repaired(met, tr("les deux colonnes pèsent autant dans la distance : le noyau voit enfin la forme.", "both columns weigh the same in the distance: the kernel finally sees the shape."),
          tr("une colonne écrase l’autre dans la distance : mettez-les à la même échelle.", "one column crushes the other in the distance: put them on the same scale.")),
      };
    },
  },
];


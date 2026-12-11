import { normalised, kernelOf, type KernelChoice } from "../../lib/challenges/kernels";
import { liftedColumns } from "../../lib/demos/kernels";
import { tr } from "../../lib/i18n";

/** Two pairs of points 0.2 apart, one near the origin and one far from it. */
export const NEAR_PAIR: [number[], number[]] = [[0.15, 0.15], [0.35, 0.15]];
export const FAR_PAIR: [number[], number[]] = [[0.65, 0.65], [0.85, 0.65]];
/** The two points of the lifted space table. */
export const POINT_A = [0.4, 0.7];
export const POINT_B = [0.8, 0.3];

export const similarityPair = (choice: KernelChoice, gamma: number) => {
  const kernel = kernelOf(choice, gamma);
  return { near: normalised(kernel, ...NEAR_PAIR), far: normalised(kernel, ...FAR_PAIR) };
};

/** How many columns the kernel stands for, on the two columns of the plane. */
export const columnsOf = (choice: KernelChoice): string =>
  choice === "linear" ? "2" : choice === "rbf" ? tr("une infinité", "infinitely many") : String(liftedColumns(choice === "poly2" ? 2 : 5, 2));

export const kindOf = (choice: KernelChoice): "linear" | "poly" | "rbf" => (choice === "linear" ? "linear" : choice === "rbf" ? "rbf" : "poly");

import { useMemo } from "react";
import { DATA, lambdaAt, methodOf, OUTLIER, runOn, type PenaltyKind } from "../../lib/challenges/penalty";
import { design, fit, POWERS, regularizationPath } from "../../lib/demos/penalized";

/** The sample the fiches open with, with the outlier added when it is asked for. */
export const sampleWith = (outlier: boolean) => (outlier ? { ...DATA, train: [...DATA.train, OUTLIER] } : DATA);

/** The λ of the 101 positions of the slider. */
export const lambdasOf = (exponents: [number, number]) => Array.from({ length: 101 }, (_, i) => lambdaAt(exponents, i));

/** The fit at a position of the slider. */
export const fitAt = (outlier: boolean, kind: PenaltyKind, exponents: [number, number], t: number, alpha?: number) =>
  runOn(sampleWith(outlier), methodOf(kind, alpha), lambdaAt(exponents, t));

/** The coefficients of the model along the whole slider, for the path chart. */
export function usePath(kind: PenaltyKind, exponents: [number, number], alpha?: number) {
  const lambdas = useMemo(() => lambdasOf(exponents), [exponents]);
  const path = useMemo(() => regularizationPath(design(DATA.train, POWERS), methodOf(kind, alpha), lambdas), [kind, alpha, lambdas]);
  return { lambdas, path };
}

const TWO = design(DATA.train, [1, 3]);
/** How many of the two coefficients of the x and x³ model are exactly zero, at a position of the slider. */
export const zerosOfTwo = (kind: PenaltyKind, exponents: [number, number], t: number, alpha?: number) =>
  fit(TWO, lambdaAt(exponents, t), methodOf(kind, alpha)).filter((v) => v === 0).length;

/** The first position of the slider where LASSO puts the contact on a corner, so that exactly one of the two coefficients is zero. */
export const cornerAt = (exponents: [number, number]): number => {
  for (let t = 0; t <= 100; t++) if (zerosOfTwo("lasso", exponents, t) === 1) return t;
  return 100;
};

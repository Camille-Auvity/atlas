import { PLANE } from "../../lib/challenges/autoencoder";
import { pca } from "../../lib/demos/pca";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import type { Line } from "../../components/lab/autoCharts";
import type { Shape } from "../../lib/demos/autoencoder";

/** The epochs the playback stops at. */
export const EPOCHS = [0, 5, 10, 20, 40, 80, 150, PLANE.epochs];
export const END = EPOCHS.length;
/** The point the going-further part rebuilds by hand. */
export const EXAMPLE = [0.6, 0.05];

export const SHAPE_QUESTION = tr("Quelle forme ont les points ?", "What shape do the points have?");
export const SHAPE_OPTIONS: [Shape, string][] = [["bend", tr("une courbe", "a curve")], ["line", tr("une droite", "a straight line")]];
export const BEND_QUESTION = tr("Avec une fonction d’activation ?", "With an activation function?");
export const BEND_OPTIONS: [boolean, string][] = [[true, tr("oui, tanh", "yes, tanh")], [false, tr("non : tout est linéaire", "no: everything is linear")]];
export const MONTH_QUESTION = tr("Quel mois, parmi ceux que le réseau n’a jamais vus ?", "Which month, among those the network has never seen?");
export const POINTS_QUESTION = tr("Avec combien de points entraîner le réseau ?", "With how many points to train the network?");
export const CODE_QUESTION = tr("Combien de nombres le goulot garde-t-il ?", "How many numbers does the bottleneck keep?");
export const CODE_OPTIONS: [number, string][] = [[2, tr("2 nombres", "2 numbers")], [1, tr("1 seul", "just 1")]];

export const span = (values: number[]) => `${num(Math.min(...values), 2)} ${tr("à", "to")} ${num(Math.max(...values), 2)}`;
export const pair = (p: number[]) => tr(`(${num(p[0], 2)} ; ${num(p[1], 2)})`, `(${num(p[0], 2)}, ${num(p[1], 2)})`);

/** The straight line a one-component PCA keeps. */
export function firstComponent(points: number[][]): Line {
  const model = pca(points);
  return { through: model.mean, along: model.vectors[0] };
}

/** How far a rebuilt month is from the observed one, on average, in basis points. */
export const monthGap = (real: number[], version: number[]) =>
  `${num(real.reduce((t, v, j) => t + Math.abs(v - version[j]), 0) / real.length, 2)} ${tr("pb", "bp")}`;

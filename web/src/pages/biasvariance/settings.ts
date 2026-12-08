import { BIAS } from "../../lib/challenges/foundations";
import { tr } from "../../lib/i18n";

export const { draws: DRAWS, shown: SHOWN_AT_START, x0: X0, noise: NOISE } = BIAS;
export const REFERENCE_DRAWS = 200;
export const DEGREES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export const PARTS = [
  { id: "draws", name: tr("Tirage après tirage", "Draw after draw") },
  { id: "pieces", name: tr("Les trois morceaux", "The three pieces") },
  { id: "degree", name: tr("Selon le degré", "By degree") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  draws: tr("Appuyez sur Lecture : chaque tirage donne une nouvelle courbe corail. Le trait noir est leur moyenne.", "Press Play: each draw gives a new coral curve. The black line is their average."),
  pieces: tr("Glissez la verticale ambre : l’erreur en ce point se décompose en bruit, biais² et variance.", "Drag the amber vertical: the error at that point breaks down into noise, bias² and variance."),
  degree: tr("Un seul réglage, le degré. Le biais baisse quand le modèle s’assouplit, la variance monte.", "A single setting, the degree. Bias falls as the model gets more flexible, variance rises."),
};

export const DEGREE_Q = tr("Quel degré pour la courbe ?", "What degree for the curve?");
export const DEGREE_ENDS = tr(["rigide", "souple"], ["rigid", "flexible"]) as [string, string];
export const SIZE_Q = tr("Combien de points par échantillon ?", "How many points per sample?");
export const SIZE_ENDS = tr(["peu", "beaucoup"], ["few", "many"]) as [string, string];
export const X0_Q = tr("Où mesurer l’erreur (x₀) ?", "Where to measure the error (x₀)?");
export const NOISE_Q = tr("Quel niveau de bruit ?", "How much noise?");
export const NOISE_ENDS = tr(["net", "très bruité"], ["clean", "very noisy"]) as [string, string];

export const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

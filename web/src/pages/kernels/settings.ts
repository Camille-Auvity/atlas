import { CHOICES, choiceName, GRID_C, GRID_GAMMA, type Anchor, type KernelChoice } from "../../lib/challenges/kernels";
import type { Shape } from "../../lib/demos/kernels";
import { percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const PARTS = [
  { id: "kernel", name: tr("Le noyau", "The kernel") },
  { id: "similar", name: tr("La ressemblance", "Similarity") },
  { id: "grid", name: tr("C et γ", "C and γ") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  kernel: tr("Trois formes qu’aucune droite ne sépare bien. Changez le noyau, et regardez la frontière se courber, ou rester droite.", "Three shapes that no straight line separates well. Change the kernel, and watch the boundary bend, or stay straight."),
  similar: tr("Un noyau ne dit qu’une chose : à quel point deux points se ressemblent. Posez un point, et voyez à qui il ressemble.", "A kernel only says one thing: how much two points look alike. Drop a point, and see what it looks like."),
  grid: tr("Deux réglages, C et γ, qui se compensent. Choisissez sur des points de validation, puis comparez avec de nouveaux points.", "Two settings, C and γ, that make up for each other. Choose on validation points, then compare with new points."),
};

export const SHAPE_Q = tr("Quelle forme ?", "Which shape?");
export const KERNEL_Q = tr("Quel noyau ?", "Which kernel?");
export const ANCHOR_Q = tr("Où poser le point ?", "Where to drop the point?");
export const REACH_Q = tr("Quelle portée (γ) ?", "Which reach (γ)?");
export const PRICE_Q = tr("Quel prix d’une intrusion (C) ?", "Which price of an intrusion (C)?");
export const DEGREE_Q = tr("Quel degré ?", "Which degree?");
export const SCALE_Q = tr("Les colonnes", "The columns");

export const SHAPE_OPTIONS: [Shape, string][] = [["xor", tr("Coins croisés", "Crossed corners")], ["moons", tr("Deux lunes", "Two moons")], ["ring", tr("Disque et anneau", "Disk and ring")]];
export const KERNEL_OPTIONS: [KernelChoice, string][] = CHOICES.map((c) => [c, choiceName(c)]);
export const ANCHOR_OPTIONS: [Anchor, string][] = [["corner", tr("dans un coin", "in a corner")], ["middle", tr("au centre", "in the middle")], ["far", tr("dans le coin opposé", "in the opposite corner")]];
export const DEGREE_OPTIONS: [number, string][] = [[2, "2"], [3, "3"]];
export const SCALE_OPTIONS: [boolean, string][] = [[false, tr("telles quelles", "as they are")], [true, tr("à la même échelle", "on the same scale")]];
export const FIRST_C = 10;
export const FIRST_GAMMA = 3;
export const CS = GRID_C;
export const GAMMAS = GRID_GAMMA;
export const percent = (v: number, digits = 1) => percentOf(v, digits);

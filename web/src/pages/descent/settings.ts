import { tr } from "../../lib/i18n";
import { START_B, START_BETA } from "../../lib/demos/descentChallenges";
import type { Beta } from "../../lib/demos/descent";

export const PARTS = [
  { id: "walk", name: tr("Voir la descente", "Watch the descent") },
  { id: "step", name: tr("Choisir le pas", "Choose the step") },
  { id: "plane", name: tr("Deux coefficients", "Two coefficients") },
  { id: "batches", name: tr("Par paquets", "In batches") },
] as const;
export type Part = (typeof PARTS)[number]["id"];

/** The step of the first part, where nothing is to be set yet. */
export const GENTLE = 0.1;

/** What the reader has set in the manipulation; the course works from the same values. */
export const START = {
  part: "walk" as Part,
  eta: { step: 0.1, plane: 0.45, batches: 0.1 },
  start1: START_B,
  start2: START_BETA as Beta,
  rho: 0.9,
  scale: 1,
  // 32, not 1: with one observation per step the path covers the whole chart. The challenges show that case.
  batch: 32,
  decay: false,
  sorted: false,
};
export type Settings = typeof START;

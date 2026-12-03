import { CHALLENGES, START_B, START_BETA, type ChallengeId, type Knobs } from "../../lib/demos/descentChallenges";
import type { Beta } from "../../lib/demos/descent";

export const PARTS = [
  { id: "walk", name: "Voir la descente" },
  { id: "step", name: "Choisir le pas" },
  { id: "plane", name: "Deux coefficients" },
  { id: "batches", name: "Par paquets" },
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

/** The challenge on screen, and what the reader has set in each of them. */
export type Broken = { open: ChallengeId; knobs: Record<ChallengeId, Knobs> };
export const UNTOUCHED: Broken = {
  open: "big",
  knobs: Object.fromEntries(CHALLENGES.map((c) => [c.id, c.broken])) as Record<ChallengeId, Knobs>,
};

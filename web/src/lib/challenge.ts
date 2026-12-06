import { tr } from "./i18n";

// A broken model the reader repairs. Whether it is repaired is always computed.

export type Judgement = {
  /** The figure the goal is about, shown large. */
  measure: [label: string, value: string];
  figures: [label: string, value: string][];
  repaired: boolean;
  status: string;
};

export type Challenge<K> = {
  id: string;
  name: string;
  goal: string;
  broken: K;
  /** What goes wrong in the starting state, in figures computed from it. */
  story: () => string;
  judge: (knobs: K) => Judgement;
};

/** The challenge on screen, and what the reader has set in each of them. */
export type Broken<K> = { open: string; knobs: Record<string, K> };

export const untouched = <K>(challenges: readonly Challenge<K>[]): Broken<K> => ({
  open: challenges[0].id,
  knobs: Object.fromEntries(challenges.map((c) => [c.id, c.broken])),
});

export const repaired = (met: boolean, done: string, notYet: string) =>
  met ? tr(`Réparé : ${done}`, `Fixed: ${done}`) : tr(`Pas encore : ${notYet}`, `Not yet: ${notYet}`);
